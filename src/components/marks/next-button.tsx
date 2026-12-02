"use client";
// "Next →" in the pagination for a logged-in user (task 028, decision 6): every time, a pop-up asks whether to mark
// all the events of this page as seen.
// - yes → saved (except the "interested" events), then the next events. With the "new events" filter the seen
//   events leave the list, so the SAME page is loaded again (page + 1 would skip a page of events)
// - no → page + 1, nothing marked
// Without JavaScript it's the plain link to page + 1 (href), like for logged-out visitors.
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { markPageSeenAction } from "@/app/[locale]/events/actions";
import { Link, useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import type { EventMark } from "@/lib/marks/types";
import { useSetPageSeen } from "./marks-context";

interface Props {
  /** page + 1 */
  href: string;
  /** true with the "new events" filter: after "yes", load the same page again */
  stayOnPage: boolean;
  /** the events of this page, with their mark from the server */
  page: Record<string, EventMark>;
  className: string;
}

export function NextButton({ href, stayOnPage, page, className }: Props) {
  const t = useTranslations("nextPopup");
  const tp = useTranslations("pagination");
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const setPageSeen = useSetPageSeen();
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  function goNext() {
    track("mark-page-seen", { answer: "no" });
    ref.current?.close();
    router.push(href);
  }

  function yes() {
    track("mark-page-seen", { answer: "yes" });
    setFailed(false);
    startTransition(async () => {
      try {
        await markPageSeenAction(Object.keys(page));
      } catch (err) {
        console.error("[marks] page not marked", err);
        setFailed(true);
        return;
      }
      setPageSeen(page);
      ref.current?.close();
      if (stayOnPage) {
        router.refresh(); // same URL, rendered again: the seen events are gone, the next ones move up
        window.scrollTo({ top: 0 });
      } else {
        router.push(href);
      }
    });
  }

  function trackCancel() {
    if (pending) return; // "yes" was answered and is being saved
    track("mark-page-seen", { answer: "cancel" });
  }

  return (
    <>
      <Link
        href={href}
        onClick={(e) => {
          e.preventDefault(); // the link stays for no-JS and "open in a new tab"; a normal click asks first
          setFailed(false);
          ref.current?.showModal();
        }}
        data-track="next"
        className={className}
      >
        {tp("next")}
      </Link>
      <dialog
        ref={ref}
        aria-labelledby="next-popup-title"
        onCancel={trackCancel} // Escape (close() below doesn't fire this event)
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          trackCancel(); // backdrop click = cancel
          e.currentTarget.close();
        }}
        className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-lg bg-background p-5 text-foreground shadow-xl backdrop:bg-black/60"
      >
        <h2 id="next-popup-title" className="mb-2 font-semibold">
          {t("title")}
        </h2>
        <p className="mb-4 text-sm text-zinc-600 dark:text-zinc-400">{t("text")}</p>
        {failed && <p className="mb-3 text-sm text-red-600">{t("error")}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={goNext}
            disabled={pending}
            className="rounded border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            {t("no")}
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
