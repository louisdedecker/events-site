// /events/<id> reached by tapping ⓘ in the list (task 00014): "(.)" intercepts the [id] route of the same level
// and shows it in the @modal slot, above the list. The overlay opens at once; the details stream in from PostgreSQL.
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventDetails } from "@/components/event-details";
import { EventModal } from "@/components/event-modal";
import { detailParams } from "@/lib/events/detail-params";
import { getEvent } from "@/lib/events/get-events";

export default function EventModalPage({ params, searchParams }: PageProps<"/events/[id]">) {
  return (
    <EventModal>
      <Suspense fallback={<p className="py-8 text-center text-zinc-500">Loading…</p>}>
        <ModalContent params={params} searchParams={searchParams} />
      </Suspense>
    </EventModal>
  );
}

async function ModalContent({ params, searchParams }: Pick<PageProps<"/events/[id]">, "params" | "searchParams">) {
  const { id, language } = await detailParams(params, searchParams);
  const event = await getEvent(id, language);
  if (!event) notFound();
  return <EventDetails event={event} language={language} />;
}
