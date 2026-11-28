// Layout of /events and /events/<id> (task 00014). `modal` is the @modal slot: during a client-side navigation to
// /events/<id> it shows @modal/(.)[id]/page.tsx (the overlay) while `children` keeps showing the list behind it.
export default function EventsLayout({ children, modal }: LayoutProps<"/[locale]/events">) {
  return (
    <>
      {children}
      {modal}
    </>
  );
}
