// The swipe of the artist preview on a phone (feature 002, task 5): which way a finger moved, as a pure function so it
// can be unit tested (swipe.test.ts). artist-preview.tsx reads the touch points and calls the same step() as ‹ ›.

/** the shortest horizontal move that counts as a swipe (px) */
export const MIN_SWIPE = 50;

/**
 * `dx` / `dy`: where the finger was lifted minus where it touched the screen (px).
 * A left swipe (dx < 0) shows the next event, a right swipe the previous one. `null`: not a swipe, because the move
 * is too short (a tap) or not clearly horizontal (|dx| < 2 × |dy|: a scroll of the song list, even a crooked one).
 */
export function swipeDirection(dx: number, dy: number): "prev" | "next" | null {
  if (Math.abs(dx) < MIN_SWIPE || Math.abs(dx) < 2 * Math.abs(dy)) return null;
  return dx < 0 ? "next" : "prev";
}
