import { describe, expect, it } from "vitest";
import { createMarksStore } from "./marks-context";

describe("marks store: the taps belong to one user", () => {
  it("keeps the taps while the same user browses", () => {
    const store = createMarksStore();
    store.setOwner("user-a");
    store.setEvent("ab:1", { seen: true });
    store.setArtist("korn", "like");
    store.setOwner("user-a");
    expect(store.eventOverride("ab:1")).toEqual({ seen: true });
    expect(store.artistOverride("korn")).toBe("like");
  });

  it("forgets the taps after a logout (owner null), so the page shows the server's state", () => {
    const store = createMarksStore();
    store.setOwner("user-a");
    store.setEvent("ab:1", { seen: true, interested: true });
    store.setArtist("korn", "like");
    store.setOwner(null);
    expect(store.eventOverride("ab:1")).toBeUndefined();
    expect(store.artistOverride("korn")).toBeUndefined();
  });

  it("forgets the taps when another user logs in", () => {
    const store = createMarksStore();
    store.setOwner("user-a");
    store.setEvent("ab:1", { seen: true });
    store.setOwner("user-b");
    expect(store.eventOverride("ab:1")).toBeUndefined();
  });

  it("tells the buttons to re-render when it forgets the taps, not when the owner stays the same", () => {
    const store = createMarksStore();
    let calls = 0;
    store.subscribe(() => calls++);
    store.setOwner("user-a"); // first owner: nothing to forget
    store.setEvent("ab:1", { seen: true }); // 1
    store.setOwner("user-a");
    store.setOwner(null); // 2
    expect(calls).toBe(2);
  });
});
