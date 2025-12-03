import React from "react"
import { useAtom, useAtomSet } from "@effect-atom/atom-react"
import { Box, Text, useInput } from "ink"
import Spinner from "ink-spinner"
import chalk from "chalk"
import { Effect, Option } from "effect"
import { Course } from "../domain/Canvas"
import { DownloadTask, ProgressUpdate } from "../services/DownloadManager"
import { DownloadRequest, FilePreview } from "./FilePreview/FilePreview"
import {
  DownloadQueueEntry,
  downloadFilesAtom,
  errorAtom as courseErrorAtom,
  progressAtom,
  queueAtom,
  viewStateAtom
} from "../state/courseManager"

interface CourseManagerProps {
  readonly course: Course
  readonly onBack: () => void
}

const sanitizeName = (value: string) => value.replace(/[^a-z0-9 \.\-_]/gi, "_")

export const CourseManager: React.FC<CourseManagerProps> = ({ course, onBack }) => {
  const runDownloadFiles = useAtomSet(downloadFilesAtom, { mode: "promise" })
  const [viewState, setViewState] = useAtom(viewStateAtom(course.id))
  const [progress, setProgress] = useAtom(progressAtom(course.id))
  // TODO setting failed downloads should be done in state, not UI
  // const [failedDownloads, setFailedDownloads] = useAtom(failedDownloadsAtom(course.id))
  const [error, setError] = useAtom(courseErrorAtom(course.id))
  const [queue, setQueue] = useAtom(queueAtom(course.id))

  useInput((_, key) => {
    if (viewState !== "PREVIEW" && key.escape) {
      onBack()
    }
  })

  const handleDownloadRequest = (request: DownloadRequest) => {
    setQueue(
      request.files.map((entry) => ({
        fileId: entry.file.id,
        fileSize: Option.match(entry.file.size, {
          onNone: () => null,
          onSome: (size) => size
        }),
        finalName: entry.finalName
      }))
    )
    setProgress({})
    // setFailedDownloads([])
    setError(Option.none())
    setViewState("DOWNLOADING")

    const tasks: DownloadTask[] = []
    for (const { file, finalName } of request.files) {
      Option.match(file.url, {
        onNone: () => undefined,
        onSome: (url) => {
          if (url.length === 0) {
            return
          }
          tasks.push({
            url,
            destinationPath: `./CanvasDownloads/${sanitizeName(course.name)}/${sanitizeName(file.moduleName)}/${sanitizeName(finalName)}`,
            fileId: file.id
          })
        }
      })
    }

    runDownloadFiles({
      tasks,
      onProgress: (update) => Effect.gen(function* () {
        setProgress((prev) => ({ ...prev, [update.fileId]: update }))
        // TODO remove this sleep
        yield* Effect.sleep("1000 millis")
      })
    })
      .then((summary) => {
        // setFailedDownloads(summary)
        setViewState("DONE")
      })
      .catch((err) => {
        setError(Option.some(String(err)))
        setViewState("PREVIEW")
      })
  }

  if (viewState === "PREVIEW") {
    return <FilePreview course={course} onBack={onBack} onRequestDownload={handleDownloadRequest} />
  }

  const getEffectiveTotalBytes = (entry: DownloadQueueEntry, update: Option.Option<ProgressUpdate>) =>
    Option.match(update, {
      onNone: () => null,
      onSome: (value) => {
        if (value.totalBytes > 0) {
          return value.totalBytes
        }
        if (entry.fileSize && entry.fileSize > 0) {
          return entry.fileSize
        }
        return null
      }
    })

  const isDownloadComplete = (entry: DownloadQueueEntry) => {
    const update = Option.fromNullable(progress[entry.fileId])
    if (!Option.isSome(update)) {
      return false
    }
    const effectiveTotal = getEffectiveTotalBytes(entry, update)
    if (effectiveTotal === null) {
      return viewState === "DONE"
    }
    return update.value.bytesWritten >= effectiveTotal
  }

  const getPercent = (entry: DownloadQueueEntry) => {
    const update = Option.fromNullable(progress[entry.fileId])
    return Option.match(update, {
      onNone: () => 0,
      onSome: (value) => {
        const effectiveTotal = getEffectiveTotalBytes(entry, update)
        if (!effectiveTotal || effectiveTotal <= 0) {
          return viewState === "DONE" ? 100 : 0
        }
        const ratio = Math.min(value.bytesWritten / effectiveTotal, 1)
        return Math.floor(ratio * 100)
      }
    })
  }

  const totalFiles = queue.length
  const finished = queue.filter(isDownloadComplete).length

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="blue" padding={1}>
      <Text bold>
        {course.name} — Download Progress
      </Text>
      {viewState === "DOWNLOADING" && (
        <Text color="yellow">
          <Spinner type="dots" /> Downloading files ({finished}/{totalFiles})
        </Text>
      )}
      {viewState === "DONE" && (
        <Text color="green" bold>
          ✓ Downloads finished ({finished}/{totalFiles}) — Press Esc to go back.
        </Text>
      )}
      {queue.slice(0, 10).map((entry) => (
        <Box key={entry.fileId}>
          <Text>
            {chalk.white("📄")} {entry.finalName}: {getPercent(entry)}%
          </Text>
        </Box>
      ))}
      {/* {failedDownloads.length > 0 && ( */}
      {/*   <Box flexDirection="column" marginTop={1}> */}
      {/*     <Text color="red" bold> */}
      {/*       Failed downloads ({failedDownloads.length}): */}
      {/*     </Text> */}
      {/*     {failedDownloads.map((failure) => ( */}
      {/*       <Text key={`${failure.task.fileId}-${failure.error}`} color="red"> */}
      {/*         {failure.task.destinationPath}: {failure.error} */}
      {/*       </Text> */}
      {/*     ))} */}
      {/*   </Box> */}
      {/* )} */}
      {Option.match(error, {
        onNone: () => null,
        onSome: (message) => (
          <Text color="red">
            Error: {message}
          </Text>
        )
      })}
    </Box>
  )
}
