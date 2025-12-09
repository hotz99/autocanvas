import { useAtomValue } from "@effect-atom/atom-react"
import { FilePreviewDataState, filePreviewStateAtom } from "../../state/FilePreview"

export const useFilePreviewData = (courseId: number): FilePreviewDataState => {
  return useAtomValue(filePreviewStateAtom(courseId))
}
