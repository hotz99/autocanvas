import { BunRuntime } from "@effect/platform-bun"
import "dotenv/config"
import { render } from "ink"
import { App } from "./ui/App"
import { Effect } from "effect"

BunRuntime.runMain(Effect.gen(function* () {
  //  yield* loadTokenFromEnv.pipe(
  //   Effect.provide(TokenStoreLive),
  //
  //   Effect.tapError(err => Effect.sync(() => console.error(err))),
  //   Effect.ignore
  // )

  render(<App />)
}))
