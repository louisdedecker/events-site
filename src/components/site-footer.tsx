// The bottom bar of every page (task 019): "Connect your AI" (task 027) and "Suggest something" (feature 008)
// (feature 003), then one line with the credits, the app version and when the events were last imported.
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
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-1 px-4 py-4 text-xs text-zinc-500 dark:text-zinc-400 sm:px-6">
        <p>
          <Link href="/connect-ai" data-track="connect-ai" className={link}>
            {t("connectAi")}
          </Link>
          {" · "}
          {/* feature 003 (M1): the public feedback form */}
          <Link href="/feedback" data-track="feedback-link" className={link}>
            {t("feedback")}
          </Link>
        </p>
        <p>
          {t("createdBy")}{" "}
          <a
            href="https://www.linkedin.com/in/louis-de-decker-5b59444/"
            target="_blank"
            rel="noopener noreferrer"
            data-track="footer-linkedin"
            className={link}
          >
            Louis de Decker
          </a>
          {" · "}
          <a
            href="https://www.supertoaster.be/"
            target="_blank"
            rel="noopener noreferrer"
            data-track="footer-supertoaster"
            className={link}
          >
            supertoaster.be
          </a>
          {` · v${APP_VERSION} · `}
          {/* the date comes from PostgreSQL at request time: it streams in, the rest of the footer is static */}
          <Suspense fallback={null}>
            <LastRefresh />
          </Suspense>
        </p>
      </div>
    </footer>
  );
}

async function LastRefresh() {
  // connection(): "this needs the live request". Without it Next would run getLastImport() at build time (when
  // Coolify builds there is no database) and freeze that date into the static page. With it, the date is read at
  // request time, from the cache of the events data (task 033): the import clears it, so it changes with the list.
  await connection();
  const [t, format, at] = await Promise.all([getTranslations("footer"), getFormatter(), getLastImport()]);
  if (!at) return <span>{t("noRefresh")}</span>;
  // e.g. EN "Events updated on 29 November 2026, 14:05" · FR "… le 29 novembre 2026 à 14:05" (Brussels time)
  const date = format.dateTime(at, { dateStyle: "long", timeStyle: "short" });
  return <span>{t("lastRefresh", { date })}</span>;
}
