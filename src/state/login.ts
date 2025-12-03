import { Atom } from "@effect-atom/atom-react"
import { Console, Effect, Option, Schema } from "effect"
import { ConfigService } from "../services/ConfigService"
import { TokenStore } from "../services/TokenStore"
import { runtime } from "./runtime"

export const DEFAULT_BASE_CANVAS_URL = "https://canvas.maastrichtuniversity.nl/"

const sanitizeEnvValue = (value: string | undefined | null): string =>
  value?.trim() ?? ""

const initialBaseUrl = sanitizeEnvValue(process.env.CANVAS_BASE_URL) || DEFAULT_BASE_CANVAS_URL
const initialToken = sanitizeEnvValue(process.env.CANVAS_TOKEN)

export const baseUrlAtom = Atom.make(initialBaseUrl)
export const tokenAtom = Atom.make(initialToken)
export const focusIndexAtom = Atom.make(0)
export const loadingAtom = Atom.make(false)
export const errorAtom = Atom.make<string | null>(null)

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

const loginSchema = Schema.Struct({
  baseUrl: Schema.String.pipe(Schema.pattern(/^https?:\/\/.+/)),
  token: Schema.String.pipe(Schema.minLength(1))
})

const decodeLogin = Schema.decodeSync(loginSchema)

const persistCredentialsEffect = (args: SaveCredentialsArgs) =>
  Effect.gen(function* () {
    const configService = yield* ConfigService
    const tokenStore = yield* TokenStore

    yield* configService.save({ baseUrl: args.baseUrl })
    yield* tokenStore.setToken(args.token)
  })

const loadConfigEffect = Effect.gen(function* () {
  const configService = yield* ConfigService
  const maybeConfig = yield* configService.load

  if (Option.isSome(maybeConfig)) {
    yield* Atom.set(baseUrlAtom, maybeConfig.value.baseUrl)
  }

  return maybeConfig
})

export const loadConfigAtom = runtime.fn<void>()(() => loadConfigEffect)
export const hydrateLoginConfigAtom = runtime.atom(() =>
  loadConfigEffect.pipe(
    Effect.catchAll(() => Effect.void)
  )
)

export interface SaveCredentialsArgs {
  readonly baseUrl: string
  readonly token: string
}

export const saveCredentialsAtom = runtime.fn<SaveCredentialsArgs>()((args) =>
  persistCredentialsEffect(args)
)

export const submitLoginAtom = runtime.fn<void>()(() =>
  Effect.gen(function* () {
    yield* Atom.set(loadingAtom, true)
    yield* Atom.set(errorAtom, null)

    const currentBaseUrl = yield* Atom.get(baseUrlAtom)
    const currentToken = yield* Atom.get(tokenAtom)

    const validationResult = yield* Effect.either(
      Effect.try({
        try: () => decodeLogin({ baseUrl: currentBaseUrl, token: currentToken }),
        catch: (error) =>
          error instanceof Error ? error : new Error(String(error))
      })
    )

    if (validationResult._tag === "Left") {
      yield* Atom.set(errorAtom, validationResult.left.message)
      yield* Atom.set(loadingAtom, false)
      return false
    }

    const persistResult = yield* Effect.either(
      persistCredentialsEffect({
        baseUrl: validationResult.right.baseUrl,
        token: validationResult.right.token
      })
    )

    yield* Atom.set(loadingAtom, false)

    if (persistResult._tag === "Left") {
      const message =
        persistResult.left instanceof Error
          ? persistResult.left.message
          : String(persistResult.left)
      yield* Atom.set(errorAtom, message)
      return false
    }

    return true
  })
)
