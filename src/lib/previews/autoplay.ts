// Autoplay of the artist preview (feature 008, M14–M15; the test on phones: docs/features/008-settings-and-suggestions/notes.md).
// A browser lets a page play sound by itself only right after a tap ("user activation"), and a phone is strict about it:
// - the Deezer widget is Deezer's page in an <iframe>, loaded after the tap: nothing on our side can call play() in
//   it, so on a phone it gets no ?autoplay=1 and waits for a tap (like in the chat)
// - the iTunes clips are our own <audio>: the tap "primes" one audio element (primeAudio below, a silent play()
//   during the tap), which the first clip then uses when the answer arrives (event-cell/songs.tsx)
// On a computer both play by themselves, as before.
import { PHONE_QUERY } from "@/lib/phone";

export type Player = "deezer" | "itunes";
export type Device = "computer" | "phone";

/** Does this player start its first song by itself on this device? (When the page asks for autoplay: the site.) */
export function playsByItself(player: Player, device: Device): boolean {
  if (device === "computer") return true;
  return player === "itunes";
}

/** The device now: a phone's browser (`phone:`, PHONE_QUERY) or not. "computer" outside a browser. */
export function currentDevice(): Device {
  return typeof window !== "undefined" && window.matchMedia(PHONE_QUERY).matches ? "phone" : "computer";
}

/** 0.1 s of silence (WAV, 8 kHz, 8-bit mono: 44-byte header + 802 samples of 128), in the page: no request. */
export const SILENT_AUDIO = `data:audio/wav;base64,UklGRkYDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSIDAACA${"gICA".repeat(267)}`;

/**
 * Call it DURING a tap (in the click / key / swipe handler, before any await): plays silence on `audio` (a new
 * element when null), which unlocks that element for later play() calls, even after the tap (iPhone Safari's rule:
 * one element at a time, unlocked by a play() during a tap). Returns the element to hand to the first iTunes clip.
 */
export function primeAudio(audio: HTMLAudioElement | null): HTMLAudioElement {
  const el = audio ?? new Audio();
  el.src = SILENT_AUDIO;
  // refused (or interrupted by the clip's own src): nothing to do, the clip's player then waits for a tap
  el.play().catch(() => {});
  return el;
}

/**
 * Puts the primed `audio` in `place` as the player of the clip `src` and starts it (from an effect, after the tap).
 * `onPlay(byItself)` at each start: true for the start asked here, false for the user's taps after it (and for the
 * first one when the phone refused anyway: the player then waits for a tap). Returns the clean-up: pause, take out.
 */
export function playPrimed(
  audio: HTMLAudioElement,
  place: HTMLElement,
  src: string,
  className: string,
  onPlay: (byItself: boolean) => void,
): () => void {
  let byItself = true;
  const listener = () => {
    // the next tap primes this element again (silence) before this clip is taken out: not a start of the clip
    if (audio.src === SILENT_AUDIO) return;
    onPlay(byItself);
    byItself = false;
  };
  audio.controls = true;
  audio.className = className;
  audio.src = src;
  place.appendChild(audio);
  audio.addEventListener("play", listener);
  audio.play().catch(() => {
    byItself = false;
  });
  return () => {
    audio.removeEventListener("play", listener);
    audio.pause();
    audio.remove();
  };
}
