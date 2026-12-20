// The shared parts also run in the chat's page (feature 005), outside Next.js: bundled the way scripts/build-mcp-ui.mjs
// does, they must not pull in Next.js, a Server Action, the database or the analytics.
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";

const parts = readdirSync(__dirname).filter((f) => /\.tsx?$/.test(f) && !f.includes(".test."));
const SITE_ONLY =
  /node_modules\/(next|better-auth|drizzle-orm|pg)\/|react-server|next-intl\/.*(server|navigation)|^src\/(app|db|i18n)\/|^src\/lib\/(analytics|login|mcp)/;

describe("the shared parts bundle without the website", () => {
  it.each(parts)("%s", async (part) => {
    const { metafile } = await build({
      entryPoints: [join(__dirname, part)],
      bundle: true,
      write: false,
      metafile: true,
      platform: "browser",
      format: "esm",
      jsx: "automatic",
      logLevel: "silent",
    });
    expect(Object.keys(metafile.inputs).filter((file) => SITE_ONLY.test(file))).toEqual([]);
  });
});
