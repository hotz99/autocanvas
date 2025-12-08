import React from "react"
import { useAtomSet, useAtomValue } from "@effect-atom/atom-react"
import { Box, Text, useInput } from "ink"
import Spinner from "ink-spinner"
import chalk from "chalk"
import { Option } from "effect"
import { Course } from "../domain/Canvas"
import { FilePreview } from "./file-preview/FilePreview"
import { DownloadRequest } from "../downloads/types"
import {
  downloadFilesAtom,
  errorAtom as courseErrorAtom,
  failedDownloadsAtom,
  courseTaskIdsAtom,
  downloadTaskAtom,
  downloadStatsAtom,
  viewStateAtom
} from "../state/courseManager"

const MAX_UI_PROGRESS_ENTRIES = 20

interface CourseManagerProps {
  readonly course: Course
  readonly onBack: () => void
}


const DownloadTaskRow: React.FC<{ fileId: number }> = ({ fileId }) => {
  const task = useAtomValue(downloadTaskAtom(fileId))
  // TODO can we avoid this check ? atp, `task` should exist
  if (!task) return null

  const percentValue = Option.getOrElse(task.progress, () => 0)
  const failureReason = Option.getOrElse(task.error, () => "")

  const isFailed = task.status === "FAILED"
  const suffix = isFailed ? `FAILED: ${failureReason}` : `${percentValue}%`

  return (
    <Box>
      <Text color={isFailed ? "red" : undefined}>
        {chalk.white("📄")} {task.finalName}: {suffix}
      </Text>
    </Box>
  )
}


export const CourseManager: React.FC<CourseManagerProps> = ({ course, onBack }) => {
  const runDownloadFiles = useAtomSet(downloadFilesAtom, { mode: "promise" })
  const viewState = useAtomValue(viewStateAtom(course.id))
  const taskIds = useAtomValue(courseTaskIdsAtom(course.id))
  const error = useAtomValue(courseErrorAtom(course.id))
  const { finishedFilesCount, totalFilesCount } = useAtomValue(downloadStatsAtom(course.id))
  const failedDownloads = useAtomValue(failedDownloadsAtom(course.id))

  useInput((_, key) => {
    if (viewState !== "PREVIEW" && key.escape) {
      onBack()
    }
  })

  // TODO avoid opaque interface `DownloadRequest` how ?
  const handleDownloadRequest = (request: DownloadRequest) => {
    void runDownloadFiles({
      courseId: course.id,
      courseName: course.name,
      request
    })
  }

  if (viewState === "PREVIEW") {
    return <FilePreview course={course} onBack={onBack} onRequestDownload={handleDownloadRequest} />
  }

  // view for downloads progress
  return (
    <Box flexDirection="column" borderStyle="round" borderColor="blue" padding={1}>
      <Text bold>
        {course.name} — Download Progress
      </Text>
      {viewState === "DOWNLOADING" && (
        <Text color="yellow">
          <Spinner type="dots" /> Downloading files ({finishedFilesCount}/{totalFilesCount})
        </Text>
      )}
      {viewState === "DONE" && (
        <Text color="green" bold>
          ✓ Downloads finished ({finishedFilesCount}/{totalFilesCount}) — Press Esc to go back.
        </Text>
      )}
      {taskIds.slice(0, MAX_UI_PROGRESS_ENTRIES).map((fileId) => (
        <DownloadTaskRow key={fileId} fileId={fileId} />
      ))}
      {failedDownloads.length > 0 && (
        <Box flexDirection="column" marginTop={1}>
          <Text color="red" bold>
            Failed downloads ({failedDownloads.length}):
          </Text>
          {failedDownloads.map((failure) => (
            <Text key={`${failure.fileId}-${failure.fileName}`} color="red">
              {failure.fileName}: {failure.reason}
            </Text>
          ))}
        </Box>
      )}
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
