"use client";
// The buttons under one message (feature 003, M17, M18): the two statuses it doesn't have, and "Delete" after a
// confirmation (shadcn's AlertDialog). The Server Actions re-render the page (refresh()): the list shows the change.
// English only, no analytics.
import { Trash2Icon } from "lucide-react";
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
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { FEEDBACK_STATUSES, type FeedbackStatus } from "@/lib/feedback/statuses";
import { deleteMessage, setStatus } from "./actions";
import { STATUS_LABELS } from "./labels";

export function MessageActions({ id, status }: { id: number; status: FeedbackStatus }) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  function run(action: () => Promise<unknown>, after?: () => void) {
    setFailed(false);
    startTransition(async () => {
      try {
        await action();
        after?.();
      } catch (err) {
        console.error("[admin] action failed", err);
        setFailed(true);
      }
    });
  }

  function confirmDelete(e: React.MouseEvent) {
    e.preventDefault(); // AlertDialogAction closes by itself: stay open until it is deleted
    run(() => deleteMessage(id), () => setOpen(false));
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {FEEDBACK_STATUSES.filter((s) => s !== status).map((s) => (
        <Button key={s} type="button" variant="outline" size="sm" disabled={pending} onClick={() => run(() => setStatus(id, s))}>
          Mark {STATUS_LABELS[s].toLowerCase()}
        </Button>
      ))}
      {failed && !open && (
        <p role="alert" className="text-sm text-destructive">
          Something went wrong, try again.
        </p>
      )}
      <AlertDialog open={open} onOpenChange={(next) => {
          if (pending) return; // the delete is being saved: stay open
          setFailed(false);
          setOpen(next);
        }}>
        <Button type="button" variant="ghost" size="sm" className="ml-auto text-destructive" disabled={pending} onClick={() => setOpen(true)}>
          <Trash2Icon aria-hidden="true" />
          Delete
        </Button>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this message?</AlertDialogTitle>
            <AlertDialogDescription>It is gone for good.</AlertDialogDescription>
          </AlertDialogHeader>
          {failed && (
            <p role="alert" className="text-sm text-destructive">
              Something went wrong, try again.
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirmDelete} disabled={pending}>
              {pending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
