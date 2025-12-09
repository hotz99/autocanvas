import { Atom } from "@effect-atom/atom-react"
import { Console, Effect, Option } from "effect"
import { ConfigService } from "../services/ConfigService"
import { TokenStore } from "../services/TokenStore"
import { runtimeAtom } from "./Runtime"
import { stageAtom } from "./App"
import { Config, ConfigType, decodeConfig } from "../domain/Config"


// both below should be populated by `hydrateLoginConfigAtom`
export const baseUrlAtom = Atom.make(Option.none<string>())
export const tokenAtom = Atom.make(Option.none<string>())
export const focusIndexAtom = Atom.make(0)
export const loadingAtom = Atom.make(false)
export const errorAtom = Atom.make(Option.none<string>())

export type LoginRow =
  | { readonly kind: "field"; readonly field: "baseUrl" | "token" }
  | { readonly kind: "submit"; readonly label: string }

export const loginRowsAtom = Atom.make((get): ReadonlyArray<LoginRow> => [
  { kind: "field", field: "baseUrl" },
  { kind: "field", field: "token" },
  { kind: "submit", label: get(loadingAtom) ? "Saving..." : "[ Submit ]" }
])

export const clampLoginFocusAtom = Atom.make((get) => {
  const rows = get(loginRowsAtom)
  const focusedIndex = get(focusIndexAtom)
  const maxIndex = rows.length - 1

  if (maxIndex < 0) {
    return
  }

  if (focusedIndex < 0) {
    get.set(focusIndexAtom, 0)
    return
  }

  if (focusedIndex > maxIndex) {
    get.set(focusIndexAtom, maxIndex)
  }
})

const formatError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)
const encodeTokenInput = (token: Option.Option<string>): string | null =>
  Option.match(token, {
    onNone: () => null,
    onSome: (value) => value
  })



// inserts config data into config atoms to ensure UI is up to date
export const hydrateConfigEffect = Effect.gen(function* () {
  const configService = yield* ConfigService
  const tokenStore = yield* TokenStore

  const loadResult = yield* Effect.either(configService.load)

  if (loadResult._tag === "Right") {
    const encoded = loadResult.right
    // Decode to validate structure
    const decodeResult = yield* Effect.either(decodeConfig(encoded))

    if (decodeResult._tag === "Right") {
      const config = decodeResult.right
      yield* Atom.set(baseUrlAtom, Option.some(config.baseUrl))
      yield* Atom.set(tokenAtom, Option.some(config.token))
      yield* tokenStore.setToken(Option.some(config.token))
    }
    // On decode failure (corrupted file), atoms remain empty
  }
  // On load failure (file missing), atoms remain empty - first run
})

export const hydrateConfigAtom = runtimeAtom.atom(() => hydrateConfigEffect)

const persistCredentialsEffect = (config: ConfigType) =>
  Effect.gen(function* () {
    const configService = yield* ConfigService
    const tokenStore = yield* TokenStore

    yield* configService.persist(config).pipe(Effect.catchAll(Console.log))
    yield* tokenStore.setToken(Option.some(config.token))
  })


// `runtimeAtom.fn()` returns a callable atom-backed function; it doesn’t execute by itself
// hence we trigger its execution by calling `useAtomValue(hydrateLoginConfigAtom)`
// in /ui/Login.tsx (we ignore the `void` result)
export const submitLoginEffect = Effect.fnUntraced(function* () {
  yield* Atom.set(loadingAtom, true)
  yield* Atom.set(errorAtom, Option.none())

  const configService = yield* ConfigService
  const baseUrl = yield* Atom.get(baseUrlAtom)
  const tokenOption = yield* Atom.get(tokenAtom)

  // build config from user input
  const config = Config.make({
    baseUrl: Option.getOrElse(baseUrl, () => "https://canvas.maastrichtuniversity.nl"),
    token: Option.getOrElse(tokenOption, () => "")
  })


  // validate via decoder
  yield* decodeConfig(config).pipe(
    Effect.flatMap(() =>
      Effect.gen(function* () {
        // check if file exists to determine first-run vs subsequent
        const loadResult = yield* Effect.either(configService.load)

        if (loadResult._tag === "Left") {
          yield* configService.create(config)
        } else {
          yield* configService.persist(config)
        }

        yield* persistCredentialsEffect(config)
        yield* Atom.set(stageAtom, "COURSE_LIST")
      })
    ),
    Effect.catchAll((error) =>
      Atom.set(errorAtom, Option.some(formatError(error)))
    ),
    Effect.ensuring(Atom.set(loadingAtom, false))
  )
})

export const submitLoginAtomFn = runtimeAtom.fn(submitLoginEffect)
