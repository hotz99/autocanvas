import { Context, Effect, Layer, Schedule, Data, Ref } from "effect"
import { FileSystem, Path } from "@effect/platform"
import { Stream } from "effect"
import { CanvasClient } from "./CanvasClient"

const NUM_CONCURRENT_DOWNLOADS = 5

export interface DownloadTask {
  fileId: number
  destinationPath: string
}

export interface ProgressUpdate {
  fileId: number
  bytesWritten: number
  totalBytes: number
}

export interface DownloadOutcome {
  fileId: number
  destinationPath: string
  bytesWritten: number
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

          const fileMeta = yield* canvasClient.getFileMeta(task.fileId).pipe(
            Effect.catchAll(() => Effect.succeed(null))
          )

          const bytesWrittenRef = yield* Ref.make(0)
          const totalBytes = fileMeta?.size ?? 0

          yield* canvasClient.fetchFileBytes(task.fileId).pipe(
            Stream.tap(chunk =>
              Effect.gen(function* () {
                yield* Ref.update(bytesWrittenRef, (n) => n + chunk.length)
                const bytesWritten = yield* Ref.get(bytesWrittenRef)
                yield* onProgress({
                  fileId: task.fileId,
                  bytesWritten,
                  totalBytes
                })
              })
            ),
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

