import { describe, expect, it } from "vitest";
import type { Event, Participant } from "@/types/events-entities";
import { artistKey, cardArtist, eventArtists } from "./artists";

// Minimal event: only the sessions' participants matter here.
const withParticipants = (...sessions: (Participant[] | undefined)[]) =>
  ({
    id: "x",
    title: "Some Show",
    category: "theatre",
    sessions: sessions.map((participants) => ({ start: "2026-12-01", date: "2026-12-01", status: "available", participants })),
  }) as Event;

describe("artistKey", () => {
  it("ignores upper / lower case and spaces around the name", () => {
    expect(artistKey("Pierre De Maere")).toBe("pierre de maere");
    expect(artistKey("  Pierre de Maere ")).toBe("pierre de maere");
  });
});

describe("eventArtists", () => {
  it("lists every participant once, across sessions", () => {
    const e = withParticipants([{ name: "Lorde" }, { name: "Support" }], [{ name: "LORDE" }], undefined);
    expect(eventArtists(e).map((p) => p.name)).toEqual(["Lorde", "Support"]);
  });
});

describe("cardArtist (decision 3)", () => {
  it("is the headliner when there is one, even if not first", () => {
    const e = withParticipants([{ name: "DJ Warmup", role: "dj" }, { name: "Lorde", role: "headliner" }]);
    expect(cardArtist(e)?.name).toBe("Lorde");
  });

  it("is otherwise the first name in the list", () => {
    expect(cardArtist(withParticipants([{ name: "A", role: "support" }, { name: "B" }]))?.name).toBe("A");
  });

  it("is undefined without participants (no thumbs on the card)", () => {
    expect(cardArtist(withParticipants(undefined, []))).toBeUndefined();
  });

  it("is the title of a concert without participants", () => {
    const e = { ...withParticipants(undefined), category: "concert", title: " Nothing But Thieves " } as Event;
    expect(cardArtist(e)?.name).toBe("Nothing But Thieves");
  });

  it("ignores the title when the concert has participants", () => {
    const e = { ...withParticipants([{ name: "Lorde" }]), category: "concert", title: "Lorde – Tour" } as Event;
    expect(eventArtists(e).map((p) => p.name)).toEqual(["Lorde"]);
  });
});
