import { Atom } from "@effect-atom/atom-react"
import { BunContext, BunFileSystem, BunPath } from "@effect/platform-bun"
import { Config, Console, Effect, Layer, Option } from "effect"
import { CanvasClient, CanvasClientLive } from "../services/CanvasClient"
import { ConfigServiceLive } from "../services/ConfigService"
import { DownloadManagerLive } from "../services/DownloadManager"
import { TokenStore, TokenStoreLive } from "../services/TokenStore"
import { FetchHttpClient, HttpClient } from "@effect/platform"


// export const servicesLayer = Layer.mergeAll(
//   Layer.provide(ConfigServiceLive, Layer.merge(BunFileSystem.layer,
//     BunPath.layer)),
//   DownloadManagerLive,
//   Layer.provide(CanvasClientLive, Layer.mergeAll(TokenStoreLive, ConfigServiceLive, FetchHttpClient.layer)),
// ).pipe(
//   Layer.tap(() =>
//     Config.nonEmptyString("CANVAS_TOKEN").pipe(
//       Effect.option,
//       Effect.flatMap(Option.match({
//         onNone: () => Effect.void,
//         onSome: (token) =>
//           Effect.gen(function* () {
//             const store = yield* TokenStore
//             yield* store.setToken(token)
//           })
//       })),
//     ).pipe(Layer.provide(TokenStoreLive))
//   ),
//   Layer.provide(BunContext.layer),
//   Layer.provide(FetchHttpClient.layer)
// )
//
// export const runtime = Atom.runtime(servicesLayer)

const servicesLayer = Layer.mergeAll(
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
 */
export const runtime = Atom.runtime(servicesLayer)
