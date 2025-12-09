import { BunRuntime } from "@effect/platform-bun"
import { render } from "ink"
import { Console, Effect, Layer } from "effect"
import { App } from "./ui/App"
import { servicesLayer } from "./state/Runtime"

render(<App />)
