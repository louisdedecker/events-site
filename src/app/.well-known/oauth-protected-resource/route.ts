// GET /.well-known/oauth-protected-resource (feature 005): same answer as …/oauth-protected-resource/api/mcp, for AI apps
// that only look at the root of the site.
export { GET } from "@/lib/login/oauth-metadata";
