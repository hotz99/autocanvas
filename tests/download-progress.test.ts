import { describe, expect, it } from "vitest";
import { Effect, Layer, Runtime, Stream } from "effect";
import * as HttpClient from "@effect/platform/HttpClient";
import { layer as NodeFileSystemLayer } from "@effect/platform-node/NodeFileSystem";
import { layer as NodePathLayer } from "@effect/platform-node/NodePath";
import {
  DownloadManager,
  DownloadManagerLive,
  ProgressUpdate,
} from "../src/services/DownloadManager";

const createHttpClientLayer = (
  chunks: ReadonlyArray<Uint8Array>,
  headers: Record<string, string>
) => {
  const response = {
    headers,
    stream: Stream.fromIterable(chunks),
    status: 200,
    request: {} satisfies Record<string, unknown>,
    cookies: {},
    formData: Effect.fail(new Error("not implemented")),
  };

  const unsupported = () => Effect.fail(new Error("not implemented"));

  const client: HttpClient.HttpClient = {
    get: () => Effect.succeed(response as any),
    execute: unsupported,
    head: unsupported,
    post: unsupported,
    patch: unsupported,
    put: unsupported,
    del: unsupported,
    options: unsupported,
  } as HttpClient.HttpClient;

  return Layer.succeed(HttpClient.HttpClient, client);
};

const buildDownloadManagerLayer = (
  chunks: ReadonlyArray<Uint8Array>,
  headers: Record<string, string>
) =>
  DownloadManagerLive.pipe(
    Layer.provide(createHttpClientLayer(chunks, headers)),
    Layer.provide(NodeFileSystemLayer),
    Layer.provide(NodePathLayer)
  );

const runWithLayer = async <A>(
  effect: Effect.Effect<A, never, DownloadManager>,
  layer: Layer.Layer<DownloadManager, never, never>
) => {
  const runtime = await Effect.runPromise(
    Effect.scoped(Layer.toRuntime(layer))
  );
  return Runtime.runPromise(runtime)(effect);
};

describe("DownloadManager progress updates", () => {
  it("emits incremental progress based on reported content length", async () => {
    const chunks = [Buffer.from("abcd"), Buffer.from("efgh")];
    const updates: ProgressUpdate[] = [];

    await runWithLayer(
      Effect.gen(function* () {
        const manager = yield* DownloadManager;
        yield* manager.downloadFiles(
          [
            {
              url: "https://example.com/file",
              destinationPath: "./tmp/test-file",
              fileId: 1,
            },
          ],
          (update) =>
            Effect.sync(() => {
              console.log("[progress-with-length]", {
                bytesWritten: update.bytesWritten,
                totalBytes: update.totalBytes,
                fileId: update.fileId,
              });
              updates.push(update);
            })
        );
      }),
      buildDownloadManagerLayer(chunks, { "content-length": "8" })
    );

    expect(updates).toHaveLength(2);
    expect(updates[0]).toMatchObject({ bytesWritten: 4, totalBytes: 8 });
    expect(updates[1]).toMatchObject({ bytesWritten: 8, totalBytes: 8 });
  });

  it("shows zero totals when the response omits the content-length header", async () => {
    const chunks = [Buffer.from("abc")];
    const updates: ProgressUpdate[] = [];

    await runWithLayer(
      Effect.gen(function* (_) {
        const manager = yield* _(DownloadManager);
        yield* _(
          manager.downloadFiles(
            [
              {
                url: "https://example.com/file",
                destinationPath: "./tmp/test-file-missing-header",
                fileId: 99,
              },
            ],
            (update) =>
              Effect.sync(() => {
                console.log("[progress-missing-length]", {
                  bytesWritten: update.bytesWritten,
                  totalBytes: update.totalBytes,
                  fileId: update.fileId,
                });
                updates.push(update);
              })
          )
        );
      }),
      buildDownloadManagerLayer(chunks, {})
    );

    expect(updates).toEqual([
      {
        fileId: 99,
        bytesWritten: 3,
        totalBytes: 0,
      },
    ]);
  });
});
