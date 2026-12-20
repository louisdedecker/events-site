// /<locale>/profile (task 013): the logged-in user's e-mail, "Your artists" (feature 004), the connected AI
// apps (feature 005) and "Log out".
// Later: liked events, delete my account…
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { redirect } from "@/i18n/navigation";
import { getConnectedApps } from "@/lib/login/connected-apps";
import { getSession } from "@/lib/login/session";
import { getArtistList } from "@/lib/your-artists/artist-lists";
import { ConnectedApps } from "./connected-apps";
import { LogoutButton } from "./logout-button";
import { YourArtists } from "./your-artists";

export async function generateMetadata() {
  const t = await getTranslations("profile");
  return { title: t("title") };
}

export default function ProfilePage({ params }: PageProps<"/[locale]/profile">) {
  const t = useTranslations("profile");
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold">{t("title")}</h1>
      <Suspense fallback={<p>{t("loading")}</p>}>
        <Profile params={params} />
      </Suspense>
    </main>
  );
}

async function Profile({ params }: Pick<PageProps<"/[locale]/profile">, "params">) {
  const [{ locale }, session, t] = await Promise.all([params, getSession(), getTranslations("profile")]);
  // not logged in: to the login page, coming back here afterwards
  if (!session) redirect({ href: `/login?redirect=${encodeURIComponent(`/${locale}/profile`)}`, locale });

  const [like, dislike, apps] = await Promise.all([
    getArtistList(session!.user.id, "like"),
    getArtistList(session!.user.id, "dislike"),
    getConnectedApps(session!.user.id),
  ]);
  // written here, in Belgian time: the browser could be in another time zone
  const day = new Intl.DateTimeFormat(`${locale}-BE`, { dateStyle: "long", timeZone: "Europe/Brussels" });
  return (
    <div className="space-y-8">
      <p>
        <span className="text-sm text-zinc-500 dark:text-zinc-400">{t("email")}</span>
        <br />
        <span className="font-medium">{session!.user.email}</span>
      </p>
      <YourArtists lists={{ like, dislike }} />
      <ConnectedApps
        apps={apps.map(({ id, name, site, connectedAt }) => ({ id, name, site, connectedOn: day.format(connectedAt) }))}
      />
      <LogoutButton />
    </div>
  );
}
