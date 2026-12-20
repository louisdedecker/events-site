// The swipe of the preview on a phone (feature 002), shared by the site and the chat: the touch handlers for the box that
// listens. Which move counts: swipeDirection (lib/previews/swipe.ts).
import { useRef, type TouchEvent } from "react";
import { PHONE_QUERY } from "@/lib/phone";
import { swipeDirection } from "@/lib/previews/swipe";

export function useSwipe(onSwipe: (direction: "prev" | "next") => void) {
  // Where the finger touched the screen; touchend compares it with where it was lifted. A ref, not state: nothing to
  // re-render. null = no swipe going on (not a phone, two fingers, an audio player)
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(e: TouchEvent) {
      start.current = null;
      // on a phone only (the same query as phone:), checked at touch time: the phone can be turned
      if (e.touches.length !== 1 || !window.matchMedia(PHONE_QUERY).matches) return;
      // dragging an audio player's slider is not a swipe
      if ((e.target as Element).closest("audio, input")) return;
      start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    onTouchEnd(e: TouchEvent) {
      const from = start.current;
      start.current = null;
      if (!from) return;
      const end = e.changedTouches[0];
      const direction = swipeDirection(end.clientX - from.x, end.clientY - from.y);
      if (direction) onSwipe(direction);
    },
    onTouchCancel() {
      start.current = null;
    },
  };
}
