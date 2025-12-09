import { Data, Schema } from "effect"

export class OurConfigError extends Data.TaggedError("ConfigError")<{
  cause: unknown;
}> { }

// no need for separate external/internal entity definitions when their shape is the same
// storage format should match the validated in-memory structure; due to our workflow model
export class Config extends Schema.Class<Config>("Config")({
  baseUrl: Schema.String,
  token: Schema.String
}) { }

export type ConfigType = typeof Config.Type;

export const make = Config.make

// TODO test if below works
//   baseUrl: Schema.String.pipe(
//   Schema.pattern(/^https?:\/\/.+/)
// )
// token: Schema.String.pipe(
//   Schema.pattern(/^1~[0-9a-f]{40}$/)
// )

export const DEFAULT_BASE_URL = "https://canvas.maastrichtuniversity.nl"
export const defaultConfig = new Config({
  baseUrl: DEFAULT_BASE_URL,
  token: ""
})

export const decodeConfig = Schema.decodeUnknown(Config)
export const encodeConfig = Schema.encodeSync(Config)

