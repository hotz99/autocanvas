import { describe, expect, it } from "vitest"
// TODO use bunFs
import { readFileSync } from "node:fs"
import { Schema } from "effect"
import { Module } from "../../src/domain/Canvas"

const decodeModule = Schema.decodeUnknownSync(Module)
const decodeModules = Schema.decodeUnknownSync(Schema.Array(Module))

const modulesDataUrl = new URL("../test_data/modules.json", import.meta.url)
const rawData = JSON.parse(readFileSync(modulesDataUrl, "utf-8")) as {
  readonly data: ReadonlyArray<{
    readonly course: any
    readonly modules: ReadonlyArray<any>
  }>
}

describe("domain/Canvas Module decoding", () => {
  it("should decode modules from test data successfully", () => {
    const firstCourseModules = rawData.data[0].modules

    const decoded = decodeModules(firstCourseModules)
    expect(decoded.length).toBeGreaterThan(0)
    expect(decoded[0].id).toBe(147969)
    expect(decoded[0].name).toBe("Welcome")
  })
})
