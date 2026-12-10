"use client";
// The card's ▶ Preview button and the preview it opens (task 035, documentation/artist-audio-previews.md).
// A Client Component: state, a ref and a fetch on tap. The card around it stays a Server Component.
//
// Tap → a native <dialog> opens (backdrop, Escape, focus trap, like the event overlay of task 014) and our route
// GET /api/artist-audio answers with one of three sources:
// - deezer: Deezer's widget, after a second tap that accepts Deezer's cookies (GDPR: the iframe sets them)
// - itunes: up to 10 songs with a 30 s clip each, one plays at a time, + Apple's credits and links
// - youtube: nothing to play here, a link to a YouTube search
// The lookup runs in the click handler, not in an effect: nothing is fetched for the cards nobody taps.
//
// The <dialog> stays inside the card's buttons column (data-card-actions): a tap in it doesn't open the event details.
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { youtubeSearchUrl, type ArtistAudio } from "@/lib/previews/artist-audio";

type State = { status: "idle" } | { status: "loading" } | { status: "error" } | { status: "ready"; audio: ArtistAudio };

interface Props {
  /** The artist to preview: the card's headliner / first participant, else the event title. */
  artist: string;
  eventId: string;
  venue: string;
}

export function ArtistPreview({ artist, eventId, venue }: Props) {
  const t = useTranslations("preview");
  const tCard = useTranslations("card");
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<State>({ status: "idle" });
  const [open, setOpen] = useState(false);
  // a tap on "Load the Deezer player" = consent to Deezer's cookies, for the rest of this page
  const [deezerConsent, setDeezerConsent] = useState(false);

  async function load() {
    setState({ status: "loading" });
    try {
      const res = await fetch(`/api/artist-audio?name=${encodeURIComponent(artist)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const audio = (await res.json()) as ArtistAudio;
      setState({ status: "ready", audio });
      track("preview-source", { source: audio.source });
    } catch {
      setState({ status: "error" });
    }
  }

  function onOpen() {
    dialog.current?.showModal();
    setOpen(true);
    // the answer is kept: opening the same preview again doesn't ask the server again (except after an error)
    if (state.status === "idle" || state.status === "error") void load();
  }

  return (
    <>
      <button
        type="button"
        onClick={onOpen}
        aria-label={tCard("previewLabel", { artist })}
        aria-haspopup="dialog"
        data-track="preview"
        data-track-event={eventId}
        data-track-venue={venue}
        className="inline-flex h-9 w-24 items-center justify-center gap-1 rounded-full bg-red-600 text-sm font-medium text-white hover:bg-red-700"
      >
        <span aria-hidden="true">▶</span> {tCard("preview")}
      </button>
      <dialog
        ref={dialog}
        aria-label={t("dialogLabel", { artist })}
        // closing (Escape, ×, backdrop) unmounts the content: the Deezer iframe and the iTunes clip stop playing
        onClose={() => setOpen(false)}
        // a click on the backdrop has the <dialog> itself as target (clicks inside hit its children) → close
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          track("preview-close");
          e.currentTarget.close();
        }}
        className="m-auto max-h-[calc(100%-2rem)] w-[min(32rem,calc(100%-2rem))] overscroll-contain rounded-lg bg-background p-0 text-left text-foreground shadow-xl backdrop:bg-black/60"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 bg-background px-4 pt-3 pb-2">
          <h2 className="truncate font-semibold">{artist}</h2>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            data-track="preview-close"
            aria-label={t("close")}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-lg hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="px-4 pb-4 text-sm">
          {open && (
            <PreviewContent
              artist={artist}
              state={state}
              deezerConsent={deezerConsent}
              onDeezerConsent={() => setDeezerConsent(true)}
            />
          )}
        </div>
      </dialog>
    </>
  );
}

function PreviewContent({
  artist,
  state,
  deezerConsent,
  onDeezerConsent,
}: {
  artist: string;
  state: State;
  deezerConsent: boolean;
  onDeezerConsent: () => void;
}) {
  const t = useTranslations("preview");
  if (state.status === "idle" || state.status === "loading") return <p className="text-zinc-500">{t("loading")}</p>;
  if (state.status === "error") {
    return (
      <>
        <p>{t("error")}</p>
        <YoutubeLink href={youtubeSearchUrl(artist)} source="error" label={t("youtubeSearch", { artist })} />
      </>
    );
  }

  const { audio } = state;
  return (
    <>
      {audio.source === "deezer" &&
        (deezerConsent ? (
          <iframe
            title={t("deezerTitle", { artist: audio.artist })}
            src={audio.widgetUrl}
            className="h-[300px] w-full rounded"
            allow="encrypted-media; clipboard-write"
          />
        ) : (
          <div className="flex flex-col items-start gap-2 rounded bg-zinc-100 p-4 dark:bg-zinc-900">
            <p>{t("deezerConsent")}</p>
            <button
              type="button"
              onClick={onDeezerConsent}
              data-track="deezer-load"
              className="inline-flex h-9 items-center gap-1 rounded-full bg-red-600 px-4 font-medium text-white hover:bg-red-700"
            >
              <span aria-hidden="true">▶</span> {t("deezerLoad")}
            </button>
          </div>
        ))}

      {audio.source === "itunes" && <ItunesSongs songs={audio.songs} />}

      {audio.source === "youtube" && <p>{t("noPreview", { artist })}</p>}

      <YoutubeLink
        href={audio.youtubeSearchUrl}
        source={audio.source}
        label={audio.source === "youtube" ? t("youtubeSearch", { artist }) : t("youtubeMore")}
      />
    </>
  );
}

function ItunesSongs({ songs }: { songs: Extract<ArtistAudio, { source: "itunes" }>["songs"] }) {
  const t = useTranslations("preview");
  // the clip playing now: starting another one pauses it (one clip at a time)
  const playing = useRef<HTMLAudioElement | null>(null);

  function onPlay(e: React.SyntheticEvent<HTMLAudioElement>) {
    if (playing.current && playing.current !== e.currentTarget) playing.current.pause();
    playing.current = e.currentTarget;
    track("preview-clip");
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {songs.map((s) => (
          <li key={s.previewUrl} className="flex items-center gap-3">
            {/* Apple's 100×100 artwork: next/image would need Apple's image domain in next.config.ts */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.artwork} alt="" width={50} height={50} loading="lazy" className="h-12 w-12 shrink-0 rounded" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{s.title}</p>
              {/* no autoplay, nothing downloaded before the tap: the browser streams Apple's file directly */}
              <audio src={s.previewUrl} controls preload="none" onPlay={onPlay} className="mt-1 h-8 w-full" />
              <a
                href={s.appleMusicUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-track="apple-music-link"
                className="text-xs text-zinc-500 underline hover:text-foreground"
              >
                {t("appleMusic")}
              </a>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-zinc-500">{t("itunesCredit")}</p>
    </>
  );
}

function YoutubeLink({ href, source, label }: { href: string; source: string; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-track="youtube-link"
      data-track-source={source}
      className="mt-4 inline-flex h-9 items-center rounded-full border border-zinc-300 px-4 font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900"
    >
      {label} ↗
    </a>
  );
}
