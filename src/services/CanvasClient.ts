import { Context, Effect, Layer, Stream, Option, Chunk, Console } from "effect";
import { ConfigService } from "./ConfigService";
import { Course, Module, File as CanvasFile } from "../domain/Canvas";
import { Schema } from "effect";
import { TokenStore } from "./TokenStore";
import { HttpClient, HttpClientRequest } from "@effect/platform";

export class CanvasClient extends Context.Tag("CanvasClient")<
  CanvasClient,
  {
    // TODO why is getCourses a Stream ?
    readonly getCourses: Stream.Stream<Course, unknown>;

    readonly getModules: (courseId: number) => Stream.Stream<Module, unknown>;
    readonly getFile: (fileId: number) => Effect.Effect<CanvasFile, unknown>;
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


export const CanvasClientLive = Layer.effect(
  CanvasClient,
  Effect.gen(function* () {
    const configService = yield* ConfigService
    const tokenStore = yield* TokenStore
    const http = yield* HttpClient.HttpClient

    const getConfig = configService.load.pipe(
      Effect.flatMap(
        Option.match({
          onNone: () => Effect.dieMessage("Config not found"),
          onSome: Effect.succeed,
        })
      )
    )

    const getToken = tokenStore.getToken.pipe(
      Effect.flatMap(
        Option.match({
          onNone: () => Effect.dieMessage("Auth token missing"),
          onSome: Effect.succeed,
        })
      )
    )

    // request-time token resolution
    const authed = (req: HttpClientRequest.HttpClientRequest) =>
      Effect.gen(function* () {
        const token = yield* getToken
        const withAuth = HttpClientRequest.setHeader(
          "Authorization", `Bearer ${token}`
        )(req)
        return yield* http.execute(withAuth)
      })

    // TODO can we move this out the layer as an internal function ? seems difficult due to the deps
    const paginatedRequest = <A, I>(
      path: string,
      schema: Schema.Schema<A, I>
    ) =>
      Stream.paginateChunkEffect(path, current =>
        Effect.gen(function* () {
          const response = yield* authed(HttpClientRequest.get(current))
          const items = yield* response.json.pipe(
            Effect.flatMap(Schema.decodeUnknown(Schema.Array(schema)))
          )

          // https://developerdocs.instructure.com/services/canvas/basics/file.pagination
          return [Chunk.fromIterable(items), resolveNextUrl(response.headers["link"])]
        })
      )

    return CanvasClient.of({
      getCourses: paginatedRequest(
        "https://canvas.maastrichtuniversity.nl/api/v1/courses?enrollment_type=student&include[]=term",
        Course
      ),

      getModules: (courseId: number) =>
        paginatedRequest(
          `https://canvas.maastrichtuniversity.nl/api/v1/courses/${courseId}/modules?include[]=items&include[]=content_details`,
          Module
        ),

      getFile: (fileId: number) =>
        Effect.gen(function* () {
          const response = yield* authed(
            HttpClientRequest.get(
              `https://canvas.maastrichtuniversity.nl/api/v1/files/${fileId}`
            )
          )
          const json = yield* response.json
          return yield* Schema.decodeUnknown(CanvasFile)(json)
        }),
    })
  })
)
