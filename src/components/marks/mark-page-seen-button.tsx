"use client";
// "Mark all as seen", left of "Next" in the pagination, for a logged-in user (task 028, decision 6).
// - a tap asks first (shadcn's AlertDialog, task 036): yes → the events of this page are marked seen (except the
//   "interested" ones), saved, the cards gray out at once. With the "new events" filter the seen events leave the
//   list: the page is rendered again, so the next events move up
// - once every event of the page is seen (usePageSeen, the interested ones left out), the button inverts:
//   "Mark all as not seen", which puts every event of the page back to not seen, after the same question
// - the eye icon shows what a tap does: a closed eye on "Mark all as seen" (the events become seen), an open eye on
//   "Mark all as not seen"
import { EyeIcon, SparklesIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { markPageSeenAction } from "@/app/[locale]/events/actions";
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
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import type { EventMark } from "@/lib/marks/types";
import { usePageSeen } from "./marks-context";

interface Props {
  /** the events of this page, with their mark from the server */
  page: Record<string, EventMark>;
  /** true with the "new events" filter: render the page again, the seen events leave it */
  refresh: boolean;
}

export function MarkPageSeenButton({ page, refresh }: Props) {
  const t = useTranslations("markPageSeen");
  const router = useRouter();
  const { allSeen, setSeen } = usePageSeen(page);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  // what the pop-up asks: fixed when it opens (allSeen flips once "yes" is saved, the question must not change)
  const [asking, setAsking] = useState<"seen" | "notSeen">("seen");

  function onOpenChange(next: boolean) {
    if (next) {
      setAsking(allSeen ? "notSeen" : "seen");
      setFailed(false);
    } else {
      if (pending) return; // "yes" was answered and is being saved: stay open
      track("mark-page-seen", { to: asking, answer: "cancel" }); // Cancel, Escape
    }
    setOpen(next);
  }

  function yes(e: React.MouseEvent) {
    e.preventDefault(); // AlertDialogAction closes the dialog by itself: stay open until it is saved
    const seen = asking === "seen";
    track("mark-page-seen", { to: asking, answer: "yes" });
    setFailed(false);
    startTransition(async () => {
      let changed: string[];
      try {
        changed = await markPageSeenAction(Object.keys(page), seen);
      } catch (err) {
        console.error("[marks] page not marked", err);
        setFailed(true);
        return;
      }
      setSeen(changed, seen); // the server's answer: without the interested ones, with the shows' other dates
      setOpen(false);
      if (refresh) {
        router.refresh(); // same URL, rendered again: the seen events are gone (or back), the list moves
        window.scrollTo({ top: 0 });
      }
    });
  }

  // the icons of the image's corner (SeenCorner): an eye = seen, sparkles = new (2026-12-16)
  const Icon = allSeen ? SparklesIcon : EyeIcon;
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <Button type="button" variant="outline" onClick={() => onOpenChange(true)}>
        <Icon aria-hidden="true" />
        {allSeen ? t("notSeen") : t("seen")}
      </Button>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{asking === "seen" ? t("confirmSeen") : t("confirmNotSeen")}</AlertDialogTitle>
          {/* the description is always there (screen readers read it with the title); empty for "not seen" */}
          <AlertDialogDescription>{asking === "seen" ? t("confirmSeenText") : ""}</AlertDialogDescription>
        </AlertDialogHeader>
        {failed && <p className="text-sm text-red-600">{t("error")}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction onClick={yes} disabled={pending}>
            {pending ? t("saving") : t("yes")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
