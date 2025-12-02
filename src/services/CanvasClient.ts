import { Context, Effect, Layer, Stream, Option, Chunk } from "effect";
import { HttpClient, HttpClientRequest } from "@effect/platform";
import { ConfigService } from "./ConfigService";
import { Course, Module, File as CanvasFile } from "../domain/Canvas";
import { Schema } from "effect";
import { TokenStore } from "./TokenStore";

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

export const applyBaseUrlIfRelative = (
  request: HttpClientRequest.HttpClientRequest,
  baseUrl: string
) =>
  ABSOLUTE_URL_REGEX.test(request.url)
    ? request
    : request.pipe(HttpClientRequest.prependUrl(baseUrl));

export const CanvasClientLive = Layer.effect(
  CanvasClient,
  Effect.gen(function* () {
    const client = yield* HttpClient.HttpClient;
    const configService = yield* ConfigService;
    const tokenStore = yield* TokenStore;

    const getConfig = configService.load.pipe(
      Effect.flatMap(
        Option.match({
          onNone: () => Effect.dieMessage("Config not found"),
          onSome: Effect.succeed,
        })
      )
    );

    const getToken = tokenStore.getToken.pipe(
      Effect.flatMap(
        Option.match({
          onNone: () => Effect.dieMessage("Auth token missing"),
          onSome: Effect.succeed,
        })
      )
    );

    const authenticatedClient = client.pipe(
      HttpClient.mapRequestEffect((req) =>
        Effect.gen(function* () {
          const config = yield* getConfig;
          const token = yield* getToken;
          return applyBaseUrlIfRelative(req, config.baseUrl).pipe(
            HttpClientRequest.setHeader("Authorization", `Bearer ${token}`)
          );
        })
      )
    );

    // Helper for pagination
    // TODO use Effect.defer ?
    const paginatedRequest = <A, I>(
      path: string,
      schema: Schema.Schema<A, I>
    ): Stream.Stream<A, unknown> => {
      return Stream.paginateChunkEffect(path, (currentPath) =>
        Effect.gen(function* () {
          const response = yield* authenticatedClient.get(currentPath);
          const items = yield* response.json;
          const candidates = Array.isArray(items) ? items : [];
          const decodedItems = yield* Effect.forEach(candidates, (item) =>
            Schema.decodeUnknown(schema)(item)
          );

          const linkHeader = response.headers["link"] as string | undefined;
          const nextUrl = parseNextUrl(linkHeader);

          return [Chunk.fromIterable(decodedItems), nextUrl] as const;
        })
      );
    };

    const parseNextUrl = (
      linkHeader: string | undefined | null
    ): Option.Option<string> => {
      if (!linkHeader) return Option.none();
      const links = linkHeader.split(",");
      const nextLink = links.find((link) => link.includes('rel="next"'));
      if (!nextLink) return Option.none();
      const match = nextLink.match(/<([^>]+)>/);
      return match ? Option.some(match[1]) : Option.none();
    };


    return CanvasClient.of({
      getCourses: paginatedRequest(
        "/api/v1/courses?enrollment_type=student&include[]=term",
        Course
      ),
      getModules: (courseId: number) =>
        paginatedRequest(
          `/api/v1/courses/${courseId}/modules?include[]=items&include[]=content_details`,
          Module
        ),
      getFile: (fileId: number) =>
        Effect.gen(function* () {
          const response = yield* authenticatedClient.get(`/api/v1/files/${fileId}`);
          const json = yield* response.json;
          return yield* Schema.decodeUnknown(CanvasFile)(json);
        }),
    });
  })
);
