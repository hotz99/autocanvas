import { Atom } from "@effect-atom/atom-react"
import { Option, Effect } from "effect"
import { DownloadManager, DownloadTask, ProgressUpdate } from "../services/DownloadManager"
import { DownloadRequest } from "../downloads/types"
import { runtime } from "./runtime"


// ============================================================================
// TYPES
// ============================================================================

export type ViewState = "PREVIEW" | "DOWNLOADING" | "DONE"

export interface DownloadFilesArgs {
  readonly courseId: number
  readonly courseName: string
  readonly request: DownloadRequest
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
  update: Option.Option<ProgressUpdate>
): Option.Option<number> =>
  Option.match(update, {
    onNone: () => Option.none(),
    onSome: (value) => {
      if (value.totalBytes > 0) {
        return Option.some(value.totalBytes)
      }
      const fallbackSize = Option.match(entry.fileSize, {
        onNone: () => Option.none<number>(),
        onSome: (bytes) => (bytes > 0 ? Option.some(bytes) : Option.none<number>())
      })
      if (Option.isSome(fallbackSize)) {
        return fallbackSize
      }
      return Option.none<number>()
    }
  })

const computePercent = (entry: DownloadQueueEntry, update: Option.Option<ProgressUpdate>): Option.Option<number> =>
  Option.match(update, {
    onNone: () => Option.none(),
    onSome: (value) =>
      Option.flatMap(getEffectiveTotalBytes(entry, update), (total) => {
        if (total <= 0) {
          return Option.none()
        }
        const ratio = Math.min(value.bytesWritten / total, 1)
        return Option.some(Math.floor(ratio * 100))
      })
  })

// ============================================================================
// ATOMS
// ============================================================================


// NOTE: we currently support concurrent downloads under a single course; not multiple courses
// however, we  keep the per-course atom family (even though only one course runs at a time)
// preserves state when switching away and back, and enables future multi-course concurrency 

// `courseId` is unused in the lambda bodies, this is itentional
// we want paritioned error states/channels, keyed by `courseId`
// ie. `errorAtom(n)` & `errorAtom(n+1)` are separate error channels, each starting at `Option.none`
export const viewStateAtom = Atom.family((courseId: number) => Atom.make<ViewState>("PREVIEW"))

export const errorAtom = Atom.family((courseId: number) =>
  Atom.make<Option.Option<string>>(Option.none())
)

export const courseTaskIdsAtom = Atom.family((courseId: number) => Atom.make<ReadonlyArray<number>>([]))

export const downloadTaskAtom = Atom.family((fileId: number) =>
  // TODO Option<T> instead ?
  Atom.make<DownloadTaskState | undefined>(undefined)
)

// `Atom.make` is the ctor for the atom family (key-value map) values (atom references) 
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
    const finished = ids.reduce((count, fileId) => {
      const task = get(downloadTaskAtom(fileId))
      return task && task.status === "DONE" ? count + 1 : count
    }, 0)

    return {
      totalFiles: ids.length,
      finished
    }
  })
)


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

    if (downloadTasks.length === 0) {
      yield* Atom.set(viewStateRef, "DONE")
      return [] as DownloadTask[]
    }

    yield* Atom.set(viewStateRef, "DOWNLOADING")

    const downloadManager = yield* DownloadManager
    return yield* downloadManager.downloadFiles(
      downloadTasks,
      (update) =>
        Effect.gen(function* () {
          const task = yield* Atom.get(downloadTaskAtom(update.fileId))
          if (!task) {
            return
          }
          const totalBytes = getEffectiveTotalBytes(task, Option.some(update))
          const percent = computePercent(task, Option.some(update))
          const nextProgress = Option.isSome(percent) ? percent : task.progress
          const nextTotalBytes = Option.isSome(totalBytes) ? totalBytes : task.totalBytes
          let nextStatus: DownloadTaskStatus = task.status
          if (nextStatus !== "FAILED") {
            if (Option.isSome(percent) && percent.value >= 100) {
              nextStatus = "DONE"
            } else if (task.status === "PENDING" || task.status === "DOWNLOADING") {
              nextStatus = "DOWNLOADING"
            }
          }
          yield* Atom.set(downloadTaskAtom(update.fileId), {
            ...task,
            status: nextStatus,
            progress: nextProgress,
            bytesWritten: update.bytesWritten,
            totalBytes: nextTotalBytes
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
