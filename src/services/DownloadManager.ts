import { Console, Context, Effect, Layer, Schedule, Data } from "effect"
import { HttpClient } from "@effect/platform"
import { FileSystem, Path } from "@effect/platform"
import { Stream } from "effect"

const NUM_CONCURRENT_DOWNLOADS = 5

// UI uses this to provide details when calling downloadFilesAtom
export interface DownloadTask {
  url: string
  destinationPath: string
  fileId: number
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
    // TODO client must have access to the access token from .env atp
    // should we encode this constraint on the below dependency somehow ? eg `yield* OurAuthedClient`
    const client = yield* HttpClient.HttpClient
    const fs = yield* FileSystem.FileSystem
    const pathService = yield* Path.Path
    const retrySchedule = Schedule.exponential("150 millis")

    const downloadSingle = <R>(
      task: DownloadTask,
      onProgress: (update: ProgressUpdate) => Effect.Effect<void, never, R>
    ) => {
      const effect = Effect.gen(function* () {
        const dir = pathService.dirname(task.destinationPath)
        yield* fs.makeDirectory(dir, { recursive: true })

        const response = yield* client.get(task.url)
        // TODO schema.decode() here instead ?
        const totalBytes = Number(response.headers["content-length"] || 0)

        let bytesWritten = 0
        yield* response.stream.pipe(
          Stream.tap((chunk) => Effect.gen(function* () {
            bytesWritten += chunk.length;
            return yield* onProgress({ fileId: task.fileId, bytesWritten, totalBytes });
          })),
          Stream.run(fs.sink(task.destinationPath))
        )
      })

      return effect.pipe(
        Effect.retry(retrySchedule),
        // TODO whats the point of this map() ?
        Effect.map(() => task),
        Effect.mapError((e) => new DownloadError({
          message: e instanceof Error ? e.message : String(e)
        }))
      )
    }


    const downloadFiles = <R>(
      tasks: DownloadTask[],
      onProgress: (update: ProgressUpdate) => Effect.Effect<void, never, R>
    ) =>
      Effect.forEach(tasks, (task) => downloadSingle(task, onProgress), { concurrency: NUM_CONCURRENT_DOWNLOADS })

    return {
      downloadFiles
    }
  })
)
