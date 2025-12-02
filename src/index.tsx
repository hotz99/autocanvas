import "dotenv/config"
import { render } from "ink"
import { App } from "./ui/App"
import { Effect } from "effect"
import { loadTokenFromEnv, registerGlobalRuntime, tokenLayer } from "./state/runtime"

const main = async () => {
  // try/catch because `render` is outside the Effect framework
  try {
    // sequential execution:
    // await reading token from .env
    // THEN render app
    await loadTokenFromEnv.pipe(
      Effect.provide(tokenLayer),
      Effect.runPromise
    )

    registerGlobalRuntime()

    render(<App />)
  } catch (error) {
    console.error("Failed to start Canvas Downloader:", error)
    process.exit(1)
  }
}

main()
