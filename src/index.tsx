import { BunRuntime } from "@effect/platform-bun"
import "dotenv/config"
import { render } from "ink"
import { App } from "./ui/App"
import { Console, Effect } from "effect"
import * as Runtime from "./state/runtime"

BunRuntime.runMain(Effect.gen(function* () {
  yield* Runtime.loadTokenFromConfig.pipe(
    // access tokenstore instance associated with atom runtime here ?
    // does this resolve the memoized services instance or instantiates again ?
    Effect.provide(Runtime.servicesLayer),
    Effect.tapError(Console.log),
  )

  render(<App />)
}))
