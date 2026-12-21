// The songs of the preview, from what findArtistAudio (lib/previews/artist-audio.ts) found for the artist:
// - deezer: Deezer's widget (it sets Deezer's cookies, no consent step)
// - itunes: up to 10 songs with a 30 s clip each, one at a time, + Apple's credits and links
// - youtube: nothing to play here, a link to a YouTube search (also when loading the answer failed)
// `autoPlay`: the first song starts by itself (the site); without it nothing plays before a tap (the chat).
// On a phone only the players that can (feature 008, lib/previews/autoplay.ts): the iTunes clips, through the audio
// element primed during the tap (`primedAudio`); the Deezer widget waits for a tap.
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { YoutubeIcon } from "@/components/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { youtubeSearchUrl, type ArtistAudio } from "@/lib/previews/artist-audio";
import { currentDevice, playPrimed, playsByItself } from "@/lib/previews/autoplay";
import { cn } from "@/lib/utils";
import type { DataAttributes } from "./data-attributes";

export type SongsState = { status: "loading" } | { status: "error" } | { status: "ready"; audio: ArtistAudio };

interface SongsProps {
  artist: string;
  state: SongsState;
  autoPlay?: boolean;
  /** an audio element unlocked during the tap (primeAudio): on a phone the first iTunes clip plays in it */
  primedAudio?: HTMLAudioElement | null;
  /** the user started a clip (not the one that plays by itself) */
  onClip?: () => void;
  linkData?: { youtube?: DataAttributes; apple?: DataAttributes };
}

export function Songs({ artist, state, autoPlay = false, primedAudio = null, onClip, linkData }: SongsProps) {
  const t = useTranslations("preview");
  // read once: <Songs> is shown after a tap (never rendered on the server), and a new event mounts a new one
  const [device] = useState(currentDevice);
  if (state.status === "loading") return <p className="text-zinc-500 dark:text-zinc-400">{t("loading")}</p>;
  if (state.status === "error") {
    return (
      <>
        <p>{t("error")}</p>
        <YoutubeLink href={youtubeSearchUrl(artist)} data={linkData?.youtube} label={t("youtubeSearch", { artist })} />
      </>
    );
  }

  const { audio } = state;
  return (
    <>
      {audio.source === "deezer" && (
        <iframe
          title={t("deezerTitle", { artist: audio.artist })}
          // autoplay=1: plays the first song by itself (2026-12-19; the widget ignores "true"), also after ‹ › (a new
          // iframe). A computer allows it because the visitor just tapped and `allow` passes that on to Deezer's page;
          // a phone doesn't (feature 008, notes.md): there the widget waits for a tap
          src={autoPlay && playsByItself("deezer", device) ? `${audio.widgetUrl}?autoplay=1` : audio.widgetUrl}
          className="min-h-[300px] w-full flex-1 rounded"
          allow="autoplay; encrypted-media; clipboard-write"
        />
      )}

      {audio.source === "itunes" && (
        <ItunesSongs
          songs={audio.songs}
          autoPlay={autoPlay && playsByItself("itunes", device)}
          // a computer plays the <audio autoPlay> as before; a phone needs the element unlocked by the tap
          primedAudio={device === "phone" ? primedAudio : null}
          onClip={onClip}
          appleData={linkData?.apple}
        />
      )}

      {/* no Deezer, no iTunes: the YouTube search is all there is, as a big link. Otherwise YouTube (and Spotify) are
          the icons in the cell's button line (2026-12-16, event-cell.tsx), no "More on YouTube" under the player */}
      {audio.source === "youtube" && (
        <YoutubeLink href={audio.youtubeSearchUrl} data={linkData?.youtube} label={t("youtubeSearch", { artist })} />
      )}
    </>
  );
}

function ItunesSongs({
  songs,
  autoPlay,
  primedAudio,
  onClip,
  appleData,
}: {
  songs: Extract<ArtistAudio, { source: "itunes" }>["songs"];
  autoPlay: boolean;
  primedAudio: HTMLAudioElement | null;
  onClip?: () => void;
  appleData?: DataAttributes;
}) {
  const t = useTranslations("preview");
  // the clip playing now: starting another one pauses it (one clip at a time)
  const playing = useRef<HTMLAudioElement | null>(null);
  const autoPlayed = useRef(false); // the first clip started by itself: not something the user did

  /** a clip starts; `byItself`: our autoplay, not a tap of the user (no onClip) */
  function played(el: HTMLAudioElement, byItself: boolean) {
    if (playing.current && playing.current !== el) playing.current.pause();
    playing.current = el;
    if (byItself && !autoPlayed.current) autoPlayed.current = true;
    else onClip?.();
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {songs.map((s, i) => (
          <li key={s.previewUrl} className="flex items-center gap-3">
            {/* Apple's 100×100 artwork: next/image would need Apple's image domain in next.config.ts */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={s.artwork} alt="" width={50} height={50} loading="lazy" className="h-12 w-12 shrink-0 rounded" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{s.title}</p>
              {/* with autoPlay the first clip plays by itself, like Deezer's first song (2026-12-20); the others: nothing
                  is downloaded before the tap. The browser streams Apple's file directly. On a phone the first clip
                  plays in the element primed by the tap (feature 008) */}
              {autoPlay && i === 0 && primedAudio ? (
                <PrimedClip audio={primedAudio} src={s.previewUrl} onPlay={played} />
              ) : (
                <audio
                  src={s.previewUrl}
                  controls
                  autoPlay={autoPlay && i === 0}
                  preload="none"
                  onPlay={(e) => played(e.currentTarget, e.currentTarget.autoplay)}
                  className={CLIP_CLASS}
                />
              )}
              <a
                href={s.appleMusicUrl}
                target="_blank"
                rel="noopener noreferrer"
                {...appleData}
                className="text-xs text-zinc-500 dark:text-zinc-400 underline hover:text-foreground"
              >
                {t("appleMusic")}
              </a>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">{t("itunesCredit")}</p>
    </>
  );
}

const CLIP_CLASS = "mt-1 h-8 w-full";

/**
 * The first clip on a phone: the <audio> element unlocked during the tap (primeAudio, lib/previews/autoplay.ts) is put
 * here and started, so the clip plays although the answer came after the tap. React doesn't draw this element (it
 * was made before), it only gives it its place: a <span> that the effect fills, and empties when the event changes.
 * Refused anyway: the player stays, paused, and waits for a tap.
 */
function PrimedClip({
  audio,
  src,
  onPlay,
}: {
  audio: HTMLAudioElement;
  src: string;
  onPlay: (el: HTMLAudioElement, byItself: boolean) => void;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const played = useEffectEvent(onPlay);
  useEffect(() => {
    if (!box.current) return;
    return playPrimed(audio, box.current, src, CLIP_CLASS, (byItself) => played(audio, byItself));
  }, [audio, src]);
  return <span ref={box} className="contents" />;
}

function YoutubeLink({ href, data, label }: { href: string; data?: DataAttributes; label: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      {...data}
      // max-sm: on a phone a long artist name wraps inside the button instead of running off the screen
      className={cn(
        buttonVariants({ variant: "outline", size: "lg" }),
        "mt-4 self-start rounded-full px-4 max-sm:h-auto max-sm:min-h-10 max-sm:max-w-full max-sm:py-2 max-sm:whitespace-normal",
      )}
    >
      <YoutubeIcon /> {label} ↗
    </a>
  );
}
