// The bottom bar of every page (task 019): when the events were last imported, "Connect your AI" (task 027),
// credits and the app version.
import { getFormatter, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { getLastImport } from "@/lib/import/last-import";
import { APP_VERSION } from "@/lib/version";

const link = "underline hover:no-underline";

export async function SiteFooter() {
  const t = await getTranslations("footer");
  return (
    <footer className="mt-auto border-t border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-1 px-4 py-4 text-xs text-zinc-500 sm:px-6">
        {/* the date comes from PostgreSQL at request time: it streams in, the rest of the footer is static */}
        <Suspense fallback={<p>&nbsp;</p>}>
          <LastRefresh />
        </Suspense>
        <p>
          <Link href="/connect-ai" className={link}>
            {t("connectAi")}
          </Link>
        </p>
        <p>
          {t("createdBy")}{" "}
          <a href="https://www.linkedin.com/in/louis-de-decker-5b59444/" target="_blank" rel="noopener noreferrer" className={link}>
            Louis de Decker
          </a>
          {" · "}
          <a href="https://www.supertoaster.be/" target="_blank" rel="noopener noreferrer" className={link}>
            supertoaster.be
          </a>
          {` · v${APP_VERSION}`}
        </p>
      </div>
    </footer>
  );
}

async function LastRefresh() {
  // connection(): "this needs the live request". Without it Next would try to run the query once at build time
  // and freeze that date into the static page. With it, the query runs on every request (inside the Suspense).
  await connection();
  const [t, format, at] = await Promise.all([getTranslations("footer"), getFormatter(), getLastImport()]);
  if (!at) return <p>{t("noRefresh")}</p>;
  // e.g. EN "Events updated on 29 November 2026, 14:05" · FR "… le 29 novembre 2026 à 14:05" (Brussels time)
  const date = format.dateTime(at, { dateStyle: "long", timeStyle: "short" });
  return <p>{t("lastRefresh", { date })}</p>;
}
