import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// next-intl (task 019): finds src/i18n/request.ts (the language + strings of each request)
const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // .next/standalone = server.js + only the node_modules it uses → small Docker image (task 008)
  output: "standalone",
  cacheComponents: true,
  // `npm run dev` only serves its scripts to http://localhost. Opening the site via the Mac's LAN address (e.g. on a
  // phone) needs that address here, otherwise no JavaScript runs on the page (task 016). Dev only; restart
  // `npm run dev` after a change. A new address (other Wi-Fi) → add it.
  allowedDevOrigins: ["10.0.0.31"],
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
