// GET /events/<id> on a direct visit or refresh (task 00014): the event's details as a normal page.
// From the list, the same URL is intercepted and shown as an overlay instead (@modal/(.)[id]/page.tsx).
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventDetails } from "@/components/event-details";
import { detailParams } from "@/lib/events/detail-params";
import { getEvent } from "@/lib/events/get-events";

export default function EventPage({ params, searchParams }: PageProps<"/events/[id]">) {
  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <Link href="/events" className="mb-4 inline-block text-sm underline hover:no-underline">
        ← All events
      </Link>
      {/* params/searchParams are request data: with Cache Components they must be read inside <Suspense> */}
      <Suspense fallback={<p>Loading event…</p>}>
        <EventContent params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function EventContent({ params, searchParams }: Pick<PageProps<"/events/[id]">, "params" | "searchParams">) {
  const { id, language } = await detailParams(params, searchParams);
  const event = await getEvent(id, language);
  if (!event) notFound();
  return <EventDetails event={event} language={language} />;
}
