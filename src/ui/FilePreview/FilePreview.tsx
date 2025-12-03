import React from "react"
import { Box, Text, useInput } from "ink"
import chalk from "chalk"
import { useAtom, useAtomValue } from "@effect-atom/atom-react"
import { Course } from "../../domain/Canvas"
import { FileNode } from "../../filePreview/types"
import { useFilePreviewData } from "./useFilePreviewData"
import { useNavigation } from "./useNavigation"
import { TreeRenderer } from "./TreeRenderer"
import {
  editingFileIdAtom,
  expandedModulesAtom,
  hydrateCourseStateAtom,
  renameDraftAtom,
  renameMapAtom,
  selectAllStateAtom,
  selectedFileIdsAtom
} from "../../state/filePreview"

export interface DownloadRequest {
  readonly files: ReadonlyArray<{ readonly file: FileNode; readonly finalName: string }>
}

interface FilePreviewProps {
  readonly course: Course
  readonly onBack: () => void
  readonly onRequestDownload: (request: DownloadRequest) => void
}

const INVALID_FILE_CHARS = /[\\/:*?"<>|]/g

const ensureExtension = (value: string, original: string) => {
  const originalExtIndex = original.lastIndexOf(".")
  if (originalExtIndex <= 0) {
    return value
  }
  const ext = original.slice(originalExtIndex)
  return value.toLowerCase().endsWith(ext.toLowerCase()) ? value : `${value}${ext}`
}

const sanitizeRename = (value: string, original: string) => {
  const trimmed = value.trim() || original
  const cleaned = trimmed.replace(INVALID_FILE_CHARS, "_")
  return ensureExtension(cleaned, original)
}

const findFile = (modules: ReadonlyArray<{ files: ReadonlyArray<FileNode> }>, fileId: number) => {
  for (const module of modules) {
    const match = module.files.find((file) => file.id === fileId)
    if (match) return match
  }
  return undefined
}

export const FilePreview: React.FC<FilePreviewProps> = ({ course, onBack, onRequestDownload }) => {
  const dataState = useFilePreviewData(course.id)
  const modules = dataState.status === "ready" ? dataState.modules : []
  const [renameMap, setRenameMap] = useAtom(renameMapAtom(course.id))
  const [selectedFileIds, setSelectedFileIds] = useAtom(selectedFileIdsAtom(course.id))
  const [expandedModules, setExpandedModules] = useAtom(expandedModulesAtom(course.id))
  const [editingFileId, setEditingFileId] = useAtom(editingFileIdAtom(course.id))
  const [renameDraft, setRenameDraft] = useAtom(renameDraftAtom(course.id))
  useAtomValue(hydrateCourseStateAtom(course.id))
  const selectAllState = useAtomValue(selectAllStateAtom(course.id))

  const toggleSelectAll = () => {
    if (selectAllState.checked) {
      setSelectedFileIds(new Set<number>())
    } else {
      const next = new Set<number>()
      modules.forEach((module) => module.files.forEach((file) => file.status === "ready" && next.add(file.id)))
      setSelectedFileIds(next)
    }
  }

  const toggleModule = (moduleId: number) => {
    setExpandedModules((prev) => ({ ...prev, [moduleId]: !(prev[moduleId] ?? true) }))
  }

  const toggleFileSelection = (fileId: number) => {
    setSelectedFileIds((prev) => {
      const next = new Set(prev)
      if (next.has(fileId)) {
        next.delete(fileId)
      } else {
        next.add(fileId)
      }
      return next
    })
  }

  const toggleModuleSelection = (moduleId: number) => {
    setSelectedFileIds((prev) => {
      const module = modules.find((m) => m.id === moduleId)
      if (!module) {
        return prev
      }
      const readyIds = module.files.filter((file) => file.status === "ready").map((file) => file.id)
      if (readyIds.length === 0) {
        return prev
      }
      const next = new Set(prev)
      const hasAll = readyIds.every((id) => next.has(id))
      if (hasAll) {
        readyIds.forEach((id) => next.delete(id))
      } else {
        readyIds.forEach((id) => next.add(id))
      }
      return next
    })
  }

  const navigation = useNavigation({
    courseId: course.id,
    isRenaming: editingFileId !== null,
    onToggleModule: toggleModule,
    onStartRename: (fileId) => {
      const file = findFile(modules, fileId)
      if (!file || file.status === "error") return
      setEditingFileId(fileId)
      setRenameDraft(renameMap[fileId] ?? file.originalName)
    },
    onToggleSelectAll: toggleSelectAll
  })

  const finishRenaming = (shouldSave: boolean) => {
    if (editingFileId === null) return
    const file = findFile(modules, editingFileId)
    if (!file) {
      setEditingFileId(null)
      return
    }
    if (shouldSave) {
      const sanitized = sanitizeRename(renameDraft, file.originalName)
      setRenameMap((prev) => ({ ...prev, [editingFileId]: sanitized }))
    }
    setEditingFileId(null)
    setRenameDraft("")
  }

  const downloadSelection = () => {
    if (dataState.status !== "ready") return
    const files = modules.flatMap((module) =>
      module.files.filter((file) => selectedFileIds.has(file.id) && file.status === "ready").map((file) => ({
        file,
        finalName: renameMap[file.id] ?? file.originalName
      }))
    )

    if (files.length === 0) return
    onRequestDownload({ files })
  }

  const focusedRow = navigation.rows[navigation.focusedIndex]

  useInput(
    (input, key) => {
      if (editingFileId !== null) {
        return
      }

      if (key.escape) {
        onBack()
        return
      }

      if (input?.toLowerCase() === "d") {
        downloadSelection()
        return
      }

      if (input === " " && focusedRow?.kind === "file") {
        toggleFileSelection(focusedRow.fileId)
        return
      }

      if (input === " " && focusedRow?.kind === "module") {
        toggleModuleSelection(focusedRow.moduleId)
        return
      }

      if (input === " " && focusedRow?.kind === "selectAll") {
        toggleSelectAll()
      }
    },
    { isActive: dataState.status === "ready" }
  )

  if (dataState.status === "loading") {
    return (
      <Box flexDirection="column">
        <Text color="green">Fetching modules and files...</Text>
      </Box>
    )
  }

  if (dataState.status === "error") {
    return (
      <Box flexDirection="column">
        <Text color="red">Failed to load files: {dataState.message}</Text>
        <Text color="gray">Press Esc to go back.</Text>
      </Box>
    )
  }

  return (
    <Box flexDirection="column" borderStyle="round" borderColor="cyan" padding={1} gap={1}>
      <Box flexDirection="column">
        <Text bold>
          [{course.name}] / Module ➜ File ➜ Renamed
        </Text>
        <Text color="gray">
          Use {chalk.bold("↑")} / {chalk.bold("↓")} to navigate, Enter to rename files, Space to toggle selection, {chalk.bold("d")} to
          download, Esc to go back.
        </Text>
      </Box>
      <TreeRenderer
        rows={navigation.rows}
        modules={modules}
        renameMap={renameMap}
        selectedFileIds={selectedFileIds}
        focusedIndex={navigation.focusedIndex}
        editingFileId={editingFileId}
        renameDraft={renameDraft}
        onRenameChange={setRenameDraft}
        onRenameSubmit={() => finishRenaming(true)}
        onRenameCancel={() => finishRenaming(false)}
        selectAllState={selectAllState}
      />
    </Box>
  )
}
