import { describe, expect, it } from "@effect/vitest";
import { HttpClientRequest } from "@effect/platform";
import { applyBaseUrlIfRelative } from "../src/services/CanvasClient";

describe("CanvasClient request helpers", () => {
  it("prepends base url for relative paths", () => {
    const req = HttpClientRequest.get("/api");
    const result = applyBaseUrlIfRelative(req, "https://example.com/");
    expect(result.url).toBe("https://example.com/api");
  });

  it("leaves absolute urls untouched", () => {
    const req = HttpClientRequest.get("https://canvas.example.com/api");
    const result = applyBaseUrlIfRelative(req, "https://example.com/");
    expect(result.url).toBe("https://canvas.example.com/api");
  });
});
