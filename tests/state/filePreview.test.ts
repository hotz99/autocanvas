import { describe, expect, it } from "vitest"
import * as AtomRegistry from "@effect-atom/atom/Registry"
import { Result } from "@effect-atom/atom-react"
import { ModuleNode } from "../../src/filePreview/types"
import {
  renameMapAtom,
  selectedFileIdsAtom,
  toFilePreviewState
} from "../../src/state/filePreview"

describe("state/filePreview", () => {
  it("provides isolated rename maps per course", () => {
    const registry = AtomRegistry.make()
    const renameForCourseA = renameMapAtom(1)
    const renameForCourseB = renameMapAtom(2)

    expect(registry.get(renameForCourseA)).toEqual({})
    registry.set(renameForCourseA, { 10: "file.pdf" })
    expect(registry.get(renameForCourseA)).toEqual({ 10: "file.pdf" })
    expect(registry.get(renameForCourseB)).toEqual({})

    registry.dispose()
  })

  it("initializes selected file ids as empty sets", () => {
    const registry = AtomRegistry.make()
    const selected = registry.get(selectedFileIdsAtom(42))
    expect(selected.size).toBe(0)

    registry.dispose()
  })

  it("maps Result states to preview states", () => {
    const modules: ModuleNode[] = [{ id: 1, name: "Intro", files: [] }]
    const successState = toFilePreviewState(Result.success(modules))
    expect(successState.status).toBe("ready")
    expect(successState.modules).toBe(modules)

    const failureState = toFilePreviewState(Result.fail(new Error("boom")))
    expect(failureState.status).toBe("error")
    expect(failureState.message).toContain("boom")

    const loadingState = toFilePreviewState(Result.initial<ReadonlyArray<ModuleNode>, Error>())
    expect(loadingState.status).toBe("loading")
  })
})
