import { expect, it, layer } from "@effect/vitest";
import { Effect, Fiber } from "effect";
import { assertNone, assertSome } from "./helpers";
import { TokenStore, TokenStoreLive } from "../src/services/TokenStore";

layer(TokenStoreLive)("TokenStore", (it) => {
  it.effect("starts empty", () =>
    Effect.gen(function* () {
      const store = yield* TokenStore;
      const token = yield* store.getToken;

      assertNone(token);
    })
  );

  it.effect("setToken stores provided value", () =>
    Effect.gen(function* () {
      const store = yield* TokenStore;
      yield* store.setToken("abc");

      const token = yield* store.getToken;
      const value = assertSome(token);

      expect(value).toBe("abc");
    })
  );

  it.effect("token updates are visible across fibers", () =>
    Effect.gen(function* () {
      const store = yield* TokenStore;

      const setter = yield* Effect.fork(store.setToken("fiber-token"));
      yield* Fiber.join(setter);

      const getter = yield* Effect.fork(store.getToken);
      const token = yield* Fiber.join(getter);
      const value = assertSome(token);

      expect(value).toBe("fiber-token");
    })
  );
});
