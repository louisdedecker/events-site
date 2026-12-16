// The YouTube and Spotify logos of the preview (2026-12-16): each one a search for the artist the preview plays, in a
// new tab (Spotify's opens its app when it is installed). On a phone they sit in the preview card's button line
// (event-card.tsx), on a computer in a bar under the card (artist-preview.tsx). 36px tall, like the Event link.
import { useTranslations } from "next-intl";
import { SpotifyIcon, YoutubeIcon } from "@/components/brand-icons";
import { spotifySearchUrl, youtubeSearchUrl } from "@/lib/previews/artist-audio";
import { cn } from "@/lib/utils";

const link = "inline-flex h-9 shrink-0 items-center justify-center rounded-full hover:opacity-80";

export function MusicLinks({ artist, place, className }: { artist: string; place: "card" | "bar"; className?: string }) {
  const t = useTranslations("card");
  return (
    <span className={cn("flex items-center gap-4", className)}>
      <a
        href={youtubeSearchUrl(artist)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("youtubeLabel", { artist })}
        title={t("youtubeLabel", { artist })}
        data-track="youtube-link"
        data-track-source={place}
        className={link}
      >
        <YoutubeIcon className="h-9 w-auto" />
      </a>
      <a
        href={spotifySearchUrl(artist)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={t("spotifyLabel", { artist })}
        title={t("spotifyLabel", { artist })}
        data-track="spotify-link"
        data-track-place={place}
        className={link}
      >
        <SpotifyIcon className="size-9" />
      </a>
    </span>
  );
}
