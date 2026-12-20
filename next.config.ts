import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { DEV_LAN_HOSTS } from "./src/lib/dev-hosts";

// next-intl (task 019): finds src/i18n/request.ts (the language + strings of each request)
const withNextIntl = createNextIntlPlugin();

const nextConfig: NextConfig = {
  // .next/standalone = server.js + only the node_modules it uses → small Docker image (task 008)
  output: "standalone",
  cacheComponents: true,
  // `npm run dev` only serves its scripts to http://localhost. Opening the site via the Mac's LAN address (e.g. on a
  // phone) needs that address here, otherwise no JavaScript runs on the page (task 016). Dev only; the list is in
  // src/lib/dev-hosts.ts (also used by Better Auth). Restart `npm run dev` after a change.
  allowedDevOrigins: DEV_LAN_HOSTS,
  partialPrefetching: true,
  // The event's own page /<locale>/events/<id> was removed with the details (2026-12-16, docs/backlog.md): an old link
  // lands on the list of its language. Not permanent (307): the page may come back. Runs before the proxy, so the
  // plain /events/<id> (no language) is covered too; the proxy then adds the language
  async redirects() {
    return [
      { source: "/:locale(en|fr|nl)/events/:id", destination: "/:locale/events", permanent: false },
      { source: "/events/:id", destination: "/events", permanent: false },
    ];
  },
  // The Allow page (feature 005) can't be shown inside another site, which could trick a visitor into clicking "Allow"
  async headers() {
    return [
      {
        source: "/:locale(en|fr|nl)/connect-ai/allow",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'none'" }],
      },
    ];
  },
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
