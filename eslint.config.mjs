import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // the MCP event cards page, bundled and minified by scripts/build-mcp-ui.mjs (task 031)
    "src/lib/mcp/ui/event-cards.generated.ts",
  ]),
]);

export default eslintConfig;
