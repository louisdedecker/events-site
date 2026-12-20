import { describe, expect, it } from "vitest";
import { appName, authorizeAgainPath, returnAddress } from "./connect-request";

describe("appName", () => {
  const id = "https://claude.ai/oauth/mcp-oauth-client-metadata";

  it("keeps a normal name", () => {
    expect(appName("Claude Code", id)).toBe("Claude Code");
  });

  it("cuts a long name", () => {
    const name = appName("a".repeat(500), id);
    expect([...name]).toHaveLength(41);
    expect(name.endsWith("…")).toBe(true);
  });

  it("drops line breaks and invisible characters (one of them writes the text backwards)", () => {
    expect(appName("  Cla\u202Eude\u200B\n\n  AI ", id)).toBe("Claude AI");
  });

  it.each([undefined, null, "", " \u200B "])("no name (%j) → the app's web address", (name) => {
    expect(appName(name, id)).toBe("claude.ai");
  });
});

describe("returnAddress", () => {
  it.each([
    ["https://claude.ai/api/mcp/auth_callback", "claude.ai", false],
    ["http://localhost:3118/callback", "localhost:3118", true],
    ["http://127.0.0.1:3118/callback", "127.0.0.1:3118", true],
    ["http://[::1]:3118/callback", "[::1]:3118", true],
    ["https://localhost.evil.example/callback", "localhost.evil.example", false],
    ["https://claude.ai@evil.example/callback", "evil.example", false],
    ["cursor://anysphere.cursor-mcp/oauth", "cursor://anysphere.cursor-mcp", false],
  ])("%s → %s", (uri, address, onThisComputer) => {
    expect(returnAddress(uri)).toEqual({ address, onThisComputer });
  });
});

describe("authorizeAgainPath", () => {
  it("keeps the app's request, without our signature and without asking to log in again", () => {
    const path = authorizeAgainPath(
      new URLSearchParams(
        "client_id=https%3A%2F%2Fclaude.ai%2Fid&state=a%2Bb%26c&prompt=login+consent&max_age=0&exp=1&ba_iat=2&ba_param=exp&ba_param=state&sig=x",
      ),
    );
    const url = new URL(path, "http://localhost:3000");
    expect(url.pathname).toBe("/api/auth/oauth2/authorize");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: "https://claude.ai/id",
      state: "a+b&c",
      prompt: "consent",
    });
  });

  it("drops an empty prompt", () => {
    expect(authorizeAgainPath(new URLSearchParams("state=1&prompt=login"))).toBe("/api/auth/oauth2/authorize?state=1");
  });
});
