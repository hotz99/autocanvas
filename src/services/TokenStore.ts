import { Context, Effect, Layer, Option, Ref } from "effect";

export class TokenStore extends Context.Tag("TokenStore")<
  TokenStore,
  {
    readonly getToken: Effect.Effect<Option.Option<string>>
    // TODO should called fn wrap with `Option` instead of the caller ?
    readonly setToken: (token: Option.Option<string>) => Effect.Effect<void>
    readonly clearToken: Effect.Effect<void>
  }
>() { }

//  below service has no dependencies
//  but resolving a `Ref` is a side-effect
//  hence we cannot use `Layer.succeed`
export const TokenStoreLive = Layer.effect(TokenStore, Effect.gen(function* () {
  // token is constant after reading from config on startup
  // but mutability is required when user inputs new token into UI
  // hence using `Ref`

  const ref = yield* Ref.make(Option.none<string>())

  return TokenStore.of({
    getToken: Ref.get(ref),
    setToken: (token: Option.Option<string>) =>
      Ref.set(ref, token),
    clearToken: Ref.set(ref, Option.none()),
  })
}))

