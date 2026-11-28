"use client";
// The ⓘ button + overlay of an event card. A Client Component because it needs a click handler and a ref;
// the content itself (children) is rendered on the server by <EventDetails> and passed in as ready-made markup,
// so no event data or formatting code is sent to the browser as JavaScript.
//
// Uses the native <dialog> element: showModal() gives the backdrop, focus trap, Escape-to-close and
// "the rest of the page is inert" for free, no modal library needed.
import { useRef, type ReactNode } from "react";

export function InfoDialog({ title, children }: { title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        aria-label={`Details of ${title}`}
        className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-zinc-300 text-sm font-semibold text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
      >
        <span aria-hidden="true">i</span>
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        // a click on the backdrop has the <dialog> itself as target (clicks inside hit its children) → close
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        // m-auto: Tailwind's reset sets margin 0 on everything, which would pin the dialog to the top-left corner
        className="m-auto w-[min(42rem,calc(100%-2rem))] max-h-[calc(100%-2rem)] rounded-lg bg-background p-0 text-foreground shadow-xl backdrop:bg-black/60"
      >
        <div className="relative p-5">
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Close"
            className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-zinc-100 text-lg hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
          >
            <span aria-hidden="true">×</span>
          </button>
          {children}
        </div>
      </dialog>
    </>
  );
}
