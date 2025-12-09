import { useAtom, useAtomValue } from "@effect-atom/atom-react"
import { useInput } from "ink"
import { RenderableRow } from "../../state/FilePreview"
import {
  clampFocusedIndexAtom,
  focusedIndexAtoms,
  renderableRowsAtom
} from "../../state/FilePreview"

interface UseNavigationArgs {
  readonly courseId: number
  readonly isRenaming: boolean
  readonly onToggleModule: (moduleId: number) => void
  readonly onStartRename: (fileId: number) => void
  readonly onToggleSelectAll: () => void
}

export interface NavigationState {
  readonly rows: ReadonlyArray<RenderableRow>
  readonly focusedIndex: number
}

export const useNavigation = ({
  courseId,
  isRenaming,
  onToggleModule,
  onStartRename,
  onToggleSelectAll
}: UseNavigationArgs): NavigationState => {
  const rows = useAtomValue(renderableRowsAtom(courseId))
  useAtomValue(clampFocusedIndexAtom(courseId))
  const [focusedIndex, setFocusedIndex] = useAtom(focusedIndexAtoms(courseId))

  useInput(
    (input, key) => {
      if (isRenaming) {
        return
      }

      if (key.upArrow || input === 'k') {
        setFocusedIndex((prev) => Math.max(0, prev - 1))
        return
      }

      if (key.downArrow || input === 'j') {
        setFocusedIndex((prev) => Math.min(rows.length - 1, prev + 1))
        return
      }

      if (key.return) {
        const row = rows[focusedIndex]
        if (!row) return
        if (row.kind === "module") {
          onToggleModule(row.moduleId)
          return
        }
        if (row.kind === "file") {
          onStartRename(row.fileId)
          return
        }
        if (row.kind === "selectAll") {
          onToggleSelectAll()
        }
      }
    },
    { isActive: rows.length > 0 }
  )

  return {
    rows,
    focusedIndex
  }
}
