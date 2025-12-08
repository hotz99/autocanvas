import { Context, Effect, Layer, Stream, Option, Chunk, Console, Data } from "effect";
import { Config, ConfigService } from "./ConfigService";
import { Course, Module, File as CanvasFile } from "../domain/Canvas";
import { Schema } from "effect";
import { TokenStore } from "./TokenStore";
import { HttpClient, HttpClientRequest } from "@effect/platform";

export interface DownloadProgress {
  readonly bytesWritten: number;
  readonly totalBytes: number;
}

export class CanvasClient extends Context.Tag("CanvasClient")<
  CanvasClient,
  {
    // TODO type `E = unknown` with custom errors
    readonly getCourses: Stream.Stream<Course, unknown>;
    readonly getModules: (courseId: number) => Stream.Stream<Module, unknown>;
    readonly getFile: (fileId: number) => Effect.Effect<CanvasFile, unknown>;
    readonly streamFile: <R>(
      fileId: number,
      onProgress: (progress: DownloadProgress) => Effect.Effect<void, never, R>
    ) => Stream.Stream<Uint8Array, unknown, R>;
  }
>() { }

const ABSOLUTE_URL_REGEX = /^[a-z][a-z\d+\-.]*:\/\//i;


// helpers

export const applyBaseUrlIfRelative = (
  request: HttpClientRequest.HttpClientRequest,
  baseUrl: string
) =>
  ABSOLUTE_URL_REGEX.test(request.url)
    ? request
    : request.pipe(HttpClientRequest.prependUrl(baseUrl));

export const resolveNextUrl = (
  linkHeader: string | undefined | null
): Option.Option<string> => {
  if (!linkHeader) return Option.none();
  const links = linkHeader.split(",");
  const nextLink = links.find((link) => link.includes('rel="next"'));
  if (!nextLink) return Option.none();
  const match = nextLink.match(/<([^>]+)>/);
  return match ? Option.some(match[1]) : Option.none();
};

export class CanvasClientError extends Data.TaggedError("ConfigError")<{
  message: string
}> { }

const wrapError = (e: unknown): CanvasClientError =>
  e instanceof CanvasClientError
    ? e
    : new CanvasClientError({ message: JSON.stringify(e) })



export const CanvasClientLive = Layer.effect(
  CanvasClient,
  Effect.gen(function* () {
    const configService = yield* ConfigService
    const tokenStore = yield* TokenStore
    const http = yield* HttpClient.HttpClient

    const resolveConfig = configService.load.pipe(
      Effect.flatMap(opt =>
        Option.isSome(opt)
          ? Effect.succeed(opt.value)
          : Effect.fail(
            new CanvasClientError({
              message: "Config not loaded — user must authenticate first"
            })
          )
      )
    )

    const resolveToken = tokenStore.getToken.pipe(
      Effect.flatMap(opt =>
        Option.isSome(opt)
          ? Effect.succeed(opt.value)
          : Effect.fail(
            new CanvasClientError({
              message: "Missing auth token — login required"
            })
          )
      )
    )

    const withAuth = (req: HttpClientRequest.HttpClientRequest) =>
      Effect.gen(function* () {
        const token = yield* resolveToken
        const authed = HttpClientRequest.setHeader(
          "Authorization",
          `Bearer ${token}`
        )(req)
        return yield* http.execute(authed)
      })

    const paginatedRequest = <A, I>(
      buildUrl: (cfg: Config) => string,
      schema: Schema.Schema<A, I>
    ): Stream.Stream<A, CanvasClientError, never> =>
      Stream.paginateChunkEffect<void | string, A, CanvasClientError, never>(
        undefined,
        cursor =>
          Effect.gen(function* () {
            const config = yield* resolveConfig.pipe(
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const url = cursor ?? buildUrl(config)

            const response = yield* withAuth(HttpClientRequest.get(url)).pipe(
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const items = yield* response.json.pipe(
              Effect.flatMap(Schema.decodeUnknown(Schema.Array(schema))),
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const next = resolveNextUrl(response.headers["link"])

            return [Chunk.fromIterable(items), next] as const
          }).pipe(
            Effect.catchAll(err => Effect.fail(wrapError(err)))
          )
      )

    return CanvasClient.of({
      getCourses: paginatedRequest(
        config => `${config.baseUrl}/api/v1/courses?enrollment_type=student&include[]=term`,
        Course
      ),

      getModules: (courseId: number) =>
        paginatedRequest(
          config => `${config.baseUrl}/api/v1/courses/${courseId}/modules?include[]=items&include[]=content_details`,
          Module
        ),

      getFile: (fileId: number) =>
        Effect.gen(function* () {
          const config = yield* resolveConfig
          const response = yield* withAuth(
            HttpClientRequest.get(
              `${config.baseUrl}/api/v1/files/${fileId}`
            )
          )
          const json = yield* response.json
          return yield* Schema.decodeUnknown(CanvasFile)(json)
        }),

      streamFile: <R>(
        fileId: number,
        onProgress: (progress: DownloadProgress) => Effect.Effect<void, never, R>
      ) =>
        Stream.asyncEffect<Uint8Array, CanvasClientError, R>(emit =>
          Effect.gen(function* () {
            const config = yield* resolveConfig.pipe(
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const fileResp = yield* withAuth(
              HttpClientRequest.get(`${config.baseUrl}/api/v1/files/${fileId}`)
            ).pipe(
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const fileJson = yield* fileResp.json.pipe(
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const file = yield* Schema.decodeUnknown(CanvasFile)(fileJson).pipe(
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const downloadResp = yield* withAuth(
              HttpClientRequest.get(file.url)
            ).pipe(
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const totalBytes = Number(downloadResp.headers["content-length"] ?? 0)
            let downloaded = 0

            yield* downloadResp.stream.pipe(
              Stream.tap(chunk =>
                Effect.gen(function* () {
                  downloaded += chunk.length
                  emit.chunk(Chunk.of(chunk))
                  yield* onProgress({ bytesWritten: downloaded, totalBytes })
                }).pipe(
                  Effect.catchAll(err => Effect.fail(wrapError(err)))
                )
              ),
              Stream.catchAll(err => Stream.fail(wrapError(err))),
              Stream.runDrain
            )

            emit.end()
          }).pipe(
            Effect.catchAll(err => Effect.fail(wrapError(err)))
          )
        ),
    })
  })
)

