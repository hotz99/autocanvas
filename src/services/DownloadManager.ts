import { Context, Effect, Layer, Schedule } from "effect"
import { HttpClient } from "@effect/platform"
import { FileSystem, Path } from "@effect/platform"
import { Stream } from "effect"

export interface DownloadTask {
  url: string
  destinationPath: string
  fileId: number
}

export interface ProgressUpdate {
  fileId: number
  bytesWritten: number
  totalBytes: number
}

export interface DownloadTaskFailure {
  task: DownloadTask
  error: string
}

export interface DownloadSummary {
  failed: DownloadTaskFailure[]
}

export class DownloadManager extends Context.Tag("DownloadManager")<
  DownloadManager,
  {
    readonly downloadFiles: (
      tasks: DownloadTask[],
      onProgress: (update: ProgressUpdate) => Effect.Effect<void>
    ) => Effect.Effect<DownloadSummary, never>
  }
>() { }

export const DownloadManagerLive = Layer.effect(
  DownloadManager,
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient
    const fs = yield* FileSystem.FileSystem
    const pathService = yield* Path.Path
    const retrySchedule = Schedule.exponential("150 millis")

    const downloadSingle = (
      task: DownloadTask,
      onProgress: (update: ProgressUpdate) => Effect.Effect<void>
    ) => {
      const effect = Effect.gen(function* () {
        const dir = pathService.dirname(task.destinationPath)
        yield* fs.makeDirectory(dir, { recursive: true })

        const response = yield* client.get(task.url)
        const totalBytes = Number(response.headers["content-length"] || 0)

        let bytesWritten = 0
        yield* response.stream.pipe(
          Stream.tap((chunk) => {
            bytesWritten += chunk.length
            return onProgress({
              fileId: task.fileId,
              bytesWritten,
              totalBytes
            })
          }),
          Stream.run(fs.sink(task.destinationPath))
        )
      })

      return effect.pipe(
        Effect.retry(retrySchedule),
        Effect.map(() => ({ type: "success" as const, task })),
        Effect.catchAll((error) =>
          Effect.succeed({
            type: "failure" as const,
            failure: {
              task,
              error: error instanceof Error ? error.message : String(error)
            }
          })
        )
      )
    }

    type DownloadResult = { type: "success"; task: DownloadTask } | { type: "failure"; failure: DownloadTaskFailure }

    const downloadFiles = (
      tasks: DownloadTask[],
      onProgress: (update: ProgressUpdate) => Effect.Effect<void>
    ) =>
      Effect.forEach(tasks, (task) => downloadSingle(task, onProgress), { concurrency: 5 }).pipe(
        Effect.map((results) => {
          const failed = results
            .filter((result): result is { type: "failure"; failure: DownloadTaskFailure } => result.type === "failure")
            .map((result) => result.failure)
          return { failed }
        })
      )

    return {
      downloadFiles
    }
  })
)
