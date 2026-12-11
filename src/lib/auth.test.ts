import { describe, expect, it } from "vitest";
import { hasValidToken } from "./auth";

const withAuth = (value?: string) =>
  new Request("http://localhost/api/events/fetch", {
    method: "POST",
    headers: value === undefined ? {} : { authorization: value },
  });

describe("hasValidToken", () => {
  it("accepts the right Bearer token (case-insensitive scheme)", () => {
    expect(hasValidToken(withAuth("Bearer secret-token"), "secret-token")).toBe(true);
    expect(hasValidToken(withAuth("bearer secret-token"), "secret-token")).toBe(true);
  });

  it("rejects a missing header, a wrong token, a token without 'Bearer', a token of another length", () => {
    const check = (value?: string) => hasValidToken(withAuth(value), "secret-token");
    expect(check()).toBe(false);
    expect(check("Bearer secret-tokeX")).toBe(false);
    expect(check("secret-token")).toBe(false);
    expect(check("Bearer secret")).toBe(false);
    expect(check("Bearer ")).toBe(false);
  });

  it("rejects everything when the expected token is empty", () => {
    expect(hasValidToken(withAuth("Bearer "), "")).toBe(false);
    expect(hasValidToken(withAuth("Bearer x"), "")).toBe(false);
  });
});
