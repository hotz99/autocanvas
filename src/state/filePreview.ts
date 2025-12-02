import { Atom, Result } from "@effect-atom/atom-react"
import { Cause, Chunk, Effect, Option, Stream } from "effect"
import { Module } from "../domain/Canvas"
import { CanvasClient } from "../services/CanvasClient"
import { buildTree, collectModuleFileItems } from "../filePreview/buildTree"
import { FileMetadataResult, ModuleNode, RenderableRow } from "../filePreview/types"
import { runtime } from "./runtime"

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

const modulesByCourseAtom = Atom.family((courseId: number) =>
  runtime.atom(() =>
    Effect.gen(function* () {
      const canvasClient = yield* CanvasClient

      const modulesChunk = yield* canvasClient.getModules(courseId).pipe(Stream.runCollect)
      const modules = Chunk.toReadonlyArray(modulesChunk) as ReadonlyArray<Module>
      const items = collectModuleFileItems(modules)

      if (items.length === 0) {
        return buildTree(modules, [])
      }

      const metadata = yield* Effect.forEach(
        items,
        (item) =>
          canvasClient.getFile(item.fileId).pipe(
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
