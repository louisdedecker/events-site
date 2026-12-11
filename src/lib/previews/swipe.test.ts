import { describe, expect, it } from "vitest";
import { swipeDirection } from "./swipe";

// dx / dy: where the finger was lifted minus where it touched the screen (px); a left swipe has a negative dx
describe("swipeDirection", () => {
  it("a left swipe shows the next event, a right swipe the previous one", () => {
    expect(swipeDirection(-120, 5)).toBe("next");
    expect(swipeDirection(120, -5)).toBe("prev");
  });

  it("counts a swipe from 50 px", () => {
    expect(swipeDirection(-50, 0)).toBe("next");
    expect(swipeDirection(50, 0)).toBe("prev");
  });

  it("ignores a gesture that is too short (a tap, a small slip)", () => {
    expect(swipeDirection(0, 0)).toBeNull();
    expect(swipeDirection(-49, 0)).toBeNull();
    expect(swipeDirection(30, 2)).toBeNull();
  });

  it("ignores a mostly vertical gesture: a scroll of the song list, even a crooked one", () => {
    expect(swipeDirection(0, -300)).toBeNull();
    expect(swipeDirection(-60, -200)).toBeNull();
    expect(swipeDirection(80, 150)).toBeNull();
  });

  it("ignores a diagonal gesture: only a clearly horizontal one counts (|dx| ≥ 2 × |dy|)", () => {
    expect(swipeDirection(-100, 100)).toBeNull();
    expect(swipeDirection(100, -51)).toBeNull();
    expect(swipeDirection(100, -50)).toBe("prev");
    expect(swipeDirection(-100, 50)).toBe("next");
  });
});
