import { BunRuntime } from "@effect/platform-bun"
import { render } from "ink"
import { AtomTest } from "./ui/AtomTest"
import { Console, Effect, Layer } from "effect"
import { App } from "./ui/App"
import { servicesLayer } from "./state/runtime"

render(<App />)
