// /<locale>/profile (task 013, feature 008): the Profile tab of the settings, the logged-in user's e-mail and "Log out".
// The connected AI apps (feature 005) stay here until they get their own tab (feature 008, task 3).
// The old link to a list of artists, /profile?artists=liked|disliked, goes on to the Your artists tab (M5).
// Later: delete my account…
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { redirect } from "@/i18n/navigation";
import { getConnectedApps } from "@/lib/login/connected-apps";
import { oldArtistsLink } from "@/lib/settings-tabs";
import { ConnectedApps } from "./connected-apps";
import { LogoutButton } from "./logout-button";
import { sessionOrLogin } from "./session-or-login";

export default function ProfilePage(props: PageProps<"/[locale]/profile">) {
  const t = useTranslations("profile");
  return (
    <Suspense fallback={<p>{t("loading")}</p>}>
      <Profile {...props} />
    </Suspense>
  );
}

async function Profile({ params, searchParams }: PageProps<"/[locale]/profile">) {
  const [{ locale }, { artists }] = await Promise.all([params, searchParams]);
  const artistsLink = oldArtistsLink(artists);
  if (artistsLink) redirect({ href: artistsLink, locale });

  const [session, t] = await Promise.all([sessionOrLogin(locale, "/profile"), getTranslations("profile")]);
  const apps = await getConnectedApps(session.user.id);
  // written here, in Belgian time: the browser could be in another time zone
  const day = new Intl.DateTimeFormat(`${locale}-BE`, { dateStyle: "long", timeZone: "Europe/Brussels" });
  return (
    <div className="space-y-8">
      <section className="space-y-6">
        <h2 className="text-lg font-semibold">{t("tab.profile")}</h2>
        <p>
          <span className="text-sm text-zinc-500 dark:text-zinc-400">{t("email")}</span>
          <br />
          <span className="font-medium">{session.user.email}</span>
        </p>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-4">
          <p>{t("loggedIn")}</p>
          <LogoutButton />
        </div>
      </section>
      <ConnectedApps
        apps={apps.map(({ id, name, site, connectedAt }) => ({ id, name, site, connectedOn: day.format(connectedAt) }))}
      />
    </div>
  );
}
