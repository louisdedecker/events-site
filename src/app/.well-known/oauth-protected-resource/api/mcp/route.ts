// GET /.well-known/oauth-protected-resource/api/mcp (feature 005): where an AI app reads which OAuth server gives the
// tokens for /api/mcp (RFC 9728: the path of the protected address comes after the fixed part).
export { GET } from "@/lib/login/oauth-metadata";
