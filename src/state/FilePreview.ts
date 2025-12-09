import { Atom, Result } from "@effect-atom/atom-react"
import { Cause, Chunk, Effect, Option, Stream } from "effect"
import { File as CanvasFile, Module, ModuleItem } from "../domain/Canvas"
import { CanvasClient } from "../services/CanvasClient"
import { runtimeAtom } from "./Runtime"

// ============================================================================
// TYPES
// ============================================================================

export interface ModuleFileItem {
  readonly module: Module
  readonly title: string
  readonly fileId: number
}

export interface FileMetadataResult {
  readonly moduleId: number
  readonly fileId: number
  readonly moduleName: string
  readonly metadata: Option.Option<CanvasFile>
  readonly status: "ready" | "error"
  readonly error: Option.Option<string>
}

export interface FileNode {
  readonly moduleId: number
  readonly moduleName: string
  readonly id: number
  readonly originalName: string
  readonly url: Option.Option<string>
  readonly size: Option.Option<number>
  readonly status: "ready" | "error"
  readonly error: Option.Option<string>
}

export interface ModuleNode {
  readonly id: number
  readonly name: string
  readonly files: ReadonlyArray<FileNode>
}

export interface RenderableModuleRow {
  readonly kind: "module"
  readonly moduleId: number
  readonly label: string
  readonly depth: number
  readonly expanded: boolean
}

export interface RenderableFileRow {
  readonly kind: "file"
  readonly moduleId: number
  readonly fileId: number
  readonly depth: number
}

export interface RenderableSelectAllRow {
  readonly kind: "selectAll"
}

export type RenderableRow = RenderableModuleRow | RenderableFileRow | RenderableSelectAllRow

export interface FilePreviewReadyState {
  readonly status: "ready"
  readonly modules: ReadonlyArray<ModuleNode>
}

export interface FilePreviewLoadingState {
  readonly status: "loading"
}

export interface FilePreviewErrorState {
  readonly status: "error"
  readonly message: string
}

export type FilePreviewDataState =
  | FilePreviewReadyState
  | FilePreviewLoadingState
  | FilePreviewErrorState

export interface SelectAllState {
  readonly checked: boolean
  readonly indeterminate: boolean
}

// ============================================================================
// HELPERS
// ============================================================================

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

const renderableRowsBase: ReadonlyArray<RenderableRow> = [{ kind: "selectAll" }]

export const buildRenderableRows = (
  modules: ReadonlyArray<ModuleNode>,
  expandedModules: Readonly<Record<number, boolean>>
): ReadonlyArray<RenderableRow> => {
  const flattened: RenderableRow[] = [...renderableRowsBase]
  for (const module of modules) {
    const expanded = expandedModules[module.id] ?? true
    flattened.push({
      kind: "module",
      moduleId: module.id,
      label: module.name,
      depth: 0,
      expanded
    })
    if (expanded) {
      for (const file of module.files) {
        flattened.push({
          kind: "file",
          moduleId: module.id,
          fileId: file.id,
          depth: 1
        })
      }
    }
  }
  return flattened
}

export const toFilePreviewState = (result: Result.Result<ReadonlyArray<ModuleNode>, unknown>): FilePreviewDataState =>
  Result.match(result, {
    onInitial: (): FilePreviewLoadingState => ({ status: "loading" }),
    onFailure: (failure): FilePreviewErrorState => ({
      status: "error",
      message: Cause.pretty(failure.cause)
    }),
    onSuccess: (success): FilePreviewReadyState => ({
      status: "ready",
      modules: success.value
    })
  })

// ============================================================================
// ATOMS
// ============================================================================

export const renameMapAtom = Atom.family((courseId: number): Atom.Writable<Record<number, string>, Record<number, string>> =>
  Atom.make<Record<number, string>>({})
)
export const selectedFileIdsAtom = Atom.family((courseId: number): Atom.Writable<Set<number>, Set<number>> =>
  Atom.make<Set<number>>(new Set<number>())
)
export const expandedModulesAtom = Atom.family((courseId: number): Atom.Writable<Record<number, boolean>, Record<number, boolean>> =>
  Atom.make<Record<number, boolean>>({})
)
export const editingFileIdAtom = Atom.family((courseId: number): Atom.Writable<number | null, number | null> =>
  Atom.make<number | null>(null)
)
export const renameDraftAtom = Atom.family((courseId: number): Atom.Writable<string, string> =>
  Atom.make("")
)
export const initializedAtom = Atom.family((courseId: number): Atom.Writable<boolean, boolean> =>
  Atom.make(false)
)
export const focusedIndexAtoms = Atom.family((courseId: number): Atom.Writable<number, number> =>
  Atom.make(0)
)

const modulesByCourseAtom = Atom.family((courseId: number) =>
  runtimeAtom.atom(() =>
    Effect.gen(function* () {
      const canvasClient = yield* CanvasClient

      const modulesChunk = yield* canvasClient.listModules(courseId).pipe(Stream.runCollect)
      const modules = Chunk.toReadonlyArray(modulesChunk) as ReadonlyArray<Module>
      const items = collectModuleFileItems(modules)

      if (items.length === 0) {
        return buildTree(modules, [])
      }

      const metadata = yield* Effect.forEach(
        items,
        (item) =>
          canvasClient.getFileMeta(item.fileId).pipe(
            Effect.map((file): FileMetadataResult => ({
              moduleId: item.module.id,
              moduleName: item.module.name,
              fileId: item.fileId,
              metadata: Option.some(file),
              status: "ready",
              error: Option.none()
            })),
            Effect.catchAll((error): Effect.Effect<FileMetadataResult, never> =>
              Effect.succeed({
                moduleId: item.module.id,
                moduleName: item.module.name,
                fileId: item.fileId,
                metadata: Option.none(),
                status: "error",
                error: Option.some(error instanceof Error ? error.message : String(error))
              })
            )
          ),
        { concurrency: 10 }
      )

      return buildTree(modules, metadata)
    }).pipe(
      Effect.catchAll((error) =>
        Effect.fail(error instanceof Error ? error : new Error(String(error)))
      )
    )
  )
)

export const filePreviewResultAtom = modulesByCourseAtom

export const filePreviewStateAtom = Atom.family((courseId: number) =>
  Atom.make((get) => toFilePreviewState(get(filePreviewResultAtom(courseId))))
)

export const modulesAtom = Atom.family((courseId: number) =>
  Atom.make((get) =>
    Result.match(get(filePreviewResultAtom(courseId)), {
      onInitial: () => [] as ReadonlyArray<ModuleNode>,
      onFailure: () => [] as ReadonlyArray<ModuleNode>,
      onSuccess: (success) => success.value
    })
  )
)

export const renderableRowsAtom = Atom.family((courseId: number) =>
  Atom.make((get) => buildRenderableRows(get(modulesAtom(courseId)), get(expandedModulesAtom(courseId))))
)

export const clampFocusedIndexAtom = Atom.family((courseId: number) =>
  Atom.make((get) => {
    const rows = get(renderableRowsAtom(courseId))
    const focusedIndex = get(focusedIndexAtoms(courseId))
    const maxIndex = rows.length - 1
    if (focusedIndex > maxIndex) {
      get.set(focusedIndexAtoms(courseId), Math.max(0, Math.min(focusedIndex, maxIndex)))
    }
  })
)

export const hydrateCourseStateAtom = Atom.family((courseId: number) =>
  Atom.make((get) => {
    const result = get(filePreviewResultAtom(courseId))
    const initialized = get(initializedAtom(courseId))

    if (initialized) {
      return
    }

    if (!Result.isSuccess(result)) {
      return
    }

    const modules = result.value
    const nextRenames: Record<number, string> = {}
    const nextSelection = new Set<number>()
    const nextExpanded: Record<number, boolean> = {}

    for (const module of modules) {
      nextExpanded[module.id] = true
      for (const file of module.files) {
        nextRenames[file.id] = file.originalName
        if (file.status === "ready") {
          nextSelection.add(file.id)
        }
      }
    }

    get.set(renameMapAtom(courseId), nextRenames)
    get.set(selectedFileIdsAtom(courseId), nextSelection)
    get.set(expandedModulesAtom(courseId), nextExpanded)
    get.set(editingFileIdAtom(courseId), null)
    get.set(renameDraftAtom(courseId), "")
    get.set(initializedAtom(courseId), true)
    get.set(focusedIndexAtoms(courseId), 0)
  })
)

export const selectAllStateAtom = Atom.family((courseId: number) =>
  Atom.make((get): SelectAllState => {
    const modules = get(modulesAtom(courseId))
    const totalFiles = modules.reduce((count, module) => count + module.files.length, 0)
    const selected = get(selectedFileIdsAtom(courseId)).size
    const checked = totalFiles > 0 && selected === totalFiles
    const indeterminate = selected > 0 && selected < totalFiles
    return { checked, indeterminate }
  })
)
