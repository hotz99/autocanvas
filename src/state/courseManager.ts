import { Atom } from "@effect-atom/atom-react"
import { Option, Effect } from "effect"
import { DownloadManager, DownloadTask, DownloadTaskFailure, ProgressUpdate } from "../services/DownloadManager"
import { runtime } from "./runtime"

export type ViewState = "PREVIEW" | "DOWNLOADING" | "DONE"

export interface DownloadQueueEntry {
  readonly fileId: number
  readonly fileSize: number | null
  readonly finalName: string
}

export const viewStateAtom = Atom.family((courseId: number) => Atom.make<ViewState>("PREVIEW"))
export const progressAtom = Atom.family((courseId: number) =>
  Atom.make<Record<number, ProgressUpdate>>({})
)
export const failedDownloadsAtom = Atom.family((courseId: number) =>
  Atom.make<DownloadTaskFailure[]>([])
)
export const errorAtom = Atom.family((courseId: number) =>
  Atom.make<Option.Option<string>>(Option.none())
)
export const queueAtom = Atom.family((courseId: number) => Atom.make<DownloadQueueEntry[]>([]))

export interface DownloadFilesArgs {
  readonly tasks: DownloadTask[]
  readonly onProgress: (update: ProgressUpdate) => void
}

export const downloadFilesAtom = runtime.fn<DownloadFilesArgs>()((args) =>
  Effect.gen(function* () {
    const downloadManager = yield* DownloadManager

    return yield* downloadManager.downloadFiles(
      args.tasks,
      (update) =>
        Effect.sync(() => {
          args.onProgress(update)
        })
    )
  })
)
