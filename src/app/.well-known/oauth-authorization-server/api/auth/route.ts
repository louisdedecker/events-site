// GET /.well-known/oauth-authorization-server/api/auth (feature 005): where an AI app reads how our login works.
// The standard (RFC 8414) puts it at the root of the site, followed by the path of our OAuth server (/api/auth).
export { GET } from "@/lib/login/oauth-metadata";
