import { describe, expect, it, vi } from "vitest";
import { openHistoryStep, type HistoryWindow } from "./history-step";

/** A fake browser history: a list of entries, a position, popstate listeners. back() fires popstate at once
 *  (a real browser does it a moment later). push / replace cut the forward entries, as a browser does. */
function fakeWindow(href = "http://localhost/events?page=1") {
  const entries: { state: unknown; href: string }[] = [{ state: { __NA: true }, href }];
  let index = 0;
  const listeners = new Set<() => void>();
  const win = {
    history: {
      get state() {
        return entries[index].state;
      },
      get length() {
        return entries.length;
      },
      pushState(state: unknown, _: string, url?: string) {
        entries.splice(index + 1);
        entries.push({ state, href: url ?? entries[index].href });
        index++;
      },
      replaceState(state: unknown, _: string, url?: string) {
        entries[index] = { state, href: url ?? entries[index].href };
      },
      back() {
        if (index === 0) return;
        index--;
        listeners.forEach((l) => l());
      },
    },
    location: {
      get href() {
        return entries[index].href;
      },
    },
    addEventListener: (_: "popstate", l: () => void) => listeners.add(l),
    removeEventListener: (_: "popstate", l: () => void) => listeners.delete(l),
  };
  return {
    win: win as unknown as HistoryWindow,
    get index() {
      return index;
    },
    get entries() {
      return entries;
    },
    /** a router.push to another URL (the arrows loading the next page, a link) */
    navigate(url: string) {
      win.history.pushState({ __NA: true }, "", url);
    },
  };
}

describe("openHistoryStep", () => {
  it("adds one history entry with the same URL", () => {
    const w = fakeWindow();
    openHistoryStep(w.win, () => {});
    expect(w.entries).toHaveLength(2);
    expect(w.entries[1].href).toBe(w.entries[0].href);
    expect(w.index).toBe(1);
  });

  it("Back: calls onBack and leaves no step to remove", () => {
    const w = fakeWindow();
    const onBack = vi.fn();
    const step = openHistoryStep(w.win, onBack);
    w.win.history.back();
    expect(onBack).toHaveBeenCalledOnce();
    expect(w.index).toBe(0);
    step.release(); // the pop-up's cleanup after it closed: must not go back a second time
    expect(w.index).toBe(0);
  });

  it("closed another way (×, backdrop, Escape): release() removes the step, without calling onBack", () => {
    const w = fakeWindow();
    const onBack = vi.fn();
    const step = openHistoryStep(w.win, onBack);
    step.release();
    expect(w.index).toBe(0);
    expect(onBack).not.toHaveBeenCalled();
  });

  it("release() still finds the step when the router replaced its state (same URL, same length)", () => {
    const w = fakeWindow();
    const step = openHistoryStep(w.win, () => {});
    w.win.history.replaceState({ __NA: true }, ""); // Next.js rewrites the entry's state, our marker is gone
    step.release();
    expect(w.index).toBe(0);
  });

  it("after a navigation from the step (the arrows load the next page), release() doesn't go back", () => {
    const w = fakeWindow();
    const step = openHistoryStep(w.win, () => {});
    w.navigate("http://localhost/events?page=2");
    step.release();
    expect(w.index).toBe(2);
    expect(w.win.location.href).toBe("http://localhost/events?page=2");
  });

  it("Back from a page loaded on top of the step: onBack, and the step is left too", () => {
    const w = fakeWindow();
    const onBack = vi.fn();
    openHistoryStep(w.win, onBack);
    w.navigate("http://localhost/events?page=2");
    w.win.history.back(); // lands on the step (page 1)
    expect(onBack).toHaveBeenCalledOnce();
    expect(w.index).toBe(0); // …and goes on to the list's own entry: no dead step
  });

  it("handOver(): true on the step, which then stays for the next navigation to replace", () => {
    const w = fakeWindow();
    const onBack = vi.fn();
    const step = openHistoryStep(w.win, onBack);
    expect(step.handOver()).toBe(true);
    step.release();
    expect(w.index).toBe(1); // not removed: router.replace() takes its place
    w.win.history.back();
    expect(onBack).not.toHaveBeenCalled(); // no longer listening
  });

  it("handOver(): false once the browser has moved off the step", () => {
    const w = fakeWindow();
    const step = openHistoryStep(w.win, () => {});
    w.navigate("http://localhost/events?page=2");
    expect(step.handOver()).toBe(false);
  });
});
