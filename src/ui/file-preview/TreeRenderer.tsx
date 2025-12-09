import React from "react"
import { Box, Text } from "ink"
import chalk from "chalk"
import { ModuleNode, RenderableRow } from "../../state/FilePreview"
import { RenameInput } from "./RenameInput"

interface TreeRendererProps {
  readonly rows: ReadonlyArray<RenderableRow>
  readonly modules: ReadonlyArray<ModuleNode>
  readonly renameMap: Readonly<Record<number, string>>
  readonly selectedFileIds: ReadonlySet<number>
  readonly focusedIndex: number
  readonly editingFileId: number | null
  readonly renameDraft: string
  readonly onRenameChange: (value: string) => void
  readonly onRenameSubmit: () => void
  readonly onRenameCancel: () => void
  readonly selectAllState: { readonly checked: boolean; readonly indeterminate: boolean }
}

const getModuleById = (modules: ReadonlyArray<ModuleNode>, id: number) => modules.find((module) => module.id === id)

const getFileFromModule = (module: ModuleNode | undefined, fileId: number) =>
  module?.files.find((file) => file.id === fileId)

const renderSelectAllRow = (
  focused: boolean,
  { checked, indeterminate }: TreeRendererProps["selectAllState"]
) => {
  const checkbox = indeterminate ? "-" : checked ? "x" : " "
  const label = `${chalk.green("[")}${checkbox}${chalk.green("]")} Select all`
  return (
    <Text color={focused ? "green" : undefined} bold={focused}>
      {label}
    </Text>
  )
}

const moduleRow = (module: ModuleNode, expanded: boolean, focused: boolean) => {
  const arrow = expanded ? "▼" : "▶"
  return (
    <Text color={focused ? "green" : undefined} bold={focused}>
      {`${arrow} ${chalk.blue("📂")} ${module.name}`}
    </Text>
  )
}

const fileRow = (
  module: ModuleNode | undefined,
  fileId: number,
  focused: boolean,
  renameMap: Readonly<Record<number, string>>,
  selected: boolean,
  editingFileId: number | null,
  renameDraft: string,
  onRenameChange: (value: string) => void,
  onRenameSubmit: () => void,
  onRenameCancel: () => void
) => {
  if (!module) return null
  const file = getFileFromModule(module, fileId)
  if (!file) return null

  const fileIndex = module.files.findIndex((entry) => entry.id === fileId)
  const isLast = fileIndex === module.files.length - 1
  const branch = isLast ? "└──" : "├──"
  const checkbox = selected ? "[x]" : "[ ]"
  const isEditing = editingFileId === fileId
  const renamedValue = renameMap[fileId] ?? file.originalName
  const renamed = renamedValue !== file.originalName
  const fileLabel = `${checkbox} ${chalk.white("📄")} ${file.originalName}`
  const renameSuffix = renamed ? ` ➜ ${chalk.yellow("✏️")} ${renamedValue}` : ""
  const errorSuffix = file.status === "error" ? chalk.red(" (metadata unavailable)") : ""

  return (
    <Box flexDirection="row">
      <Text>{`   ${branch} `}</Text>
      {isEditing ? (
        <Box>
          <Text>{chalk.cyan("✏️ ")} </Text>
          <RenameInput value={renameDraft} onChange={onRenameChange} onSubmit={onRenameSubmit} onCancel={onRenameCancel} />
        </Box>
      ) : (
        <Text color={focused ? "green" : undefined} bold={focused}>
          {fileLabel}
          {renameSuffix}
          {errorSuffix}
        </Text>
      )}
    </Box>
  )
}

export const TreeRenderer: React.FC<TreeRendererProps> = ({
  rows,
  modules,
  renameMap,
  selectedFileIds,
  focusedIndex,
  editingFileId,
  renameDraft,
  onRenameChange,
  onRenameSubmit,
  onRenameCancel,
  selectAllState
}) => {
  return (
    <Box flexDirection="column" gap={0}>
      {rows.map((row, index) => {
        const focused = index === focusedIndex
        if (row.kind === "selectAll") {
          return (
            <Box key="select-all">
              {renderSelectAllRow(focused, selectAllState)}
            </Box>
          )
        }
        if (row.kind === "module") {
          const module = getModuleById(modules, row.moduleId)
          if (!module) return null
          return (
            <Box key={`module-${row.moduleId}`} marginTop={index === 0 ? 0 : 1}>
              {moduleRow(module, row.expanded, focused)}
            </Box>
          )
        }
        const module = getModuleById(modules, row.moduleId)
        return (
          <Box key={`file-${row.fileId}`}>
            {fileRow(
              module,
              row.fileId,
              focused,
              renameMap,
              selectedFileIds.has(row.fileId),
              editingFileId,
              renameDraft,
              onRenameChange,
              onRenameSubmit,
              onRenameCancel
            )}
          </Box>
        )
      })}
    </Box>
  )
}
