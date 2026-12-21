import { describe, expect, it } from "vitest";
import { playPrimed, playsByItself, primeAudio, SILENT_AUDIO } from "./autoplay";

// feature 008 (M15): on a computer every player starts its first song by itself; on a phone only the ones that can
describe("playsByItself", () => {
  it("on a computer: the Deezer widget and the iTunes clips both start by themselves", () => {
    expect(playsByItself("deezer", "computer")).toBe(true);
    expect(playsByItself("itunes", "computer")).toBe(true);
  });

  it("on a phone: the iTunes clips start (from the tap, primed audio), the Deezer widget waits for a tap", () => {
    expect(playsByItself("itunes", "phone")).toBe(true);
    expect(playsByItself("deezer", "phone")).toBe(false);
  });
});

describe("SILENT_AUDIO", () => {
  it("is a short WAV file in a data: URL (no request, nothing to hear)", () => {
    expect(SILENT_AUDIO).toMatch(/^data:audio\/wav;base64,/);
    const bytes = Buffer.from(SILENT_AUDIO.split(",")[1], "base64");
    expect(bytes.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(bytes.subarray(8, 12).toString("ascii")).toBe("WAVE");
    // every sample after the 44-byte header is silence (8-bit PCM: 128)
    expect([...bytes.subarray(44)].every((b) => b === 128)).toBe(true);
  });
});

// a stand-in for an <audio> element (the tests run without a browser): play() fires "play", or is refused
function fakeAudio(refuse = false) {
  const target = new EventTarget();
  const audio = Object.assign(target, {
    src: "",
    controls: false,
    className: "",
    paused: true,
    removed: false,
    play() {
      if (refuse) return Promise.reject(new DOMException("not allowed", "NotAllowedError"));
      audio.paused = false;
      target.dispatchEvent(new Event("play"));
      return Promise.resolve();
    },
    pause() {
      audio.paused = true;
    },
    remove() {
      audio.removed = true;
    },
  });
  return audio;
}
const place = (added: unknown[]) => ({ appendChild: (el: unknown) => added.push(el) });
const CLIP = "https://audio-ssl.itunes.apple.com/clip.m4a";

describe("primeAudio", () => {
  it("plays silence on the element (a new one when there is none) and returns it", () => {
    const audio = fakeAudio();
    expect(primeAudio(audio as unknown as HTMLAudioElement)).toBe(audio);
    expect(audio.src).toBe(SILENT_AUDIO);
    expect(audio.paused).toBe(false);
  });
});

describe("playPrimed", () => {
  it("puts the element in its place as the clip's player and starts it: that start is by itself", () => {
    const audio = fakeAudio();
    const added: unknown[] = [];
    const starts: boolean[] = [];
    playPrimed(audio as unknown as HTMLAudioElement, place(added) as unknown as HTMLElement, CLIP, "c", (b) =>
      starts.push(b),
    );
    expect(added).toEqual([audio]);
    expect(audio).toMatchObject({ src: CLIP, controls: true, className: "c", paused: false });
    expect(starts).toEqual([true]);
  });

  it("the user's starts after it are not by itself (they count as preview-clip)", () => {
    const audio = fakeAudio();
    const starts: boolean[] = [];
    playPrimed(audio as unknown as HTMLAudioElement, place([]) as unknown as HTMLElement, CLIP, "c", (b) =>
      starts.push(b),
    );
    void audio.play();
    expect(starts).toEqual([true, false]);
  });

  it("refused by the phone: the first start is the user's tap", async () => {
    const audio = fakeAudio(true);
    const starts: boolean[] = [];
    playPrimed(audio as unknown as HTMLAudioElement, place([]) as unknown as HTMLElement, CLIP, "c", (b) =>
      starts.push(b),
    );
    await Promise.resolve(); // the refusal arrives
    audio.dispatchEvent(new Event("play")); // the user taps the player
    expect(starts).toEqual([false]);
  });

  it("priming again for the next event is not a start of this clip; the clean-up pauses and takes it out", () => {
    const audio = fakeAudio();
    const starts: boolean[] = [];
    const el = audio as unknown as HTMLAudioElement;
    const cleanUp = playPrimed(el, place([]) as unknown as HTMLElement, CLIP, "c", (b) => starts.push(b));
    primeAudio(audio as unknown as HTMLAudioElement);
    cleanUp();
    void audio.play(); // after the clean-up: nobody listens
    expect(starts).toEqual([true]);
    expect(audio.removed).toBe(true);
  });
});
