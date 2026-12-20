"use client";
// The login form (task 013). Calls POST /api/auth/sign-in/magic-link through Better Auth's client; the server
// sends the mail. Same answer whether the address is known or not: the first login creates the account anyway.
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { authClient } from "@/lib/login/auth-client";
import { safeRedirect } from "@/lib/login/redirect";

export const input =
  "h-10 w-full rounded border border-zinc-300 bg-transparent px-3 dark:border-zinc-700";
export const primaryButton =
  "inline-flex h-10 items-center justify-center rounded bg-zinc-900 px-4 text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300";

interface Props {
  /** pre-filled address, dev only (DEV_LOGIN_EMAIL, read on the server by the page) */
  defaultEmail?: string;
  /** logging in to connect an AI app (feature 005): its name, and the address that asks to allow it */
  connect?: { app: string; again: string };
}

export function LoginForm({ defaultEmail = "", connect }: Props) {
  const t = useTranslations("login");
  const locale = useLocale();
  const asked = useSearchParams().get("redirect");
  const redirect = safeRedirect(connect?.again ?? asked, `/${locale}/events`);
  const [email, setEmail] = useState(defaultEmail);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    track("login-send"); // never the e-mail (task 034)
    // metadata travels to sendMagicLink (src/lib/login/auth.ts): mail language + where to come back to
    const { error } = await authClient.signIn.magicLink({ email, metadata: { locale, redirect } });
    setState(error ? "error" : "sent");
  }

  if (state === "sent") {
    return (
      <div className="space-y-4">
        <p role="status" className="rounded border border-green-300 bg-green-50 p-3 text-sm dark:border-green-800 dark:bg-green-950">
          {t("sent", { email })}
        </p>
        {connect && (
          <p className="wrap-anywhere">{t.rich("connectSent", { app: connect.app, b: (name) => <strong>{name}</strong> })}</p>
        )}
        <button type="button" onClick={() => setState("idle")} data-track="login-other-email" className="text-sm underline hover:no-underline">
          {t("otherEmail")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block space-y-1">
        <span className="text-sm font-medium">{t("email")}</span>
        <input
          type="email"
          required
          autoComplete="email"
          autoFocus
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={input}
        />
      </label>
      {state === "error" && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {t("error")}
        </p>
      )}
      <button type="submit" disabled={state === "sending"} className={primaryButton}>
        {state === "sending" ? t("sending") : t("send")}
      </button>
    </form>
  );
}
