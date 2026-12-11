"use client";
// The overlay around an event's details (task 014). A Client Component: it needs a ref, an effect and the router.
// The content (children) is rendered on the server and passed in.
//
// Native <dialog> + showModal(): backdrop, focus trap, Escape and an inert page behind it, no library.
// Every way to close it (Escape, ×, backdrop click) ends in the dialog's "close" event → router.back(),
// so the URL goes from /events/<id> back to /events?… and the @modal slot renders nothing again.
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { track } from "@/lib/analytics";

export function EventModal({ children }: { children: ReactNode }) {
  const t = useTranslations("details");
  const ref = useRef<HTMLDialogElement>(null);
  const hidden = useRef(false); // true while React keeps this route alive but hidden (see the effect)
  const router = useRouter();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    hidden.current = false;
    if (!dialog.open) dialog.showModal();
    // Cleanup runs when the route is left by the browser's Back button. With Cache Components, Next.js doesn't
    // unmount the previous route, it hides it (React <Activity>): an open modal <dialog> would stay in the "top
    // layer" and keep the list behind it inert. So close it here, flagged so onClose doesn't go back a second time.
    return () => {
      hidden.current = true;
      dialog.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={t("dialogLabel")}
      // the "close" event is async: when the cleanup's close() is followed by a showModal() before it fires
      // (dev Strict Mode runs effects twice, or the route is shown again), the dialog is open again → ignore it
      onClose={(e) => !hidden.current && !e.currentTarget.open && router.back()}
      // a click on the backdrop has the <dialog> itself as target (clicks inside hit its children) → close
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        track("details-close");
        e.currentTarget.close();
      }}
      // m-auto: Tailwind's reset sets margin 0 on everything, which would pin the dialog to the top-left corner
      // overscroll-contain: when the details are scrolled to their end, the scroll stops there instead of "chaining"
      // to the list behind (task 018). The page itself is locked too, see `html:has(dialog[open])` in globals.css.
      // max-sm: on a phone (below 640 px) the dialog fills the whole screen: no margin, no rounded corners, the full
      // height of the visible screen (dvh: without the browser's address bar); max-w/max-h-none drop the browser's
      // own limits on a <dialog> (feature 002, task 3). From 640 px: the centred box as before.
      className="m-auto max-h-[calc(100%-2rem)] w-[min(42rem,calc(100%-2rem))] overscroll-contain rounded-lg bg-background p-0 text-foreground shadow-xl backdrop:bg-black/60 max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:w-full max-sm:max-w-none max-sm:rounded-none"
    >
      {/* the × gets its own row above the content (task 018): it no longer covers the image. sticky: the row
          stays at the top of the dialog while the details scroll under it, so × is always reachable */}
      <div className="sticky top-0 z-10 flex justify-end bg-background px-3 pt-3 pb-2">
        <Button
          type="button"
          variant="secondary"
          size="icon"
          onClick={() => ref.current?.close()}
          data-track="details-close"
          aria-label={t("close")}
          className="rounded-full"
        >
          <XIcon aria-hidden="true" />
        </Button>
      </div>
      <div className="px-5 pb-5">{children}</div>
    </dialog>
  );
}
