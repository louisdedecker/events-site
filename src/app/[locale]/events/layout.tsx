// Layout of /events and /events/<id> (task 014). `modal` is the @modal slot: during a client-side navigation to
// /events/<id> it shows @modal/(.)[id]/page.tsx (the overlay) while `children` keeps showing the list behind it.
// Task 028: <MarksProvider> around both, so a "seen" / thumbs tap in the overlay also shows on the card behind it.
import { MarksProvider } from "@/components/marks/marks-context";

export default function EventsLayout({ children, modal }: LayoutProps<"/[locale]/events">) {
  return (
    <MarksProvider>
      {children}
      {modal}
    </MarksProvider>
  );
}
