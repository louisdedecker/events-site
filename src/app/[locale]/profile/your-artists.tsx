"use client";
// "Your artists" in the profile (feature 004): two buttons, liked and disliked, that open one list; a big field to paste
// artists into the open list, "Add", then the list itself with a × per artist and "Clear all". The same data as the
// thumbs on the cards. The server cleans the names; its actions render the page again, so `lists` is always what the
// database says.
import { ThumbsDownIcon, ThumbsUpIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { startTransition, useId, useRef, useState, useTransition } from "react";
import { useForgetTaps } from "@/components/marks/marks-context";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import type { Reaction } from "@/lib/marks/types";
import { cn } from "@/lib/utils";
import type { MoveAnswer } from "@/lib/your-artists/artist-lists";
import { YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";
import { addArtistsAction, removeArtistAction } from "./actions";
import { ClearArtists } from "./clear-artists";
import { MoveArtists } from "./move-artists";

type Message = { kind: "added"; count: number } | { kind: "nothing" | "tooMany" | "empty" | "error" };

/** The two lists: the thumbs of the cards, in their colours (mark-buttons.tsx). */
const LISTS = [
  { list: "like", icon: ThumbsUpIcon, className: "text-blue-600" },
  { list: "dislike", icon: ThumbsDownIcon, className: "text-red-600" },
] as const;

export function YourArtists({ lists }: { lists: Record<Reaction, string[]> }) {
  const t = useTranslations("yourArtists");
  const id = useId();
  // the open list: the one in the URL (?artists=disliked, the events list's link for an empty list), else the last tapped
  const inUrl = useSearchParams().get("artists");
  const [lastTapped, setLastTapped] = useState<Reaction>("like");
  const list: Reaction = inUrl === "liked" ? "like" : inUrl === "disliked" ? "dislike" : lastTapped;
  const artists = lists[list];
  const openButton = useRef<HTMLButtonElement>(null);
  const [text, setText] = useState("");
  const [message, setMessage] = useState<Message | null>(null);
  // pasted artists that are in the other list: the question about them. The names stay while the pop-up closes
  const [asking, setAsking] = useState<{ open: boolean; names: string[] }>({ open: false, names: [] });
  const addButton = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const [adding, startAdding] = useTransition();
  const [removing, startRemoving] = useTransition();
  useForgetTaps(); // a thumb tapped on the events list before: its list shows it, and × here turns the thumb off

  function open(next: Reaction) {
    track("your-artists-list", { list: next });
    setLastTapped(next);
    // the URL follows the tap, without asking the server (Next.js sees it: useSearchParams changes)
    if (inUrl) window.history.replaceState(null, "", `?artists=${next}d`);
    setMessage(null); // it was about the other list; the text in the field stays
  }

  /** `move`: the answer about the artists that are in the other list, none the first time. */
  function add(move?: MoveAnswer) {
    setMessage(null);
    startAdding(async () => {
      try {
        const result = await addArtistsAction(list, text, move);
        if (result.status === "inOtherList") {
          // in a transition: opens once `adding` is over, else its buttons are still off and can't get the focus
          return startTransition(() => setAsking({ open: true, names: result.names }));
        }
        setAsking((a) => ({ ...a, open: false }));
        if (result.status !== "ok") return setMessage({ kind: result.status });
        track("your-artists-add", { list, added: result.added }); // how many, never the names
        setText("");
        // "No" and nothing else to add: "already in your list" would be wrong, they are in the other one
        setMessage(move === "no" && result.added === 0 ? { kind: "nothing" } : { kind: "added", count: result.added });
      } catch (err) {
        console.error("[your-artists] not added", err);
        setMessage({ kind: "error" }); // the text stays in the field, the question stays open
      }
    });
  }

  function remove(name: string) {
    track("your-artists-remove", { list });
    setMessage(null);
    startRemoving(async () => {
      try {
        await removeArtistAction(list, name);
      } catch (err) {
        console.error("[your-artists] not removed", err);
        setMessage({ kind: "error" });
      }
    });
  }

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-4">
      <h2 id={`${id}-title`} className="text-lg font-semibold">
        {t("title")}
      </h2>
      <div role="group" aria-label={t("lists")} className="grid grid-cols-2 gap-2">
        {LISTS.map(({ list: l, icon: Icon, className }) => (
          <Button
            key={l}
            ref={l === list ? openButton : undefined}
            type="button"
            variant={l === list ? "secondary" : "outline"}
            aria-pressed={l === list}
            onClick={() => open(l)}
            disabled={adding} // the names go to the list that was open: its message must not show on the other
            className={cn("h-11", l === list && "ring-2 ring-primary")}
          >
            <Icon aria-hidden="true" className={className} />
            {t(l)}
            <span className="text-muted-foreground tabular-nums">{lists[l].length}</span>
          </Button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        className="space-y-2"
      >
        <label htmlFor={`${id}-text`} className="block text-sm text-muted-foreground">
          {t("intro", { list })}
        </label>
        <Textarea
          id={`${id}-text`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          readOnly={adding} // the question is about the text that was sent
          rows={8}
          placeholder={"Angèle\nThe Black Keys\nStromae"}
          autoCapitalize="words"
          autoComplete="off"
          spellCheck={false}
          // max-h: the field grows with what is pasted (field-sizing-content), then scrolls
          className="max-h-96 min-h-48"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button ref={addButton} type="submit" disabled={adding || !text.trim()} className="h-11 px-5 sm:h-9">
            {adding ? t("adding") : t("add")}
          </Button>
          <p
            ref={status}
            role="status"
            tabIndex={-1} // gets the focus after the question
            className={cn("text-sm outline-none", message && message.kind !== "added" && message.kind !== "nothing" && "text-destructive")}
          >
            {message?.kind === "added" && t("added", { count: message.count })}
            {message?.kind === "nothing" && t("nothingAdded")}
            {message?.kind === "tooMany" && t("tooMany", { max: YOUR_ARTISTS_LIMITS.artists })}
            {message?.kind === "empty" && t("nothingFound")}
            {message?.kind === "error" && t("error")}
          </p>
        </div>
      </form>
      {artists.length > 0 && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">{t("count", { count: artists.length })}</h3>
            <Link
              href={`/events?show=${list}d`} // "liked" / "disliked"
              data-track="your-artists-events"
              data-track-list={list}
              className={cn(buttonVariants({ variant: "outline" }), "h-11 sm:h-8")}
            >
              {t("seeEvents")}
            </Link>
          </div>
          {/* one artist per line, only a thin line between them; a long list scrolls. pr-4: room for the scroll bar,
              which lies over the content on a Mac and a phone (overlay scroll bars), so it never covers the × */}
          <ul key={list} className="max-h-96 divide-y overflow-y-auto pr-4">
            {artists.map((name) => (
              <li key={name} className="flex items-center justify-between gap-2 py-0.5 text-sm">
                <span className="truncate">{name}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => remove(name)}
                  disabled={removing}
                  aria-label={t("remove", { name })}
                  className="shrink-0 rounded-full text-muted-foreground max-sm:size-9"
                >
                  <XIcon aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        </>
      )}
      <MoveArtists
        open={asking.open}
        names={asking.names}
        list={list}
        pending={adding}
        failed={message?.kind === "error"}
        onAnswer={add}
        onCancel={() => {
          setAsking((a) => ({ ...a, open: false }));
          setMessage(null);
        }}
        // added: the field is empty and "Add" is off, so the message gets the focus and is read out
        onClosed={() => (addButton.current?.disabled ? status : addButton).current?.focus()}
      />
      <ClearArtists list={list} count={artists.length} onCleared={() => openButton.current?.focus()} />
    </section>
  );
}
