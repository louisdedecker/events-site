"use client";
// Shown by Next instead of /events when rendering throws (e.g. PostgreSQL is down). Error boundaries are React
// class components under the hood, so this file must be a Client Component. Details stay in the server log.
// The strings come from NextIntlClientProvider in the [locale] layout (task 019).
import { useTranslations } from "next-intl";

export default function EventsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("events");
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      <h1 className="mb-4 text-2xl font-semibold">{t("title")}</h1>
      <p className="mb-4">{t("unavailable")}</p>
      <button onClick={reset} data-track="error-retry" className="rounded bg-zinc-900 px-3 py-1 text-white dark:bg-zinc-100 dark:text-black">
        {t("tryAgain")}
      </button>
    </main>
  );
}
