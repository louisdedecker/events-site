"use client";
// "Allow" and "Cancel" (feature 005, M3). Both tell our OAuth server, which answers where the browser goes: back to the
// AI app, with a one-time code or with an error.
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { authClient } from "@/lib/login/auth-client";

/** query: the app's signed request, as the page received it */
export function AllowButtons({ query }: { query: string }) {
  const t = useTranslations("allowAiApp");
  const [state, setState] = useState<"idle" | "saving" | "expired" | "error">("idle");

  async function answer(accept: boolean) {
    setState("saving");
    track(accept ? "ai-app-allow" : "ai-app-cancel"); // never the app's name (M29)
    // On success Better Auth's client opens the address of the answer itself: the buttons stay disabled meanwhile
    const { error } = await authClient
      .$fetch("/oauth2/consent", { method: "POST", body: { accept, oauth_query: query } })
      .catch(() => ({ error: { status: 0 } })); // no network
    if (!error) return;
    if (error.status === 401) window.location.reload(); // logged out since: the page leads to the login
    else setState(error.status === 400 ? "expired" : "error");
  }

  const disabled = state === "saving" || state === "expired";
  return (
    <div className="space-y-3">
      {(state === "expired" || state === "error") && (
        <p role="alert" className="text-sm text-destructive">
          {t(state)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => answer(true)} disabled={disabled} className="h-11 px-4 sm:h-9">
          {t("allow")}
        </Button>
        <Button type="button" variant="outline" onClick={() => answer(false)} disabled={disabled} className="h-11 px-4 sm:h-9">
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}
