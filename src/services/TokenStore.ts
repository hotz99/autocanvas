import { Context, Effect, Layer, Option, Ref } from "effect";

export class TokenStore extends Context.Tag("TokenStore")<
  TokenStore,
  {
    readonly getToken: Effect.Effect<Option.Option<string>>
    readonly setToken: (token: string | Option.Option<string>) => Effect.Effect<void>
    readonly clearToken: Effect.Effect<void>
  }
>() { }

export const TokenStoreLive = Layer.effect(
  TokenStore,
  Effect.gen(function* () {
    // token is constant after reading from .env on startup
    // but mutability is required when user inputs new token into UI
    // hence using `Ref`
    const ref = yield* Ref.make(Option.none<string>());

    return TokenStore.of({
      getToken: Ref.get(ref),
      setToken: (token: string | Option.Option<string>) =>
        Ref.set(ref, typeof token === "string" ? Option.some(token) : token),
      clearToken: Ref.set(ref, Option.none()),
    })
  }))
