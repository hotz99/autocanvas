import { Context, Data, Effect, Layer, Option } from "effect";
import { FileSystem, Path } from "@effect/platform";
import { Schema, Config as EffectConfig, Console } from "effect";

// TODO move this to /domain/Config.ts
// TODO schema.config instead ?
// TODO provide default url here instead of in login.ts
export class Config extends Schema.Class<Config>("Config")({
  // TODO test if below works
  //   baseUrl: Schema.String.pipe(
  //   Schema.pattern(/^https?:\/\/.+/)
  // )
  // token: Schema.String.pipe(
  //   Schema.pattern(/^1~[0-9a-f]{40}$/)
  // )
  baseUrl: Schema.String,
  token: Schema.OptionFromNullishOr(Schema.String, null),
}) { }

export const decodeConfig = Schema.decodeUnknown(Config);
const encodeConfig = Schema.encodeSync(Config);

export const defaultConfig: Config = {
  baseUrl: "https://canvas.maastrichtuniversity.nl",
  token: Option.none(),
};

export class OurConfigError extends Data.TaggedError("ConfigError")<{
  cause: unknown;
}> { }

export class ConfigService extends Context.Tag("ConfigService")<
  ConfigService,
  {
    readonly create: (config?: Config) => Effect.Effect<Config, OurConfigError>;
    readonly load: Effect.Effect<Option.Option<Config>, OurConfigError>;
    readonly save: (config: Config) => Effect.Effect<void, OurConfigError>;
    readonly getConfigPath: Effect.Effect<string, OurConfigError>;
  }
>() { }

export const ConfigServiceLive = Layer.effect(
  ConfigService,
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;

    const getConfigPath = Effect.gen(function* () {
      // unix usually has `HOME` defined
      const home = yield* EffectConfig.string("HOME").pipe(
        // windows usually has `USERPROFILE` defined
        EffectConfig.orElse(() => EffectConfig.string("USERPROFILE"))
      );

      return path.join(home, ".canvas-downloader-config.json");
    }).pipe(Effect.mapError((cause) => new OurConfigError({ cause })));

    const create = (config: Config = defaultConfig) => Effect.gen(function* () {
      const configPath = yield* getConfigPath;
      const exists = yield* fs
        .exists(configPath)
        .pipe(Effect.mapError(({ cause }) => new OurConfigError({ cause })));
      // TODO return load() instead of failing ?
      // currently: caller is responsible for handling errors
      if (exists)
        return yield* Effect.fail(
          new OurConfigError({ cause: "Config file already exists" })
        );


      const content = JSON.stringify(config, null, 2);
      yield* fs
        .writeFileString(configPath, content)
        .pipe(Effect.mapError(({ cause }) => new OurConfigError({ cause })));
      return yield* Effect.succeed(config);
    });

    const load = Effect.gen(function* () {
      const configPath = yield* getConfigPath;
      // TODO this check should be redundant since error propagates if readFileString fails ?
      const exists = yield* fs.exists(configPath);
      if (!exists) return Option.none();
      const content = yield* fs.readFileString(configPath);
      const cfg = yield* decodeConfig(JSON.parse(content));
      return Option.some(cfg);
    }).pipe(Effect.mapError((cause) => new OurConfigError({ cause })));

    const save = (config: Config) =>
      Effect.gen(function* () {
        const configPath = yield* getConfigPath;
        const encoded = yield* Effect.try({
          try: () => encodeConfig(config),
          catch: (cause) => new OurConfigError({ cause }),
        });
        const content = JSON.stringify(encoded, null, 2);
        yield* fs.writeFileString(configPath, content);
      }).pipe(Effect.mapError((cause) => new OurConfigError({ cause })));



    return {
      create,
      load,
      save,
      getConfigPath,
    };
  })
);
