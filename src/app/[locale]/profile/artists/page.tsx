// /<locale>/profile/artists (feature 008, M4): the Your artists tab of the settings, feature 004's "Your artists"
// unchanged. ?artists=liked|disliked opens that list (read by <YourArtists>).
import { useTranslations } from "next-intl";
import { Suspense } from "react";
import { getArtistList } from "@/lib/your-artists/artist-lists";
import { sessionOrLogin } from "../session-or-login";
import { YourArtists } from "../your-artists";

export default function ArtistsPage({ params }: PageProps<"/[locale]/profile/artists">) {
  const t = useTranslations("profile");
  return (
    <Suspense fallback={<p>{t("loading")}</p>}>
      <Artists params={params} />
    </Suspense>
  );
}

async function Artists({ params }: Pick<PageProps<"/[locale]/profile/artists">, "params">) {
  const { locale } = await params;
  const session = await sessionOrLogin(locale, "/profile/artists");
  const [like, dislike] = await Promise.all([
    getArtistList(session.user.id, "like"),
    getArtistList(session.user.id, "dislike"),
  ]);
  return <YourArtists lists={{ like, dislike }} />;
}
