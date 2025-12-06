import { Atom } from "@effect-atom/atom-react"
import { BunContext, BunFileSystem, BunPath } from "@effect/platform-bun"
import { Config, Effect, Layer, Option } from "effect"
import { CanvasClient, CanvasClientLive } from "../services/CanvasClient"
import { ConfigService, ConfigServiceLive } from "../services/ConfigService"
import { DownloadManagerLive } from "../services/DownloadManager"
import { TokenStore, TokenStoreLive } from "../services/TokenStore"
import { FetchHttpClient } from "@effect/platform"


export const servicesLayer = Layer.mergeAll(
  TokenStoreLive,
  Layer.provide(ConfigServiceLive, Layer.merge(BunFileSystem.layer, BunPath.layer)),
  DownloadManagerLive,
  Layer.provide(CanvasClientLive, Layer.mergeAll(TokenStoreLive, ConfigServiceLive, FetchHttpClient.layer)),
).pipe(
  Layer.provide(BunContext.layer),
  Layer.provide(FetchHttpClient.layer)
)


/**
 * Shared runtime configured with all Canvas/Download services.
 * UI state modules should import this instead of creating their own runtime instances.
 *
 * NOTE: instantiating a runtime with a layer graph triggers layer construction. 
 * Layer construction is eager: every layer in the dependency graph is built at instantiation time,
 * not deferred to the moment an effect is run.
 */
export const runtime = Atom.runtime(servicesLayer)

export const loadTokenFromConfig = Effect.gen(function* () {
  const configService = yield* ConfigService
  const tokenStore = yield* TokenStore

  return yield* Option.match(yield* configService.load, {
    onNone: () => configService.create,
    onSome: ({ token }) => tokenStore.setToken(token)
  })
})
