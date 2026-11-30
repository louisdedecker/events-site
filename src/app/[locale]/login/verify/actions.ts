"use server";
// Server Action of the verify page (task 013): runs on the server when the "Log in" button is clicked (a POST).
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAuth } from "@/lib/login/auth";
import { safeRedirect } from "@/lib/login/redirect";

export type VerifyResult = { error: "invalid" } | undefined;

export async function verifyLogin(token: string, redirectTo: string, locale: string): Promise<VerifyResult> {
  try {
    // checks the token (hash found, not expired), deletes it (single use), finds or creates the user, creates the
    // auth_sessions row. The nextCookies() plugin turns Better Auth's Set-Cookie into a Next.js cookie.
    await getAuth().api.magicLinkVerify({ query: { token }, headers: await headers() });
  } catch {
    // unknown / expired / already used token: Better Auth throws (a redirect to its error URL, which we don't use)
    return { error: "invalid" };
  }
  // outside the try: redirect() works by throwing, the catch above would swallow it
  redirect(safeRedirect(redirectTo, `/${locale}/events`));
}
