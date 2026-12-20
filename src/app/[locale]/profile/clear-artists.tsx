"use client";
// "Clear all" under the open list of "Your artists" (feature 004, M9): asks first (shadcn's AlertDialog), then empties
// that list. Stays mounted when the list is empty (only the button goes), so the pop-up can close properly.
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import type { Reaction } from "@/lib/marks/types";
import { clearArtistsAction } from "./actions";

interface Props {
  list: Reaction;
  /** how many artists are in the list now */
  count: number;
  /** the list is empty: the button that had the focus is gone, the parent gives it to another one */
  onCleared: () => void;
}

export function ClearArtists({ list, count, onCleared }: Props) {
  const t = useTranslations("yourArtists");
  const [open, setOpen] = useState(false);
  // fixed when the pop-up opens: it must not say "0 artists" while it closes
  const [asking, setAsking] = useState(count);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function onOpenChange(next: boolean) {
    if (next) {
      setAsking(count);
      setFailed(false);
    } else {
      if (pending) return; // being saved: stay open
      track("your-artists-clear", { list, answer: "cancel" }); // Cancel, Escape
    }
    setOpen(next);
  }

  function yes(e: React.MouseEvent) {
    e.preventDefault(); // AlertDialogAction closes the dialog by itself: stay open until it is saved
    track("your-artists-clear", { list, answer: "yes" });
    setFailed(false);
    startTransition(async () => {
      try {
        await clearArtistsAction(list);
        setOpen(false);
      } catch (err) {
        console.error("[your-artists] not cleared", err);
        setFailed(true);
      }
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {count > 0 && (
        <div className="flex justify-end">
          {/* Trigger: opens the pop-up, and gets the focus back when it closes */}
          <AlertDialogTrigger asChild>
            <Button type="button" variant="outline" className="h-11 sm:h-8">
              {t("clear")}
            </Button>
          </AlertDialogTrigger>
        </div>
      )}
      <AlertDialogContent
        onCloseAutoFocus={(e) => {
          if (count > 0) return; // cancelled: back to "Clear all", Radix does it
          e.preventDefault();
          onCleared();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t("clearTitle", { list })}</AlertDialogTitle>
          <AlertDialogDescription>{t("clearText", { count: asking })}</AlertDialogDescription>
        </AlertDialogHeader>
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            {t("error")}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("cancel")}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={yes} disabled={pending}>
            {pending ? t("clearing") : t("clearYes")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
