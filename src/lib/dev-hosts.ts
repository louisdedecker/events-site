// The Mac's LAN addresses, to open the dev site at e.g. http://10.0.0.31:3000 instead of localhost (from this Mac's
// browser or another device on the same Wi-Fi). Dev only.
// Used by next.config.ts (allowedDevOrigins: the page's JavaScript is served) and by Better Auth (trustedOrigins:
// the login form's POST is accepted). A new address (other Wi-Fi) → add it here and restart `npm run dev`.
export const DEV_LAN_HOSTS = ["10.0.0.31"];
export const DEV_PORT = 3000;
