"use client";
// "Log out" (task 013): POST /api/auth/sign-out deletes the auth_sessions row and the cookie, then back to the list.
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/login/auth-client";
import { primaryButton } from "../login/login-form";

export function LogoutButton() {
  const t = useTranslations("profile");
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);
    await authClient.signOut();
    router.push("/events");
    router.refresh(); // re-render the server parts (the top bar shows "Log in" again)
  }

  return (
    <button type="button" onClick={logout} disabled={pending} data-track="logout" className={primaryButton}>
      {pending ? t("loggingOut") : t("logout")}
    </button>
  );
}
