import { Console, Context, Effect, Layer, Schedule, Data } from "effect"
import { FileSystem, Path } from "@effect/platform"
import { Stream } from "effect"
import { CanvasClient } from "./CanvasClient"

const NUM_CONCURRENT_DOWNLOADS = 5

export interface DownloadTask {
  fileId: number
  destinationPath: string
}

// downloadFilesAtom propagates this to UI via update callback fn (a param of downloadFiles service method)
export interface ProgressUpdate {
  fileId: number
  bytesWritten: number
  totalBytes: number
}

class DownloadError extends Data.TaggedError("DownloadError")<{ message: string }> { }

export class DownloadManager extends Context.Tag("DownloadManager")<
  DownloadManager,
  {
    readonly downloadFiles: <R>(
      tasks: DownloadTask[],
      onProgress: (update: ProgressUpdate) => Effect.Effect<void, never, R>
    ) => Effect.Effect<DownloadTask[], DownloadError, R>
  }
>() { }

export const DownloadManagerLive = Layer.effect(
  DownloadManager,
  Effect.gen(function* () {
    const canvasClient = yield* CanvasClient
    const fs = yield* FileSystem.FileSystem
    const pathService = yield* Path.Path
    const retrySchedule = Schedule.exponential("250 millis")

    const downloadFiles = <R>(
      tasks: DownloadTask[],
      onProgress: (update: ProgressUpdate) => Effect.Effect<void, never, R>
    ) =>
      Effect.forEach(tasks, (task) =>
        Effect.gen(function* () {
          const dir = pathService.dirname(task.destinationPath)
          yield* fs.makeDirectory(dir, { recursive: true })

          // TODO onProgress is passed 3 times; not sure if we should avoid this
          // but streaming capability should belong in CanvasClient, not DownloadManager, hence this setup
          yield* canvasClient.streamFile(
            task.fileId,
            (progress) => onProgress({
              fileId: task.fileId,
              bytesWritten: progress.bytesWritten,
              totalBytes: progress.totalBytes
            })
          ).pipe(
            Stream.run(fs.sink(task.destinationPath))
          )
        }).pipe(
          Effect.retry(retrySchedule),
          Effect.map(() => task),
          Effect.mapError((e) => new DownloadError({
            message: e instanceof Error ? e.message : String(e)
          }))
        )
        , { concurrency: NUM_CONCURRENT_DOWNLOADS })

    return {
      downloadFiles
    }
  })
)
