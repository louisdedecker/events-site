"use server";
// Server Actions of the admin part (feature 003, M12, M13, M17–M19). Anyone can send these POSTs: the password check,
// the rate limit and the cookie signature are what protect the admin part. English only (only the owner uses it).
import { refresh } from "next/cache";
import { cookies, headers } from "next/headers";
import { tryAdminLogin, type AdminLoginResult } from "@/lib/admin/login";
import { adminDeleteMessage, adminSetStatus, type AdminActionResult } from "@/lib/admin/messages";
import { ADMIN_COOKIE, adminCookieOptions, createAdminToken } from "@/lib/admin/session";
import { clientIp } from "@/lib/rate-limit";

/** Right password → sets the signed cookie; the page then re-renders and shows the messages (M12). */
export async function adminLogin(_previous: AdminLoginResult | null, formData: FormData): Promise<AdminLoginResult> {
  const result = tryAdminLogin(formData.get("password"), clientIp(await headers()));
  if (result === "ok") {
    (await cookies()).set(ADMIN_COOKIE, createAdminToken(Date.now()), adminCookieOptions());
  }
  return result;
}

/** "Log out" (M19): the cookie is removed, the page re-renders with the password form. */
export async function adminLogout(): Promise<void> {
  (await cookies()).delete({ name: ADMIN_COOKIE, path: "/" });
}

// The two message actions check the admin cookie first (src/lib/admin/messages.ts). Whatever the result, refresh()
// renders the page again: the list shows the change, or, when the cookie expired, the password form (§States).

/** "Mark new / read / done" (M17). */
export async function setStatus(id: number, status: string): Promise<AdminActionResult> {
  const result = await adminSetStatus(id, status);
  refresh();
  return result;
}

/** "Delete", after the confirmation (M18). */
export async function deleteMessage(id: number): Promise<AdminActionResult> {
  const result = await adminDeleteMessage(id);
  refresh();
  return result;
}
