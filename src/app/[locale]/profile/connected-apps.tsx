"use client";
// "Connected AI apps" on the profile (feature 005, M25): the apps the user allowed, each with "Disconnect", which asks
// first (shadcn's AlertDialog). One pop-up for the whole list: the line it is about goes away, the pop-up must not.
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import { disconnectAppAction } from "./actions";

interface App {
  id: string;
  name: string;
  /** "claude.ai" */
  site: string;
  /** "14 December 2026", in the page's language */
  connectedOn: string;
}

export function ConnectedApps({ apps }: { apps: App[] }) {
  const t = useTranslations("connectedApps");
  const [open, setOpen] = useState(false);
  const [asking, setAsking] = useState<App>(); // kept while the pop-up closes: its title must not change
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const focusAfter = useRef<HTMLElement>(null);

  function ask(app: App, button: HTMLElement) {
    focusAfter.current = button;
    setAsking(app);
    setFailed(false);
    setOpen(true);
  }

  function onOpenChange(next: boolean) {
    if (next || pending) return; // being saved: stay open
    track("ai-app-disconnect-confirm", { answer: "cancel" }); // Cancel, Escape
    setOpen(false);
  }

  function yes(e: React.MouseEvent) {
    e.preventDefault(); // AlertDialogAction closes the dialog by itself: stay open until it is saved
    if (!asking) return;
    track("ai-app-disconnect-confirm", { answer: "yes" }); // never the app's name (M29)
    setFailed(false);
    startTransition(async () => {
      try {
        await disconnectAppAction(asking.id);
        focusAfter.current = title.current; // the button goes away with its line
        setOpen(false);
      } catch (err) {
        console.error("[connected-apps] not disconnected", err);
        setFailed(true);
      }
    });
  }

  return (
    <section aria-labelledby="connected-apps-title" className="space-y-4">
      <h2 id="connected-apps-title" ref={title} tabIndex={-1} className="text-lg font-semibold outline-none">
        {t("title")}
      </h2>
      {apps.length === 0 ? (
        <p className="text-sm">
          {t("none")}{" "}
          <Link
            href="/connect-ai"
            data-track="connect-ai-link"
            data-track-place="profile"
            className="text-primary underline"
          >
            {t("connect")}
          </Link>
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">{t("intro")}</p>
          <ul className="divide-y">
            {apps.map((app) => (
              <li key={app.id} className="flex items-center justify-between gap-3 py-2">
                {/* wrap-anywhere: an app's name can be one long word */}
                <div className="min-w-0 wrap-anywhere">
                  <p className="font-medium">{app.name}</p>
                  <p className="text-sm text-muted-foreground">{app.site}</p>
                  <p className="text-sm text-muted-foreground">{t("since", { date: app.connectedOn })}</p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={(e) => ask(app, e.currentTarget)}
                  data-track="ai-app-disconnect"
                  aria-label={t("disconnectApp", { app: app.name })}
                  className="h-11 shrink-0 sm:h-8"
                >
                  {t("disconnect")}
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      <AlertDialog open={open} onOpenChange={onOpenChange}>
        <AlertDialogContent
          onCloseAutoFocus={(e) => {
            e.preventDefault();
            focusAfter.current?.focus();
          }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle className="wrap-anywhere">{t("question", { app: asking?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription className="wrap-anywhere">
              {t("text", { app: asking?.name ?? "" })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {failed && (
            <p role="alert" className="text-sm text-destructive">
              {t("error")}
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={yes} disabled={pending}>
              {pending ? t("disconnecting") : t("disconnect")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
