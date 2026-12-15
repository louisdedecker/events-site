// /<locale>/events/<id> reached by tapping ⓘ in the list (task 014): "(.)" intercepts the [id] route of the same
// level and shows it in the @modal slot, above the list. The overlay opens at once; the details stream in from PostgreSQL.
import { useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { EventDetails } from "@/components/event-details";
import { MarksOwner } from "@/components/marks/marks-context";
import { EventModal } from "@/components/event-modal";
import { detailParams } from "@/lib/events/detail-params";
import { getEvent } from "@/lib/events/get-events";
import { getViewer } from "@/lib/marks/viewer";

export default function EventModalPage({ params }: PageProps<"/[locale]/events/[id]">) {
  const t = useTranslations("details");
  return (
    <EventModal>
      <Suspense fallback={<p className="py-8 text-center text-zinc-500 dark:text-zinc-400">{t("loadingShort")}</p>}>
        <ModalContent params={params} />
      </Suspense>
    </EventModal>
  );
}

async function ModalContent({ params }: Pick<PageProps<"/[locale]/events/[id]">, "params">) {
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
