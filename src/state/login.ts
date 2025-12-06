import { Atom } from "@effect-atom/atom-react"
import { Effect, Option } from "effect"
import { Config, ConfigService, decodeConfig } from "../services/ConfigService"
import { TokenStore } from "../services/TokenStore"
import { runtime } from "./runtime"

export const DEFAULT_BASE_CANVAS_URL = "https://canvas.maastrichtuniversity.nl/"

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

const persistCredentialsEffect = (config: Config) =>
  Effect.gen(function* () {
    const configService = yield* ConfigService
    const tokenStore = yield* TokenStore

    yield* configService.save(config)
    yield* tokenStore.setToken(config.token)
  })

const loadConfigEffect = Effect.gen(function* () {
  const configService = yield* ConfigService
  const tokenStore = yield* TokenStore

  return yield* Option.match(yield* configService.load, {
    onNone: () => Effect.succeed(Option.none()),
    onSome: ({ baseUrl, token }) =>
      Effect.gen(function* () {
        yield* Atom.set(baseUrlAtom, baseUrl)
        yield* Atom.set(tokenAtom, token)
        yield* tokenStore.setToken(token)
        return Option.some({ baseUrl, token })
      })
  })
})

// const loadConfigEffect = Effect.gen(function* () {
//   const configService = yield* ConfigService
//
// return Option.match (yield* configService.load, {
//     onNone: Effect.succeed(),
//     onSome: ({ baseUrl, token }) => {
//     yield* Atom.set(baseUrlAtom, baseUrl)
//
//       yield* Atom.set(tokenAtom, token)
//       yield* tokenStore.setToken(token)
//     }
//   })
// })

export const loadConfigAtom = runtime.fn<void>()(() => loadConfigEffect)
export const hydrateLoginConfigAtom = runtime.atom(() =>
  loadConfigEffect.pipe(
    Effect.catchAll(() => Effect.void)
  )
)

// export type SaveCredentialsArgs = Config
//
// export const saveCredentialsAtom = runtime.fn<SaveCredentialsArgs>()((args) =>
//   persistCredentialsEffect(args)
// )

export const submitLoginAtom = runtime.fn<void>()(() =>
  Effect.gen(function* () {
    yield* Atom.set(loadingAtom, true)
    yield* Atom.set(errorAtom, Option.none())

    const baseUrl = yield* Atom.get(baseUrlAtom)
    const tokenOption = yield* Atom.get(tokenAtom)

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
