"use client";
// useCloseOnBack (feature 002, task 1): while a pop-up is open, the phone's Back gesture or the browser's Back button
// closes it instead of leaving the page. Used by the artist preview (artist-preview.tsx) and the phone's Filters panel
// (event-filters.tsx, task 7).
// The history logic lives in src/lib/history-step.ts (unit tested); this hook only ties it to `open`.
import { useCallback, useEffect, useEffectEvent, useRef } from "react";
import { openHistoryStep, type HistoryStep } from "@/lib/history-step";

/**
 * `open` true → one history step is added (same URL); Back → `close()` is called. `open` back to false (closed with
 * ×, the backdrop, Escape…) → the step is removed again, so no dead step is left behind.
 *
 * `at` (optional): the URL the pop-up sits on, when it can change while the pop-up stays open. The Filters panel
 * applies each filter with router.replace, which turns the step into the new list's entry; a new `at` then adds a new
 * step on top of it (the old one is gone: release() sees a different URL and doesn't go back). So Back closes the
 * panel and stays on the filtered list, and the history is the same as filtering on a computer.
 *
 * Returns `handOver()`: call it just before a navigation that should take the pop-up's place in the history (ⓘ in the
 * preview opens the details): true → navigate with router.replace (it replaces the step), false → router.push.
 */
export function useCloseOnBack(open: boolean, close: () => void, at?: string): () => boolean {
  // the latest `close` without making it a dependency: a new function every render must not add a new step
  const onBack = useEffectEvent(close);
  const step = useRef<HistoryStep | null>(null);

  useEffect(() => {
    if (!open) return;
    const s = openHistoryStep(window, () => onBack());
    step.current = s;
    return () => {
      step.current = null;
      s.release();
    };
  }, [open, at]);

  return useCallback(() => step.current?.handOver() ?? false, []);
}
