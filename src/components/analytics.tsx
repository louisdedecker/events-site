// The Umami tracker (task 034): page views, and window.umami for our own events (lib/analytics.ts).
// A Server Component: the two variables are read per request, so they aren't needed at `npm run build`.
import { connection } from "next/server";
import Script from "next/script";
import { env } from "@/lib/env";

export async function Analytics() {
  await connection(); // per request, not at build time (like LastRefresh in the footer)
  const umami = env.umami;
  if (!umami) return null; // dev: no tracker
  return (
    <Script
      src={umami.scriptUrl}
      data-website-id={umami.websiteId}
      // never send what follows "?" in a URL: /login/verify?token=… holds a login token
      data-exclude-search="true"
      strategy="afterInteractive"
    />
  );
}
