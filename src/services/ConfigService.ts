import { Context, Data, Effect, Layer, Option } from "effect";
import { FileSystem, Path } from "@effect/platform";
import { Schema, Config as EffectConfig, Console } from "effect";
import { Config, decodeConfig, encodeConfig, OurConfigError } from "../domain/Config";

const CONFIG_FILE_NAME = ".canvas-downloader-config.json";

export class ConfigService extends Context.Tag("ConfigService")<
  ConfigService,
  {
    readonly create: (config: Config) => Effect.Effect<void, OurConfigError>;
    readonly load: Effect.Effect<Config, OurConfigError>;
    readonly persist: (config: Config) => Effect.Effect<void, OurConfigError>;
    readonly getConfigPath: Effect.Effect<string, OurConfigError>;
  }
>() { }

export const ConfigServiceLive = Layer.effect(
  ConfigService,
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;

    const getConfigPath = Effect.gen(function* () {
      // Unix usually has `HOME` defined
      const home = yield* EffectConfig.string("HOME").pipe(
        // Windows usually has `USERPROFILE` defined
        EffectConfig.orElse(() => EffectConfig.string("USERPROFILE"))
      );

      return path.join(home, CONFIG_FILE_NAME);
    }).pipe(Effect.mapError((cause) => new OurConfigError({ cause })));

    const create = (config: Config) => Effect.gen(function* () {
      const configPath = yield* getConfigPath;
      const encoded = encodeConfig(config);
      const content = JSON.stringify(encoded, null, 2);
      yield* fs
        .writeFileString(configPath, content)
        .pipe(Effect.mapError(({ cause }) => new OurConfigError({ cause })));
    });

    const load = Effect.gen(function* () {
      const configPath = yield* getConfigPath;
      const content = yield* fs.readFileString(configPath);
      const parsed = JSON.parse(content);
      return yield* decodeConfig(parsed);
    }).pipe(Effect.mapError((cause) => new OurConfigError({ cause })));

    const persist = (config: Config) =>
      Effect.gen(function* () {
        const configPath = yield* getConfigPath;
        const encoded = encodeConfig(config);
        const content = JSON.stringify(encoded, null, 2);
        yield* fs.writeFileString(configPath, content);
      }).pipe(Effect.mapError((cause) => new OurConfigError({ cause })));



    return {
      create,
      load,
      persist,
      getConfigPath,
    };
  })
);
