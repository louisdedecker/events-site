import { describe, expect, it, vi } from "vitest";
import { createHandlerCache } from "./handler-cache";

const HOUR = 60 * 60_000;
const AB = { code: "ab", name: "Ancienne Belgique", city: "Brussels" };
const TRIX = { code: "trix", name: "Trix", city: "Antwerp" };

/** A cache with a clock and a database the test controls; `make` returns a new object per call. */
function setup() {
  const state = { now: 0, venues: [AB], down: false };
  const load = vi.fn(async () => {
    if (state.down) throw new Error("database down");
    return state.venues;
  });
  const get = createHandlerCache({ load, make: (venues) => ({ venues }), maxAgeMs: 24 * HOUR, now: () => state.now });
  return { state, load, get };
}

describe("createHandlerCache", () => {
  it("asks the database once per 24 h", async () => {
    const { state, load, get } = setup();
    const first = await get();
    state.now = 23 * HOUR;
    expect(await get()).toBe(first);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("after 24 h: the same handler when the venues are the same, a new one when they changed", async () => {
    const { state, load, get } = setup();
    const first = await get();
    state.now = 24 * HOUR;
    state.venues = [{ ...AB }];
    expect(await get()).toBe(first);
    expect(load).toHaveBeenCalledTimes(2);
    state.now = 47 * HOUR; // the timer was reset at 24 h
    await get();
    expect(load).toHaveBeenCalledTimes(2);
    state.now = 48 * HOUR;
    state.venues = [AB, TRIX];
    expect((await get()).venues).toEqual([AB, TRIX]);
  });

  it("database down: keeps the old handler and asks again on the next request", async () => {
    const { state, get } = setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    const first = await get();
    state.now = 24 * HOUR;
    state.down = true;
    expect(await get()).toBe(first);
    state.down = false;
    state.venues = [AB, TRIX];
    expect((await get()).venues).toEqual([AB, TRIX]);
    vi.restoreAllMocks();
  });

  it("database down at the first request: a handler without venues, not kept", async () => {
    const { state, get } = setup();
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.down = true;
    expect((await get()).venues).toEqual([]);
    state.down = false;
    expect((await get()).venues).toEqual([AB]);
    vi.restoreAllMocks();
  });
});
