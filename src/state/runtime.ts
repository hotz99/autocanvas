import { Atom } from "@effect-atom/atom-react"
import { NodeFileSystem, NodeHttpClient, NodePath } from "@effect/platform-node"
import { Effect, Layer } from "effect"
import { CanvasClientLive } from "../services/CanvasClient"
import { ConfigServiceLive } from "../services/ConfigService"
import { DownloadManagerLive } from "../services/DownloadManager"
import { TokenStore, TokenStoreLive } from "../services/TokenStore"

const platformLayer = Layer.mergeAll(
  NodeFileSystem.layer,
  NodePath.layer,
  NodeHttpClient.layer
)

const tokenLayer = TokenStoreLive
const configLayer = ConfigServiceLive.pipe(Layer.provideMerge(platformLayer))
const downloadLayer = DownloadManagerLive.pipe(Layer.provideMerge(platformLayer))
const canvasLayer = CanvasClientLive.pipe(
  Layer.provideMerge(platformLayer),
  Layer.provideMerge(configLayer),
  Layer.provideMerge(tokenLayer)
)

export const servicesLayer = Layer.mergeAll(
  tokenLayer,
  configLayer,
  downloadLayer,
  canvasLayer
)

/**
 * Shared runtime configured with all Canvas/Download services.
 * UI state modules should import this instead of creating their own runtime instances.
 */
export const runtime = Atom.runtime(servicesLayer)

export const registerGlobalRuntime = () => {
  Atom.runtime.addGlobalLayer(servicesLayer)
}

export const loadTokenFromEnv = Effect.gen(function* () {
  const tokenStore = yield* TokenStore

  const envToken = process.env.CANVAS_TOKEN
  if (envToken) {
    yield* tokenStore.setToken(envToken)
  }
})

export { tokenLayer }
