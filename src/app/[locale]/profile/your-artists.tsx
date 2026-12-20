"use client";
// "Your artists" in the profile (feature 004): a big field to paste a list of artists, "Add", then the list itself
// with a × per artist. The server cleans the names and answers with the new list.
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, useTransition } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { YOUR_ARTISTS_LIMITS } from "@/lib/your-artists/names";
import { addArtistsAction, removeArtistAction } from "./actions";

type Message = { kind: "added"; count: number } | { kind: "tooMany" | "empty" | "error" };

export function YourArtists({ initial }: { initial: string[] }) {
  const t = useTranslations("yourArtists");
  const id = useId();
  const [artists, setArtists] = useState(initial);
  const [text, setText] = useState("");
  const [message, setMessage] = useState<Message | null>(null);
  const [adding, startAdding] = useTransition();
  const [removing, startRemoving] = useTransition();

  function add(e: React.FormEvent) {
    e.preventDefault();
    startAdding(async () => {
      try {
        const result = await addArtistsAction(text);
        if (result.status !== "ok") return setMessage({ kind: result.status });
        track("your-artists-add", { added: result.added }); // how many, never the names
        setArtists(result.artists);
        setText("");
        setMessage({ kind: "added", count: result.added });
      } catch (err) {
        console.error("[your-artists] not added", err);
        setMessage({ kind: "error" }); // the text stays in the field
      }
    });
  }

  function remove(name: string) {
    track("your-artists-remove");
    setMessage(null);
    startRemoving(async () => {
      try {
        setArtists(await removeArtistAction(name));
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
      <form onSubmit={add} className="space-y-2">
        <label htmlFor={`${id}-text`} className="block text-sm text-muted-foreground">
          {t("intro")}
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
              href="/events?show=your-artists"
              data-track="your-artists-events"
              className={cn(buttonVariants({ variant: "outline" }), "h-11 sm:h-8")}
            >
              {t("seeEvents")}
            </Link>
          </div>
          {/* one artist per line, only a thin line between them; a long list scrolls */}
          <ul className="max-h-96 divide-y overflow-y-auto">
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
    </section>
  );
}
