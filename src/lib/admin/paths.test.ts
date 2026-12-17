import { describe, expect, it } from "vitest";
import { isAdminPath } from "./paths";

describe("isAdminPath (M11)", () => {
  it("the admin pages, with or without a language", () => {
    for (const path of ["/admin", "/en/admin", "/fr/admin", "/nl/admin", "/en/admin/", "/en/admin/messages"]) {
      expect(isAdminPath(path)).toBe(true);
    }
  });

  it("not other pages", () => {
    for (const path of ["/", "/en", "/en/events", "/en/administration", "/de/admin", "/en/events/admin", "/api/admin"]) {
      expect(isAdminPath(path)).toBe(false);
    }
  });
});
