// One extra browser-history step while a pop-up is open (feature 002, task 1), so the phone's Back gesture or the
// browser's Back button closes the pop-up instead of leaving the page. Plain module (no React) so it can be unit
// tested with a fake history; the React side is useCloseOnBack (src/components/use-close-on-back.ts).
//
// How it works with the Next.js router:
// - the step is history.pushState(marker, "") WITHOUT a URL: the URL doesn't change, so Next.js doesn't navigate.
//   Next.js patches pushState and copies its own data (__NA, the route tree) into our entry, so when the browser
//   comes back to it, Next.js can restore it like any of its own entries.
// - Back → the browser leaves the step and fires "popstate" → we call onBack (close the pop-up). Next.js gets the
//   same event and restores the list's entry (same URL: nothing reloads, the list and its scroll stay).
// - closed another way (×, backdrop, Escape) → release() → history.back() removes the step, so the next Back press
//   leaves the page as before.

/** What we use of `window` (a fake one in the tests). */
export type HistoryWindow = Pick<Window, "history" | "location" | "addEventListener" | "removeEventListener">;

export interface HistoryStep {
  /** The pop-up closed (any way): remove the step if the browser is still on it, stop listening. */
  release(): void;
  /** A navigation is about to take the step's place (ⓘ in the preview → router.replace to the details): stop
   *  listening and leave the step where it is. true = the browser is on the step (replace it), false = it has
   *  moved on (e.g. the arrows loaded another page: push as usual). */
  handOver(): boolean;
}

const KEY = "__closeOnBack";
let lastId = 0;

export function openHistoryStep(win: HistoryWindow, onBack: () => void): HistoryStep {
  const id = ++lastId;
  win.history.pushState({ [KEY]: id }, "");
  // what the step looks like, for when the router replaced its state (our marker is gone, see isCurrent)
  const length = win.history.length;
  const href = win.location.href;
  let done = false;

  // our marker in history.state: the browser is on our entry
  const onMarker = () => (win.history.state as Record<string, unknown> | null)?.[KEY] === id;
  // …or no marker but the same URL and no entry pushed on top: Next.js rewrote the entry's state (replaceState after
  // a re-render), it is still our entry. A router.push from the step (the arrows' next page) makes history longer
  const isCurrent = () => onMarker() || (win.history.length === length && win.location.href === href);

  function stop() {
    done = true;
    win.removeEventListener("popstate", onPopState);
  }

  function onPopState() {
    if (done) return;
    stop();
    // Back from a page loaded on top of the step (the arrows went to the next page): the browser is on the step
    // now; leave it too, so it doesn't stay behind as a dead step. Only by the marker: here the URL+length check
    // would also match the list's own entry
    if (onMarker()) win.history.back();
    onBack();
  }
  win.addEventListener("popstate", onPopState);

  return {
    release() {
      if (done) return;
      stop();
      if (isCurrent()) win.history.back();
    },
    handOver() {
      if (done) return false;
      stop();
      return isCurrent();
    },
  };
}
