import { Context, Effect, Layer, Option } from "effect"
import { FileSystem, Path } from "@effect/platform"
import { Schema } from "effect"
import * as os from "node:os"

export class Config extends Schema.Class<Config>("Config")({
  baseUrl: Schema.String
}) { }

export class ConfigService extends Context.Tag("ConfigService")<
  ConfigService,
  {
    readonly load: Effect.Effect<Option.Option<Config>, unknown>
    readonly save: (config: Config) => Effect.Effect<void, unknown>
    readonly getConfigPath: Effect.Effect<string>
  }
>() { }

export const ConfigServiceLive = Layer.effect(
  ConfigService,
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path

    const getConfigPath = Effect.sync(() => {
      const home = os.homedir()
      return path.join(home, ".canvas-downloader-config.json")
    })

    const load = Effect.gen(function* () {
      const configPath = yield* getConfigPath
      const exists = yield* fs.exists(configPath)
      if (!exists) {
        return Option.none()
      }
      const content = yield* fs.readFileString(configPath)
      const config = yield* Schema.decodeUnknown(Config)(JSON.parse(content))
      return Option.some(config)
    }).pipe(
      Effect.catchAll(() => Effect.succeed(Option.none()))
    )

    const save = (config: Config) =>
      Effect.gen(function* () {
        const configPath = yield* getConfigPath
        const content = JSON.stringify(config, null, 2)
        yield* fs.writeFileString(configPath, content)
      })

    return {
      load,
      save,
      getConfigPath
    }
  })
)
