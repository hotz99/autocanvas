import { Context, Effect, Layer, Stream, Option, Chunk, Console, Data } from "effect";
import { ConfigService } from "./ConfigService";
import { decodeConfig } from "../domain/Config";
import { Course, Module, File as CanvasFile } from "../domain/Canvas";
import { Schema } from "effect";
import { TokenStore } from "./TokenStore";
import { HttpClient, HttpClientRequest } from "@effect/platform";

export class CanvasClientError extends Data.TaggedError("CanvasClientError")<{
  message: string
}> { }

export class CanvasClient extends Context.Tag("CanvasClient")<
  CanvasClient,
  {
    readonly listCourses: Stream.Stream<Course, CanvasClientError>;
    readonly listModules: (courseId: number) => Stream.Stream<Module, CanvasClientError>;
    readonly getFileMeta: (fileId: number) => Effect.Effect<CanvasFile, CanvasClientError>;
    // TODO is PubSub possible as a simpler alternative over emitting stream chunks + runDrain ?
    readonly fetchFileBytes: (fileId: number) => Stream.Stream<Uint8Array, CanvasClientError>;
  }
>() { }


const ABSOLUTE_URL_REGEX = /^[a-z][a-z\d+\-.]*:\/\//i;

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

const wrapError = (e: unknown): CanvasClientError =>
  e instanceof CanvasClientError
    ? e
    : new CanvasClientError({ message: JSON.stringify(e) })


export const CanvasClientLive = Layer.effect(
  CanvasClient,
  Effect.gen(function* () {
    const configService = yield* ConfigService
    const tokenStore = yield* TokenStore

    const resolveConfig = configService.load.pipe(
      Effect.flatMap((encoded) => decodeConfig(encoded)),
      Effect.mapError((err) =>
        new CanvasClientError({
          message: "Config not loaded — user must authenticate first"
        })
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



    const httpClient = (yield* HttpClient.HttpClient).pipe(
      HttpClient.mapRequestEffect((req) =>
        Effect.gen(function* () {
          const { baseUrl } = yield* resolveConfig
          const token = yield* resolveToken

          return req.pipe(
            // guard against duplicate base url due to
            // fully-qualified URL inputs such as file download link returned by Canvas
            r => ABSOLUTE_URL_REGEX.test(r.url)
              ? r
              : HttpClientRequest.prependUrl(baseUrl)(r),
            HttpClientRequest.setHeader("Authorization", `Bearer ${token}`)
          )
        })
      )
    )


    function paginate<A>(
      path: string,
      schema: Schema.Schema<A>
    ): Stream.Stream<A, CanvasClientError, never> {
      return Stream.paginateChunkEffect<string, A, CanvasClientError, never>(
        path,
        current =>
          httpClient.get(current).pipe(
            Effect.flatMap(response =>
              response.json.pipe(
                Effect.flatMap(Schema.decodeUnknown(Schema.Array(schema))),
                Effect.map(items => [
                  Chunk.fromIterable(items),
                  resolveNextUrl(response.headers["link"])
                ] as const)
              )
            ),
            Effect.catchAll(err => Effect.fail(wrapError(err)))
          )
      )
    }

    return CanvasClient.of({
      listCourses: paginate(
        `/api/v1/courses?enrollment_type=student&include[]=term`,
        Course
      ),

      listModules: (courseId: number) =>
        paginate(
          `/api/v1/courses/${courseId}/modules?include[]=items&include[]=content_details`,
          Module
        ),

      getFileMeta: (fileId: number) =>
        Effect.gen(function* () {
          const response = yield* httpClient.get(`/api/v1/files/${fileId}`)
          const json = yield* response.json
          return yield* Schema.decodeUnknown(CanvasFile)(json)
        }).pipe(
          Effect.catchAll(err => Effect.fail(wrapError(err)))
        ),

      fetchFileBytes: (fileId: number) =>
        Stream.asyncEffect<Uint8Array, CanvasClientError, never>(emit =>
          Effect.gen(function* () {
            const fileResp = yield* httpClient.get(`/api/v1/files/${fileId}`)


            const fileJson = yield* fileResp.json.pipe(
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const file = yield* Schema.decodeUnknown(CanvasFile)(fileJson).pipe(
              Effect.catchAll(err => Effect.fail(wrapError(err)))
            )

            const downloadResp = yield* httpClient.get(file.url)


            yield* downloadResp.stream.pipe(
              // emit each `Uint8Array` wrapped in `Chunk`
              Stream.tap(chunk => Effect.sync(() => emit.chunk(Chunk.of(chunk)))),
              Stream.catchAll(err => Stream.fail(wrapError(err))),
              // runDrain drives the internal HTTP stream to completion so that side effects (emitting data) execute 
              // without it, inner stream would never be executed, tap would never trigger, emit.chunk would never be called
              // runDrain discards emitted events within the context of this pipeline, but the "subscriber" (eg DownloadManager)
              // has received each emitted chunk already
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
