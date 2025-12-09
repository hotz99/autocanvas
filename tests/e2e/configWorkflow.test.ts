import { describe, expect, it } from "@effect/vitest"
import { Atom, Registry } from "@effect-atom/atom-react"
import { Effect, Layer, Option } from "effect"
import type { AtomRegistry } from "@effect-atom/atom/Registry"
import { Config, OurConfigError } from "../../src/domain/Config"
import { ConfigService } from "../../src/services/ConfigService"
import { TokenStore, TokenStoreLive } from "../../src/services/TokenStore"
import {
  baseUrlAtom,
  errorAtom,
  hydrateConfigEffect,
  loadingAtom,
  submitLoginEffect,
  tokenAtom
} from "../../src/state/Login"
import { stageAtom } from "../../src/state/App"
import { assertNone, assertSome } from "../helpers"

type ConfigServiceState = {
  loadCalls: number
  createCalls: number
  persistCalls: number
  lastConfig?: Config
}

const makeConfigLayer = (options: {
  readonly loadValue?: unknown
  readonly failLoad?: boolean
  readonly createError?: OurConfigError
  readonly persistError?: OurConfigError
}) => {
  const state: ConfigServiceState = {
    loadCalls: 0,
    createCalls: 0,
    persistCalls: 0
  }

  const load = Effect.gen(function* () {
    state.loadCalls += 1

    if (options.failLoad || options.loadValue === undefined) {
      return yield* Effect.fail(new OurConfigError({ cause: "missing" }))
    }

    return options.loadValue as Config
  })

  const create = (config: Config) =>
    Effect.gen(function* () {
      state.createCalls += 1
      state.lastConfig = config
      if (options.createError) {
        return yield* Effect.fail(options.createError)
      }
    })

  const persist = (config: Config) =>
    Effect.gen(function* () {
      state.persistCalls += 1
      state.lastConfig = config
      if (options.persistError) {
        return yield* Effect.fail(options.persistError)
      }
    })

  const layer = Layer.succeed(
    ConfigService,
    ConfigService.of({
      create,
      load,
      persist,
      getConfigPath: Effect.succeed("/tmp/.canvas-config-test.json")
    })
  )

  return { layer, state }
}

const baseTestLayer = (
  configLayer: Layer.Layer<ConfigService>
): Layer.Layer<ConfigService | TokenStore | AtomRegistry> =>
  Layer.mergeAll(Registry.layer, TokenStoreLive, configLayer)

const runHydration = hydrateConfigEffect
const runSubmit = () => submitLoginEffect()

const resetLoginState = Effect.gen(function* () {
  yield* Atom.set(baseUrlAtom, Option.none())
  yield* Atom.set(tokenAtom, Option.none())
  yield* Atom.set(stageAtom, "LOGIN")
  yield* Atom.set(loadingAtom, false)
  yield* Atom.set(errorAtom, Option.none())

  const tokenStore = yield* TokenStore
  yield* tokenStore.clearToken
})

describe("@tests/e2e config workflow", () => {
  it.effect("hydrates persisted config and seeds token store", () => {
    const { layer, state } = makeConfigLayer({
      loadValue: Config.make({ baseUrl: "https://example.com", token: "abc-123" })
    })

    return Effect.gen(function* () {
      yield* resetLoginState
      yield* runHydration

      const baseUrl = yield* Atom.get(baseUrlAtom)
      const token = yield* Atom.get(tokenAtom)
      const tokenStore = yield* TokenStore
      const storedToken = yield* tokenStore.getToken

      expect(state.loadCalls).toBe(1)
      expect(assertSome(baseUrl)).toBe("https://example.com")
      expect(assertSome(token)).toBe("abc-123")
      expect(assertSome(storedToken)).toBe("abc-123")
    }).pipe(Effect.provide(baseTestLayer(layer)))
  })

  it.effect("leaves atoms empty when config is missing", () => {
    const { layer, state } = makeConfigLayer({ failLoad: true })

    return Effect.gen(function* () {
      yield* resetLoginState
      yield* runHydration

      const baseUrl = yield* Atom.get(baseUrlAtom)
      const token = yield* Atom.get(tokenAtom)
      const tokenStore = yield* TokenStore
      const storedToken = yield* tokenStore.getToken

      expect(state.loadCalls).toBe(1)
      assertNone(baseUrl)
      assertNone(token)
      assertNone(storedToken)
    }).pipe(Effect.provide(baseTestLayer(layer)))
  })

  it.effect("treats malformed config as provisioning state", () => {
    const { layer, state } = makeConfigLayer({
      loadValue: { baseUrl: "https://broken", token: null } as any
    })

    return Effect.gen(function* () {
      yield* resetLoginState
      yield* runHydration

      const baseUrl = yield* Atom.get(baseUrlAtom)
      const token = yield* Atom.get(tokenAtom)
      const tokenStore = yield* TokenStore
      const storedToken = yield* tokenStore.getToken

      expect(state.loadCalls).toBe(1)
      assertNone(baseUrl)
      assertNone(token)
      assertNone(storedToken)
    }).pipe(Effect.provide(baseTestLayer(layer)))
  })

  it.effect("creates config and transitions to course list on first run", () => {
    const { layer, state } = makeConfigLayer({ failLoad: true })

    return Effect.gen(function* () {
      yield* resetLoginState
      yield* Atom.set(baseUrlAtom, Option.some("https://first.example.com"))
      yield* Atom.set(tokenAtom, Option.some("token-001"))

      yield* runSubmit()

      const stage = yield* Atom.get(stageAtom)
      const loading = yield* Atom.get(loadingAtom)
      const error = yield* Atom.get(errorAtom)
      const tokenStore = yield* TokenStore
      const storedToken = yield* tokenStore.getToken

      expect(state.createCalls).toBe(1)
      expect(state.persistCalls).toBeGreaterThanOrEqual(1)
      expect(state.lastConfig?.baseUrl).toBe("https://first.example.com")
      expect(stage).toBe("COURSE_LIST")
      expect(loading).toBe(false)
      assertNone(error)
      expect(assertSome(storedToken)).toBe("token-001")
    }).pipe(Effect.provide(baseTestLayer(layer)))
  })

  it.effect("persists config updates on subsequent runs", () => {
    const { layer, state } = makeConfigLayer({
      loadValue: Config.make({ baseUrl: "https://existing.example.com", token: "old-token" })
    })

    return Effect.gen(function* () {
      yield* resetLoginState
      yield* Atom.set(baseUrlAtom, Option.some("https://existing.example.com"))
      yield* Atom.set(tokenAtom, Option.some("new-token"))

      yield* runSubmit()

      const stage = yield* Atom.get(stageAtom)
      const loading = yield* Atom.get(loadingAtom)
      const tokenStore = yield* TokenStore
      const storedToken = yield* tokenStore.getToken

      expect(state.createCalls).toBe(0)
      expect(state.persistCalls).toBeGreaterThanOrEqual(1)
      expect(state.lastConfig?.token).toBe("new-token")
      expect(stage).toBe("COURSE_LIST")
      expect(loading).toBe(false)
      expect(assertSome(storedToken)).toBe("new-token")
    }).pipe(Effect.provide(baseTestLayer(layer)))
  })

  it.effect("surfaces submission errors without persisting", () => {
    const { layer, state } = makeConfigLayer({
      failLoad: true,
      createError: new OurConfigError({ cause: "boom" })
    })

    return Effect.gen(function* () {
      yield* resetLoginState
      yield* Atom.set(baseUrlAtom, Option.some("https://error.example.com"))
      yield* Atom.set(tokenAtom, Option.some("error-token"))

      yield* runSubmit()

      const stage = yield* Atom.get(stageAtom)
      const loading = yield* Atom.get(loadingAtom)
      const error = yield* Atom.get(errorAtom)
      const tokenStore = yield* TokenStore
      const storedToken = yield* tokenStore.getToken

      expect(state.createCalls).toBe(1)
      expect(state.persistCalls).toBe(0)
      expect(stage).toBe("LOGIN")
      expect(loading).toBe(false)
      expect(Option.isSome(error)).toBe(true)
      assertNone(storedToken)
    }).pipe(Effect.provide(baseTestLayer(layer)))
  })
})
