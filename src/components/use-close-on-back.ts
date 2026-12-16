"use client";
// useCloseOnBack (feature 002, task 1): while a pop-up is open, the phone's Back gesture or the browser's Back button
// closes it instead of leaving the page. Used by the artist preview (artist-preview.tsx) and the phone's Filters panel
// (event-filters.tsx, task 7).
// The history logic lives in src/lib/history-step.ts (unit tested); this hook only ties it to `open`.
import { useEffect, useEffectEvent } from "react";
import { openHistoryStep } from "@/lib/history-step";

/**
 * `open` true → one history step is added (same URL); Back → `close()` is called. `open` back to false (closed with
 * ×, the backdrop, Escape…) → the step is removed again, so no dead step is left behind.
 *
 * `at` (optional): the URL the pop-up sits on, when it can change while the pop-up stays open. The Filters panel
 * applies each filter with router.replace, which turns the step into the new list's entry; a new `at` then adds a new
 * step on top of it (the old one is gone: release() sees a different URL and doesn't go back). So Back closes the
 * panel and stays on the filtered list, and the history is the same as filtering on a computer.
 */
export function useCloseOnBack(open: boolean, close: () => void, at?: string): void {
  // the latest `close` without making it a dependency: a new function every render must not add a new step
  const onBack = useEffectEvent(close);

  useEffect(() => {
    if (!open) return;
    const s = openHistoryStep(window, () => onBack());
    return () => s.release();
  }, [open, at]);
}
