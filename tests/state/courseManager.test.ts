import { describe, expect, it } from "vitest"
import { Registry } from "@effect-atom/atom-react"
import { Option } from "effect"
import {
  DownloadTaskState,
  buildDestinationPath,
  courseTaskIdsAtom,
  downloadStatsAtom,
  downloadTaskAtom,
  failedDownloadsAtom,
  sanitizePathSegment,
  viewStateAtom
} from "../../src/state/courseManager"

describe("courseManager helpers", () => {
  it("sanitizes path segments", () => {
    expect(sanitizePathSegment("Course /Name")).toBe("Course _Name")
    expect(sanitizePathSegment("***"))
      .toBe("___")
    expect(sanitizePathSegment(""))
      .toBe("_")
  })

  it("builds destination paths with sanitized segments", () => {
    const path = buildDestinationPath("Course /Name", "Module?", "File#.pdf")
    expect(path).toBe("./downloads/Course _Name/Module_/File_.pdf")
  })
})

describe("courseManager derived atoms", () => {
  const makeTaskState = (
    courseId: number,
    overrides: Partial<DownloadTaskState> = {}
  ): DownloadTaskState => ({
    courseId,
    fileId: 1,
    finalName: "file.pdf",
    moduleName: "Module",
    fileSize: Option.some(200),
    destinationPath: "./downloads/file.pdf",
    status: "PENDING",
    progress: Option.some(0),
    bytesWritten: 0,
    totalBytes: Option.none(),
    error: Option.none(),
    ...overrides
  })

  it("counts finished tasks from download task atoms", () => {
    const courseId = 42
    const registry = Registry.make()

    registry.set(courseTaskIdsAtom(courseId), [1, 2])
    registry.set(downloadTaskAtom(1), makeTaskState(courseId, { status: "DONE", progress: Option.some(100) }))
    registry.set(downloadTaskAtom(2), makeTaskState(courseId, { fileId: 2, status: "DOWNLOADING" }))

    const stats = registry.get(downloadStatsAtom(courseId))
    expect(stats.finishedFilesCount).toBe(1)
    expect(stats.totalFilesCount).toBe(2)
  })

  it("derives failed downloads from per-file task state", () => {
    const courseId = 99
    const registry = Registry.make()

    registry.set(courseTaskIdsAtom(courseId), [2])
    registry.set(
      downloadTaskAtom(2),
      makeTaskState(courseId, {
        fileId: 2,
        finalName: "mystery.bin",
        status: "FAILED",
        error: Option.some("boom")
      })
    )
    registry.set(viewStateAtom(courseId), "DONE")

    const failures = registry.get(failedDownloadsAtom(courseId))
    expect(failures).toEqual([{ fileId: 2, fileName: "mystery.bin", reason: "boom" }])
  })
})
