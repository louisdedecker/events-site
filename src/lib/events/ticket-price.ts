// The ticket price the card shows (phone feedback, 2026-12-16): "€28" next to the date.
// Venues list several prices per date: AB "Tickets / At the door / Student / Article 27…", Botanique "Bota'Carte /
// Ticket / Day of Show", Trix "Ticket / Ticket age -26 / Social rate", and the arenas (AFAS Dome, Forest National,
// Lotto Arena) only their VIP packages (€200–650), never the normal ticket. The card shows only the normal ticket:
// the price labelled "Ticket", "Tickets" or "Standard". No such price → no price on the card (better than a VIP
// package or a social rate that would look like the price).
import type { Event } from "@/types/events-entities";

const NORMAL_TICKET = /^(tickets?|standard)$/i;

/** The lowest normal ticket price over the event's dates (EUR), undefined when no date has one. */
export function ticketPrice(event: Event): number | undefined {
  const amounts = event.sessions.flatMap((s) =>
    (s.prices ?? []).filter((p) => NORMAL_TICKET.test(p.label.trim()) && p.amount > 0).map((p) => p.amount),
  );
  return amounts.length ? Math.min(...amounts) : undefined;
}
