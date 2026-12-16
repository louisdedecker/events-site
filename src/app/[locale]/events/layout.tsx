// Layout of /events (task 014). Task 028: <MarksProvider> around the list, so a "seen" / thumbs tap in the preview
// pop-up also shows on the card behind it. (Until 2026-12-16 it also held the @modal slot of the details overlay,
// removed with the details: what they showed is in docs/backlog.md.)
import { MarksProvider } from "@/components/marks/marks-context";

export default function EventsLayout({ children }: LayoutProps<"/[locale]/events">) {
  return <MarksProvider>{children}</MarksProvider>;
}
