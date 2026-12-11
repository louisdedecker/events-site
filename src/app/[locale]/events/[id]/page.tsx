// GET /<locale>/events/<id> on a direct visit or refresh (task 014): the event's details as a normal page.
// From the list, the same URL is intercepted and shown as an overlay instead (@modal/(.)[id]/page.tsx).
import { useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventDetails } from "@/components/event-details";
import { MarksOwner } from "@/components/marks/marks-context";
import { Link } from "@/i18n/navigation";
import { detailParams } from "@/lib/events/detail-params";
import { getEvent } from "@/lib/events/get-events";
import { getViewer } from "@/lib/marks/viewer";

export default function EventPage({ params }: PageProps<"/[locale]/events/[id]">) {
  const t = useTranslations("details");
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
      {/* the i18n Link adds the language: "/events" → "/fr/events" */}
      <Link href="/events" data-track="details-back" className="mb-4 inline-block text-sm underline hover:no-underline">
        {t("back")}
      </Link>
      {/* params are request data: with Cache Components they must be read inside <Suspense> */}
      <Suspense fallback={<p>{t("loading")}</p>}>
        <EventContent params={params} />
      </Suspense>
    </main>
  );
}

async function EventContent({ params }: Pick<PageProps<"/[locale]/events/[id]">, "params">) {
  const { id, language } = await detailParams(params);
  // task 028: the visitor's marks, for the "seen" / "interested" / thumbs buttons
  const [event, { loggedIn, userId, marks }] = await Promise.all([getEvent(id, language), getViewer()]);
  if (!event) notFound();
  return (
    <>
      <MarksOwner userId={userId} />
      <EventDetails event={event} language={language} loggedIn={loggedIn} marks={marks} />
    </>
  );
}
