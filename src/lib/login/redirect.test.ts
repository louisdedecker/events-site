import { describe, expect, it } from "vitest";
import { safeRedirect } from "./redirect";

describe("safeRedirect", () => {
  it.each(["/en/events", "/en/events?venue=ab&page=3", "/fr/profile"])("keeps a path on our site: %s", (path) => {
    expect(safeRedirect(path, "/en/events")).toBe(path);
  });

  it.each([
    ["missing", null],
    ["empty", ""],
    ["another site", "https://evil.example"],
    ["protocol-relative", "//evil.example"],
    ["backslash", "/\\evil.example"],
    ["tab trick", "/\t/evil.example"],
    ["javascript:", "javascript:alert(1)"],
    ["relative path", "events"],
  ])("falls back when %s", (_, value) => {
    expect(safeRedirect(value, "/en/events")).toBe("/en/events");
  });
});
