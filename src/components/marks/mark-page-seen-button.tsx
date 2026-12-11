"use client";
// "Mark all events as seen", left of "Next" in the pagination, for a logged-in user (task 028, decision 6).
// - a tap asks first (a small pop-up, native <dialog>): yes → the events of this page are marked seen (except the
//   "interested" ones), saved, the cards gray out at once. With the "new events" filter the seen events leave the
//   list: the page is rendered again, so the next events move up
// - once every event of the page is seen (usePageSeen, the interested ones left out), the button inverts:
//   "Mark all events as not seen", which puts every event of the page back to not seen, after the same question
// - the eye icon shows what a tap does: a closed eye on "Mark all as seen" (the events become seen), an open eye on
//   "Mark all as not seen"
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { markPageSeenAction } from "@/app/[locale]/events/actions";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import type { EventMark } from "@/lib/marks/types";
import { EyeIcon } from "./mark-buttons";
import { usePageSeen } from "./marks-context";

interface Props {
  /** the events of this page, with their mark from the server */
  page: Record<string, EventMark>;
  /** true with the "new events" filter: render the page again, the seen events leave it */
  refresh: boolean;
  className: string;
}

export function MarkPageSeenButton({ page, refresh, className }: Props) {
  const t = useTranslations("markPageSeen");
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const { allSeen, setPageSeen, setPageNotSeen } = usePageSeen(page);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  // what the pop-up asks: fixed when it opens (allSeen flips once "yes" is saved, the question must not change)
  const [asking, setAsking] = useState<"seen" | "notSeen">("seen");

  function ask() {
    setAsking(allSeen ? "notSeen" : "seen");
    setFailed(false);
    dialog.current?.showModal();
  }

  function cancel() {
    if (pending) return; // "yes" was answered and is being saved
    track("mark-page-seen", { to: asking, answer: "cancel" });
  }

  function yes() {
    const seen = asking === "seen";
    track("mark-page-seen", { to: asking, answer: "yes" });
    setFailed(false);
    startTransition(async () => {
      try {
        await markPageSeenAction(Object.keys(page), seen);
      } catch (err) {
        console.error("[marks] page not marked", err);
        setFailed(true);
        return;
      }
      if (seen) setPageSeen(page);
      else setPageNotSeen(Object.keys(page));
      dialog.current?.close();
      if (refresh) {
        router.refresh(); // same URL, rendered again: the seen events are gone (or back), the list moves
        window.scrollTo({ top: 0 });
      }
    });
  }

  return (
    <>
      <button type="button" onClick={ask} className={`${className} inline-flex items-center gap-1.5`}>
        <EyeIcon closed={!allSeen} className="h-4 w-4" />
        {allSeen ? t("notSeen") : t("seen")}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="mark-page-seen-title"
        onCancel={cancel} // Escape (close() below doesn't fire this event)
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          cancel(); // backdrop click = cancel
          e.currentTarget.close();
        }}
        className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-lg bg-background p-5 text-foreground shadow-xl backdrop:bg-black/60"
      >
        <h2 id="mark-page-seen-title" className="mb-2 font-semibold">
          {asking === "seen" ? t("confirmSeen") : t("confirmNotSeen")}
        </h2>
        {asking === "seen" && <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">{t("confirmSeenText")}</p>}
        {failed && <p className="mb-3 text-sm text-red-600">{t("error")}</p>}
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => {
              cancel();
              dialog.current?.close();
            }}
            disabled={pending}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            {t("cancel")}
          </button>
          <button
            type="button"
            onClick={yes}
            disabled={pending}
            autoFocus
            className="rounded bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            {pending ? t("saving") : t("yes")}
          </button>
        </div>
      </dialog>
    </>
  );
}
