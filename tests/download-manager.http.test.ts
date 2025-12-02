import { beforeAll, afterAll, describe, expect, it } from "@effect/vitest"
import { Effect, Layer } from "effect"
import { FileSystem } from "@effect/platform"
import { NodeFileSystem, NodePath } from "@effect/platform-node"
import * as HttpClient from "@effect/platform/HttpClient"
import type { HttpClient as HttpClientType } from "@effect/platform/HttpClient"
import * as HttpClientResponse from "@effect/platform/HttpClientResponse"
import * as HttpClientRequest from "@effect/platform/HttpClientRequest"
import path from "node:path"
import { promises as fs } from "node:fs"
import {
  DownloadManager,
  DownloadManagerLive,
  type ProgressUpdate
} from "../src/services/DownloadManager"

const downloadsRoot = path.resolve("tmp/download-manager-tests")
const servedFiles: Record<string, string> = {
  "/files/dummy.txt": "Dummy text served over a mocked HTTP endpoint.",
  "/files/second.txt": "A second file ensuring multiple downloads succeed."
}

const createMockHttpClient = (): HttpClientType => {
  const respond = (request: HttpClientRequest.HttpClientRequest, url: URL) => {
    const body = servedFiles[url.pathname]
    if (!body) {
      return Effect.fail(new Error(`Mock HTTP 404 for ${url.pathname}`))
    }
    const response = HttpClientResponse.fromWeb(
      request,
      new Response(body, {
        status: 200,
        headers: {
          "content-length": Buffer.byteLength(body, "utf8").toString(),
          "content-type": "text/plain"
        }
      })
    )
    return Effect.succeed(response)
  }

  const unsupported = (method: string) =>
    Effect.fail(new Error(`Mock HTTP client does not implement ${method}`))

  return {
    execute: (request) => respond(request, new URL(request.url)),
    get: (url) => respond(HttpClientRequest.get(url), new URL(url.toString())),
    head: () => unsupported("HEAD"),
    post: () => unsupported("POST"),
    patch: () => unsupported("PATCH"),
    put: () => unsupported("PUT"),
    del: () => unsupported("DELETE"),
    options: () => unsupported("OPTIONS")
  }
}

const mockHttpLayer = Layer.succeed(HttpClient.HttpClient, createMockHttpClient())

const downloadLayer = DownloadManagerLive.pipe(
  Layer.provideMerge(NodeFileSystem.layer),
  Layer.provideMerge(NodePath.layer),
  Layer.provideMerge(mockHttpLayer)
)

const baseUrl = "http://mock.local"

describe("@src/services/DownloadManager", () => {
  beforeAll(async () => {
    await fs.rm(downloadsRoot, { recursive: true, force: true }).catch(() => undefined)
    await fs.mkdir(downloadsRoot, { recursive: true })
  })

  afterAll(async () => {
    await fs.rm(downloadsRoot, { recursive: true, force: true }).catch(() => undefined)
  })

  it.effect("downloads the dummy text file served by the mock server", () =>
    Effect.gen(function* () {
      const manager = yield* DownloadManager
      const fsService = yield* FileSystem.FileSystem
      const destinationPath = path.join(downloadsRoot, "single", "dummy.txt")
      const updates: ProgressUpdate[] = []

      const summary = yield* manager.downloadFiles(
        [
          {
            url: `${baseUrl}/files/dummy.txt`,
            destinationPath,
            fileId: 1
          }
        ],
        (update) =>
          Effect.sync(() => {
            updates.push(update)
          })
      )

      expect(summary.failed).toEqual([])
      expect(updates).not.toHaveLength(0)
      expect(updates.at(-1)?.bytesWritten).toBe(Buffer.byteLength(servedFiles["/files/dummy.txt"], "utf8"))

      const saved = yield* fsService.readFileString(destinationPath)
      expect(saved).toBe(servedFiles["/files/dummy.txt"])
    }).pipe(Effect.provide(downloadLayer))
  )

  it.effect("downloads multiple files and writes them to nested directories", () =>
    Effect.gen(function* () {
      const manager = yield* DownloadManager
      const fsService = yield* FileSystem.FileSystem
      const tasks = [
        {
          url: `${baseUrl}/files/dummy.txt`,
          destinationPath: path.join(downloadsRoot, "batch", "alpha.txt"),
          fileId: 11
        },
        {
          url: `${baseUrl}/files/second.txt`,
          destinationPath: path.join(downloadsRoot, "batch", "nested", "beta.txt"),
          fileId: 12
        }
      ]

      const summary = yield* manager.downloadFiles(
        tasks,
        () => Effect.void
      )

      expect(summary.failed).toEqual([])

      for (const task of tasks) {
        const saved = yield* fsService.readFileString(task.destinationPath)
        const pathname = new URL(task.url).pathname
        expect(saved).toBe(servedFiles[pathname])
      }
    }).pipe(Effect.provide(downloadLayer))
  )
})
