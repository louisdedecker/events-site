"use client";
// "Your artists" in the profile (feature 004): two buttons, liked and disliked, that open one list; a big field to paste
// artists into the open list, "Add", then the list itself with a × per artist and "Clear all". The same data as the
// thumbs on the cards. The server cleans the names; its actions render the page again, so `lists` is always what the
// database says.
import { ThumbsDownIcon, ThumbsUpIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useId, useRef, useState, useTransition } from "react";
import { useForgetTaps } from "@/components/marks/marks-context";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import type { Reaction } from "@/lib/marks/types";
import { cn } from "@/lib/utils";
import { YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";
import { addArtistsAction, removeArtistAction } from "./actions";
import { ClearArtists } from "./clear-artists";

type Message = { kind: "added"; count: number } | { kind: "tooMany" | "empty" | "error" };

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

  function add(e: React.FormEvent) {
    e.preventDefault();
    startAdding(async () => {
      try {
        const result = await addArtistsAction(list, text);
        if (result.status !== "ok") return setMessage({ kind: result.status });
        track("your-artists-add", { list, added: result.added }); // how many, never the names
        setText("");
        setMessage({ kind: "added", count: result.added });
      } catch (err) {
        console.error("[your-artists] not added", err);
        setMessage({ kind: "error" }); // the text stays in the field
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
      <form onSubmit={add} className="space-y-2">
        <label htmlFor={`${id}-text`} className="block text-sm text-muted-foreground">
          {t("intro", { list })}
        </label>
        <Textarea
          id={`${id}-text`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={8}
          placeholder={"Angèle\nThe Black Keys\nStromae"}
          autoCapitalize="words"
          autoComplete="off"
          spellCheck={false}
          // max-h: the field grows with what is pasted (field-sizing-content), then scrolls
          className="max-h-96 min-h-48"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={adding || !text.trim()} className="h-11 px-5 sm:h-9">
            {adding ? t("adding") : t("add")}
          </Button>
          <p role="status" className={cn("text-sm", message && message.kind !== "added" && "text-destructive")}>
            {message?.kind === "added" && t("added", { count: message.count })}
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
          {/* one artist per line, only a thin line between them; a long list scrolls */}
          <ul key={list} className="max-h-96 divide-y overflow-y-auto">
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
      <ClearArtists list={list} count={artists.length} onCleared={() => openButton.current?.focus()} />
    </section>
  );
}
