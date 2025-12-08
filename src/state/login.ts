import { Atom } from "@effect-atom/atom-react"
import { Console, Effect, Option } from "effect"
import { Config, ConfigService, decodeConfig } from "../services/ConfigService"
import { TokenStore } from "../services/TokenStore"
import { runtimeAtom } from "./runtime"

// TODO read from ConfigService atom
export const DEFAULT_BASE_CANVAS_URL = "https://canvas.maastrichtuniversity.nl"

export const baseUrlAtom = Atom.make(DEFAULT_BASE_CANVAS_URL)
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
// TODO is there a more idiomatic approach to a single-executing access of services from atom-runtime & consequent mutation of some atom-stores ?
export const hydrateConfigAtom = runtimeAtom.atom(() =>
  Effect.gen(function* () {
    const configService = yield* ConfigService
    const tokenStore = yield* TokenStore

    yield* Console.log("hydrateConfigAtom running")

    return yield* Option.match(yield* configService.load, {
      onNone: () => configService.create().pipe(Console.log),
      onSome: ({ baseUrl, token }) =>
        Effect.gen(function* () {
          yield* Atom.set(baseUrlAtom, baseUrl)
          yield* Atom.set(tokenAtom, token)
          yield* tokenStore.setToken(token)
        })
    })
  })
)


const persistCredentialsEffect = (config: Config) =>
  Effect.gen(function* () {
    const configService = yield* ConfigService
    const tokenStore = yield* TokenStore

    yield* configService.save(config).pipe(Effect.catchAll(Console.log))
    yield* tokenStore.setToken(config.token)
  })




// runtime.fn returns a callable atom-backed function; it doesn’t execute by itself
// hence we trigger its execution by calling `useAtomValue(hydrateLoginConfigAtom)`
// in /ui/Login.tsx (we ignore the `void` result)
export const submitLoginAtom = runtimeAtom.fn(
  Effect.fnUntraced(function* () {
    yield* Atom.set(loadingAtom, true)
    yield* Atom.set(errorAtom, Option.none())

    const baseUrl = yield* Atom.get(baseUrlAtom)
    const tokenOption = yield* Atom.get(tokenAtom)

    yield* Console.error('SUBMIT_LOGIN_ATOM CALLED')

    return yield* decodeConfig({
      baseUrl,
      token: encodeTokenInput(tokenOption)
    }).pipe(
      Effect.flatMap(persistCredentialsEffect),
      Effect.as(true),
      Effect.catchAll((error) =>
        Effect.gen(function* () {
          yield* Atom.set(errorAtom, Option.some(formatError(error)))
          return false
        })
      ),
      Effect.ensuring(Atom.set(loadingAtom, false))
    )
  })
)
