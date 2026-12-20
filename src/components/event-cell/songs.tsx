// The songs of the preview, from what findArtistAudio (lib/previews/artist-audio.ts) found for the artist:
// - deezer: Deezer's widget (it sets Deezer's cookies, no consent step)
// - itunes: up to 10 songs with a 30 s clip each, one at a time, + Apple's credits and links
// - youtube: nothing to play here, a link to a YouTube search (also when loading the answer failed)
// `autoPlay`: the first song starts by itself (the site); without it nothing plays before a tap (the chat).
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { YoutubeIcon } from "@/components/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { youtubeSearchUrl, type ArtistAudio } from "@/lib/previews/artist-audio";
import { cn } from "@/lib/utils";
import type { DataAttributes } from "./data-attributes";

export type SongsState = { status: "loading" } | { status: "error" } | { status: "ready"; audio: ArtistAudio };

interface SongsProps {
  artist: string;
  state: SongsState;
  autoPlay?: boolean;
  /** the user started a clip (not the one that plays by itself) */
  onClip?: () => void;
  linkData?: { youtube?: DataAttributes; apple?: DataAttributes };
}

export function Songs({ artist, state, autoPlay = false, onClip, linkData }: SongsProps) {
  const t = useTranslations("preview");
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
          // iframe). The browser allows it because the visitor just tapped and `allow` passes that on to Deezer's page
          src={autoPlay ? `${audio.widgetUrl}?autoplay=1` : audio.widgetUrl}
          className="min-h-[300px] w-full flex-1 rounded"
          allow="autoplay; encrypted-media; clipboard-write"
        />
      )}

      {audio.source === "itunes" && (
        <ItunesSongs songs={audio.songs} autoPlay={autoPlay} onClip={onClip} appleData={linkData?.apple} />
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
  onClip,
  appleData,
}: {
  songs: Extract<ArtistAudio, { source: "itunes" }>["songs"];
  autoPlay: boolean;
  onClip?: () => void;
  appleData?: DataAttributes;
}) {
  const t = useTranslations("preview");
  // the clip playing now: starting another one pauses it (one clip at a time)
  const playing = useRef<HTMLAudioElement | null>(null);
  const autoPlayed = useRef(false); // the first clip started by itself: not something the user did

  function onPlay(e: React.SyntheticEvent<HTMLAudioElement>) {
    if (playing.current && playing.current !== e.currentTarget) playing.current.pause();
    playing.current = e.currentTarget;
    if (e.currentTarget.autoplay && !autoPlayed.current) autoPlayed.current = true;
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
                  is downloaded before the tap. The browser streams Apple's file directly */}
              <audio
                src={s.previewUrl}
                controls
                autoPlay={autoPlay && i === 0}
                preload="none"
                onPlay={onPlay}
                className="mt-1 h-8 w-full"
              />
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
