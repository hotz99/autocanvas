import { Atom } from "@effect-atom/atom-react"
import { Option, Effect } from "effect"
import { DownloadManager, DownloadTask, ProgressUpdate } from "../services/DownloadManager"
import { DownloadRequest, DownloadRequestFile } from "../downloads/types"
import { runtime } from "./runtime"


// ============================================================================
// TYPES
// ============================================================================

export type ViewState = "PREVIEW" | "DOWNLOADING" | "DONE"

export interface DownloadFilesArgs {
  readonly courseId: number
  readonly courseName: string
  // readonly request: DownloadRequest
  readonly request: { readonly files: ReadonlyArray<DownloadRequestFile> }
}

export interface DownloadQueueEntry {
  readonly fileId: number
  readonly fileSize: Option.Option<number>
  readonly finalName: string
  readonly moduleName: string
}

export interface DownloadTaskFailure {
  readonly fileId: number
  readonly reason: string
  readonly fileName: string
}

export type DownloadTaskStatus = "PENDING" | "DOWNLOADING" | "DONE" | "FAILED"

export interface DownloadTaskState extends DownloadQueueEntry {
  readonly courseId: number
  readonly destinationPath: string
  readonly status: DownloadTaskStatus
  readonly progress: Option.Option<number>
  readonly bytesWritten: number
  readonly totalBytes: Option.Option<number>
  readonly error: Option.Option<string>
}

// ============================================================================
// HELPERS
// ============================================================================

const DOWNLOAD_ROOT = "./downloads"

export const sanitizePathSegment = (value: string) => value.replace(/[^a-z0-9 .\-_]/gi, "_") || "_"

export const buildDestinationPath = (courseName: string, moduleName: string, fileName: string) =>
  [DOWNLOAD_ROOT, sanitizePathSegment(courseName), sanitizePathSegment(moduleName), sanitizePathSegment(fileName)].join("/")

const getEffectiveTotalBytes = (
  entry: DownloadQueueEntry,
  update: ProgressUpdate
): Option.Option<number> => {
  if (update.totalBytes > 0) {
    return Option.some(update.totalBytes)
  }

  // TODO test the below
  // return Option.filter(entry.fileSize, (bytes) => bytes > 0)
  // If entry.fileSize is Some(1024) -> returns Some(1024)
  // If entry.fileSize is Some(0)    -> returns None()
  // If entry.fileSize is None()    -> returns None()

  return Option.flatMap(entry.fileSize, (bytes) =>
    bytes > 0 ? Option.some(bytes) : Option.none()
  )
}

// ============================================================================
// ATOMS
// ============================================================================

// TODO vet the below fn names
// These atoms drive the UI state. They use the Atom.family pattern to create 
// a unique state instance for each courseId or fileId, respectively.
// 
// To enforce **read-only semantics** in consuming components, use the library's
// specific hook for value-only retrieval (e.g., `useAtomValue` or `useAtomGet`) 
// instead of hooks like `useAtom` or `useAtomSet`, which expose state mutation functions.

// NOTE: we currently support concurrent downloads under a single course; not multiple courses
// however, we  keep the per-course atom family (even though only one course runs at a time); keyed by `courseId` 
// preserves state when switching away and back, and enables future multi-course concurrency 

// `courseId` is unused in the lambda bodies, this is itentional
// we want partitioned error states/channels, keyed by `courseId`
// ie. `errorAtom(n)` & `errorAtom(n+1)` are separate error channels, each starting at `Option.none`

export const errorAtom = Atom.family((courseId: number) =>
  Atom.make<Option.Option<string>>(Option.none())
)
export const viewStateAtom = Atom.family((courseId: number) => Atom.make<ViewState>("PREVIEW"))
export const courseTaskIdsAtom = Atom.family((courseId: number) => Atom.make<ReadonlyArray<number>>([]))
export const downloadTaskAtom = Atom.family((fileId: number) =>
  // TODO Option<T> instead ?
  Atom.make<DownloadTaskState | undefined>(undefined)
)

// `Atom.make` is the ctor for the atom family map (courseId -> atomRef) 
//its initializer uses `get: Atom.Context...` to derive state from `courseTaskIdsAtom(courseId)`
export const failedDownloadsAtom = Atom.family((courseId: number) =>
  Atom.make((get): ReadonlyArray<DownloadTaskFailure> => {
    const ids = get(courseTaskIdsAtom(courseId))
    const failures: DownloadTaskFailure[] = []
    for (const fileId of ids) {
      const task = get(downloadTaskAtom(fileId))
      if (!task || task.status !== "FAILED") {
        continue
      }

      const reason = Option.match(task.error, {
        onNone: () => "Unknown error",
        onSome: (message) => message
      })

      failures.push({
        fileId: task.fileId,
        fileName: task.finalName,
        reason
      })
    }
    return failures
  })
)

export const downloadStatsAtom = Atom.family((courseId: number) =>
  Atom.make((get) => {
    const ids = get(courseTaskIdsAtom(courseId))
    const finishedFilesCount = ids.reduce((count, fileId) => {
      const task = get(downloadTaskAtom(fileId))
      return task && task.status === "DONE" ? count + 1 : count
    }, 0)

    return {
      finishedFilesCount,
      totalFilesCount: ids.length,
    }
  })
)


// TODO this should be `Schema.make` ctor
const createTaskState = (
  courseId: number,
  courseName: string,
  entry: DownloadQueueEntry
): DownloadTaskState => ({
  ...entry,
  courseId,
  destinationPath: buildDestinationPath(courseName, entry.moduleName, entry.finalName),
  status: "PENDING",
  progress: Option.some(0),
  bytesWritten: 0,
  totalBytes: Option.none(),
  error: Option.none()
})

export const downloadFilesAtom = runtime.fn<DownloadFilesArgs>()((args) =>
  Effect.gen(function* () {
    const errorRef = errorAtom(args.courseId)
    const taskIdsRef = courseTaskIdsAtom(args.courseId)
    const viewStateRef = viewStateAtom(args.courseId)

    const formatError = (error: unknown) => (error instanceof Error ? error.message : String(error))

    // --- validate & insert new `taskId`s into task atom for state management ---
    const downloadTasks: DownloadTask[] = []
    const taskIds: number[] = []

    for (const item of args.request.files) {
      const { file, finalName } = item
      const queueEntry: DownloadQueueEntry = {
        fileId: file.id,
        fileSize: file.size,
        finalName,
        moduleName: file.moduleName
      }

      taskIds.push(file.id)

      const taskState = createTaskState(args.courseId, args.courseName, queueEntry)
      yield* Atom.set(downloadTaskAtom(file.id), taskState)

      // initially, we wanted to remove this validation by encoding `url` as mandatory in our internal entities
      // but UI flows/tests rely on `Option.none` to display “missing URL” states
      const url = Option.getOrElse(file.url, () => "")
      if (!url) {
        yield* Atom.set(downloadTaskAtom(file.id), {
          ...taskState,
          status: "FAILED",
          error: Option.some("Missing download URL")
        })
        continue
      }

      downloadTasks.push({
        url,
        destinationPath: taskState.destinationPath,
        fileId: file.id
      })
    }

    yield* Atom.set(taskIdsRef, taskIds)
    yield* Atom.set(errorRef, Option.none())
    // --- END ---


    // short-circuit when nothing is enqueued after validation
    if (downloadTasks.length === 0) {
      yield* Atom.set(viewStateRef, "DONE")
      return [] as DownloadTask[]
    }

    // --- begin downloading ---
    yield* Atom.set(viewStateRef, "DOWNLOADING")

    const downloadManager = yield* DownloadManager
    return yield* downloadManager.downloadFiles(
      downloadTasks,
      // progress callback fn
      // updates each file’s task atom whenever download manager reports progress
      (update: ProgressUpdate) =>
        Effect.gen(function* () {
          const taskAtomValue = yield* Atom.get(downloadTaskAtom(update.fileId))

          // TODO do we need this check ?
          if (!taskAtomValue) {
            return
          }

          // below returns `Option.none` when:
          // - HTTP response lacks a Content-Length header (`totalBytes` stays 0)
          // - Canvas left file’s metadata null
          // - metadata did have size, but was 0 or negative (unlikely, but still guarded)
          const effectiveTotalBytes = Option.getOrElse(getEffectiveTotalBytes(taskAtomValue, update), () => 0)

          const ratio = Math.min(update.bytesWritten / effectiveTotalBytes, 1)

          const nextStatus =
            taskAtomValue.status === "FAILED"
              ? "FAILED"
              : ratio >= 1
                ? "DONE"
                : "DOWNLOADING"

          yield* Atom.set(downloadTaskAtom(update.fileId), {
            ...taskAtomValue,
            status: nextStatus,
            progress: Option.some(ratio * 100),
            bytesWritten: update.bytesWritten,
            totalBytes: Option.some(effectiveTotalBytes)
          })
        })
    ).pipe(
      Effect.matchEffect({
        onFailure: (error) =>
          Effect.gen(function* () {
            const reason = formatError(error)
            for (const task of downloadTasks) {
              const current = yield* Atom.get(downloadTaskAtom(task.fileId))
              if (!current) {
                continue
              }
              yield* Atom.set(downloadTaskAtom(task.fileId), {
                ...current,
                status: "FAILED",
                error: Option.some(reason)
              })
            }
            yield* Atom.set(errorRef, Option.some(reason))
            yield* Atom.set(viewStateRef, "PREVIEW")
            return [] as DownloadTask[]
          }),
        onSuccess: (summary) =>
          Effect.gen(function* () {
            for (const task of summary) {
              const current = yield* Atom.get(downloadTaskAtom(task.fileId))
              if (!current) {
                continue
              }
              const finalProgress = Option.isSome(current.progress) ? current.progress : Option.some(100)
              yield* Atom.set(downloadTaskAtom(task.fileId), {
                ...current,
                status: "DONE",
                progress: finalProgress,
                error: Option.none()
              })
            }
            yield* Atom.set(viewStateRef, "DONE")
            return summary
          })
      })
    )
  })
)
