import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: false,
    globalSetup: ["./tests/setup/global.ts"]
  }
});
