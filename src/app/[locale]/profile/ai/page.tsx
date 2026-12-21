// /<locale>/profile/ai (feature 008, M7): the Connect to AI tab of the settings. The connected AI apps with
// "Disconnect" (feature 005 M25, unchanged), then "Connect another AI app" and the one link to "Connect your AI".
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { getConnectedApps } from "@/lib/login/connected-apps";
import { ConnectedApps } from "../connected-apps";
import { sessionOrLogin } from "../session-or-login";

export default function AiPage({ params }: PageProps<"/[locale]/profile/ai">) {
  const t = useTranslations("profile");
  return (
    <Suspense fallback={<p>{t("loading")}</p>}>
      <Ai params={params} />
    </Suspense>
  );
}

async function Ai({ params }: Pick<PageProps<"/[locale]/profile/ai">, "params">) {
  const { locale } = await params;
  const session = await sessionOrLogin(locale, "/profile/ai");
  const [apps, t] = await Promise.all([getConnectedApps(session.user.id), getTranslations("connectedApps")]);
  // written here, in Belgian time: the browser could be in another time zone
  const day = new Intl.DateTimeFormat(`${locale}-BE`, { dateStyle: "long", timeZone: "Europe/Brussels" });
  return (
    <div className="space-y-8">
      <ConnectedApps
        apps={apps.map(({ id, name, site, connectedAt }) => ({ id, name, site, connectedOn: day.format(connectedAt) }))}
      />
      <section aria-labelledby="connect-another-title" className="space-y-2">
        <h2 id="connect-another-title" className="text-lg font-semibold">
          {t("another")}
        </h2>
        <p>{t("anotherText")}</p>
        <p>
          <Link
            href="/connect-ai"
            data-track="connect-ai-link"
            data-track-place="settings"
            className="font-medium text-primary underline"
          >
            {t("howTo")}
          </Link>
        </p>
      </section>
    </div>
  );
}
