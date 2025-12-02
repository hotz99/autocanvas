import { Option } from "effect"
import { File as CanvasFile, Module } from "../domain/Canvas"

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
