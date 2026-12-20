"use client";
// Pasted artists that are in the other list of "Your artists" (feature 004, M4): asks before moving them (shadcn's
// AlertDialog). No: they stay where they are, the rest of the paste is added. Escape: nothing is added. The parent
// sends the answer and closes the pop-up once it is saved.
import { useTranslations } from "next-intl";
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
import { track } from "@/lib/analytics";
import type { Reaction } from "@/lib/marks/types";
import type { MoveAnswer } from "@/lib/your-artists/artist-lists";

interface Props {
  open: boolean;
  /** the list the names were pasted in */
  list: Reaction;
  /** the artists that are in the other list, as written there */
  names: string[];
  /** the answer is being saved */
  pending: boolean;
  failed: boolean;
  onAnswer: (answer: MoveAnswer) => void;
  onCancel: () => void;
  /** closed: the button that had the focus is gone, the parent gives it to another element */
  onClosed: () => void;
}

export function MoveArtists({ open, list, names, pending, failed, onAnswer, onCancel, onClosed }: Props) {
  const t = useTranslations("yourArtists");

  function answered(answer: MoveAnswer | "cancel") {
    track("your-artists-move", { list, count: names.length, answer }); // how many, never the names
  }

  function onOpenChange(next: boolean) {
    if (next || pending) return; // being saved: stay open
    answered("cancel"); // Escape: both buttons keep the dialog open
    onCancel();
  }

  function answer(e: React.MouseEvent, value: MoveAnswer) {
    e.preventDefault(); // the buttons close the dialog by themselves: stay open until it is saved
    answered(value);
    onAnswer(value);
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          onClosed();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>{t("moveTitle", { list, count: names.length })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("moveText", { list, count: names.length })}
            <span className="mt-1 block max-h-40 overflow-y-auto wrap-anywhere text-foreground">{names.join(", ")}</span>
          </AlertDialogDescription>
        </AlertDialogHeader>
        {failed && (
          <p role="alert" className="text-sm text-destructive">
            {t("error")}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel onClick={(e) => answer(e, "no")} disabled={pending}>
            {t("moveNo")}
          </AlertDialogCancel>
          <AlertDialogAction onClick={(e) => answer(e, "yes")} disabled={pending}>
            {t("moveYes")}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
