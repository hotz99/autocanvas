import { Option } from "effect"
import { File as CanvasFile, Module, ModuleItem } from "../domain/Canvas"
import { FileNode, FileMetadataResult, ModuleFileItem, ModuleNode } from "./types"

const isFileItem = (item: ModuleItem): item is ModuleItem & { readonly content_id: number } =>
  item.type === "File" && typeof item.content_id === "number"

export const collectModuleFileItems = (modules: ReadonlyArray<Module>): ReadonlyArray<ModuleFileItem> => {
  const items: ModuleFileItem[] = []

  for (const module of modules) {
    const moduleItems = module.items ?? []
    for (const item of moduleItems) {
      if (isFileItem(item)) {
        items.push({
          module,
          title: item.title,
          fileId: item.content_id
        })
      }
    }
  }

  return items
}

const toOption = <T>(value: T | null | undefined): Option.Option<T> =>
  value == null ? Option.none() : Option.some(value)

const toFileNode = (file: FileMetadataResult | undefined, fallback: ModuleFileItem): FileNode => {
  const metadataOption = file?.metadata ?? Option.none<CanvasFile>()

  if (!file || file.status === "error" || Option.isNone(metadataOption)) {
    const metadata = Option.match(metadataOption, {
      onNone: () => undefined,
      onSome: (value) => value
    })

    return {
      moduleId: fallback.module.id,
      moduleName: fallback.module.name,
      id: fallback.fileId,
      originalName: metadata?.display_name ?? fallback.title ?? `File ${fallback.fileId}`,
      url: toOption(metadata?.url),
      size: typeof metadata?.size === "number" ? Option.some(metadata.size) : Option.none(),
      status: "error",
      error: file?.error ?? Option.some("Unable to load file metadata")
    }
  }

  const metadata = metadataOption.value

  return {
    moduleId: fallback.module.id,
    moduleName: fallback.module.name,
    id: file.fileId,
    originalName: metadata.display_name,
    url: toOption(metadata.url),
    size: typeof metadata.size === "number" ? Option.some(metadata.size) : Option.none(),
    status: "ready",
    error: Option.none()
  }
}

export const buildTree = (modules: ReadonlyArray<Module>, metadata: ReadonlyArray<FileMetadataResult>): ReadonlyArray<ModuleNode> => {
  const metadataByFileId = new Map<number, FileMetadataResult>()
  for (const entry of metadata) {
    metadataByFileId.set(entry.fileId, entry)
  }

  return modules
    .map((module) => {
      const moduleItems: ReadonlyArray<ModuleItem> = module.items ?? []
      const files = moduleItems
        .filter(isFileItem)
        .map((item) => {
          const fallback: ModuleFileItem = { module, title: item.title, fileId: item.content_id }
          const fileNode = toFileNode(metadataByFileId.get(item.content_id), fallback)
          return fileNode
        })

      return {
        id: module.id,
        name: module.name,
        files
      }
    })
    .filter((node) => node.files.length > 0)
}
