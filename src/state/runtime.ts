import { Atom } from "@effect-atom/atom-react"
import { BunContext, BunFileSystem, BunPath } from "@effect/platform-bun"
import { Config, Console, Effect, Layer, Logger, LogLevel, Option } from "effect"
import { CanvasClient, CanvasClientLive } from "../services/CanvasClient"
import { ConfigService, ConfigServiceLive, OurConfigError } from "../services/ConfigService"
import { DownloadManagerLive } from "../services/DownloadManager"
import { TokenStore, TokenStoreLive } from "../services/TokenStore"
import { FetchHttpClient } from "@effect/platform"


const baseLayer = Layer.mergeAll(
  TokenStoreLive,
  Layer.provide(ConfigServiceLive, Layer.merge(BunFileSystem.layer, BunPath.layer)),
  Layer.provide(CanvasClientLive, Layer.mergeAll(TokenStoreLive, ConfigServiceLive, FetchHttpClient.layer))
)

const downloadManagerLayerWithDeps = Layer.provide(
  DownloadManagerLive,
  Layer.mergeAll(baseLayer, BunFileSystem.layer, BunPath.layer)
)

export const servicesLayer = Layer.provide(
  Layer.mergeAll(baseLayer, downloadManagerLayerWithDeps),
  Layer.mergeAll(BunContext.layer, FetchHttpClient.layer)
)

/**
 * Shared runtime configured with all Canvas/Download services.
 * UI state modules should import this instead of creating their own runtime instances.
 *
 * NOTE: instantiating a runtime with a layer graph triggers layer construction. 
 * Layer construction is eager: every layer in the dependency graph is built at instantiation time,
 * not deferred to the moment an effect is run.
 */

// TODO propagate Layer execution errors to log here
export const runtimeAtom = Atom.runtime(servicesLayer.pipe(Layer.tapError((err) =>
  Console.log(`layer acquisition failed with:\n${err}`)
)))


export const logAtom = runtimeAtom.fn(
  Effect.fnUntraced(function* (arg: number) {
    yield* Console.log("sjsjsjhgot arg", arg)
  }),
)

