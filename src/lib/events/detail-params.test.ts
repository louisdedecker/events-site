import { describe, expect, it } from "vitest";
import { decodeId, detailParams } from "./detail-params";

describe("decodeId", () => {
  it("decodes, is harmless on a decoded id, keeps a malformed one", () => {
    expect(decodeId("ab%3A123")).toBe("ab:123");
    expect(decodeId("ab:123")).toBe("ab:123");
    expect(decodeId("ab%zz")).toBe("ab%zz");
  });

  it("drops the \"(.)\" prefixes a Next.js dev bug leaves on the id (task 00017)", () => {
    expect(decodeId("(.)ab%3A123")).toBe("ab:123");
    expect(decodeId("(.)(.)ab:123")).toBe("ab:123");
    expect(decodeId("%28.%29ab%3A123")).toBe("ab:123");
  });
});

describe("detailParams", () => {
  it("reads the id and takes the language from the URL's locale", async () => {
    const r = await detailParams(Promise.resolve({ locale: "nl", id: "ab%3A1" }));
    expect(r).toEqual({ id: "ab:1", language: "nl" });
  });
});
