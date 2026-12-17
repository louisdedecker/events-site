// /<locale>/admin (feature 003, M11–M20): the owner's admin part. English only, no analytics events.
// - ADMIN_PASSWORD not set → 404: answered by the proxy (src/proxy.ts) before this page; notFound() below is a
//   second guard (it can no longer change the status, the page has started, but it shows "not found")
// - no valid admin cookie → the password form; valid → the messages, newest first, with the filters of the URL
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { parseAdminFilters } from "@/lib/admin/filters";
import { isAdmin } from "@/lib/admin/session";
import { env } from "@/lib/env";
import { countNewFeedbackMessages, listFeedbackMessages, type FeedbackMessage } from "@/lib/feedback/messages";
import { cn } from "@/lib/utils";
import { adminLogout } from "./actions";
import { AdminFiltersBar } from "./admin-filters";
import { STATUS_LABELS, TYPE_LABELS } from "./labels";
import { AdminLoginForm } from "./login-form";
import { MessageActions } from "./message-actions";

// M20: search engines must not index or follow the admin pages
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminPage({ searchParams }: PageProps<"/[locale]/admin">) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      {/* the cookie, the environment and the URL's filters are read per request: inside <Suspense> (Cache Components) */}
      <Suspense>
        <AdminContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AdminContent({ searchParams }: { searchParams: PageProps<"/[locale]/admin">["searchParams"] }) {
  await connection();
  if (!env.adminPassword) notFound();
  if (!(await isAdmin())) {
    return (
      <div className="mx-auto max-w-sm">
        <h1 className="mb-6 text-2xl font-semibold">Admin</h1>
        <AdminLoginForm />
      </div>
    );
  }
  const filters = parseAdminFilters(await searchParams);
  const [messages, newCount] = await Promise.all([listFeedbackMessages(filters), countNewFeedbackMessages()]);
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Messages · {newCount} new</h1>
        <form action={adminLogout}>
          <Button type="submit" variant="outline">
            Log out
          </Button>
        </form>
      </div>
      <AdminFiltersBar filters={filters} />
      {messages.length === 0 ? (
        <p className="text-muted-foreground">No messages.</p>
      ) : (
        <ul className="space-y-4">
          {messages.map((m) => (
            <li key={m.id}>
              <MessageBlock message={m} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The messages are sent from Belgium: show Brussels time, whatever the server's zone. "17 Dec 2026, 14:05" */
const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Brussels",
});

/** One message with every field of M15. Visitors' text is shown as text (React escapes it), never as HTML. */
function MessageBlock({ message: m }: { message: FeedbackMessage }) {
  const venue = [m.venueName, m.venueCity].filter(Boolean).join(" — ");
  // stored with http(s):// by the form's checks; checked again so a link can never be "javascript:…"
  const website = m.venueWebsite && /^https?:\/\//i.test(m.venueWebsite) ? m.venueWebsite : null;
  return (
    <article className="space-y-3 rounded-lg border p-4">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="font-medium">{TYPE_LABELS[m.type]}</span>
        <span aria-hidden="true">·</span>
        <span
          className={cn(
            "rounded px-1.5 py-0.5 text-xs font-semibold uppercase",
            m.status === "new" ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}
        >
          {STATUS_LABELS[m.status]}
        </span>
        <span aria-hidden="true">·</span>
        <time dateTime={m.createdAt.toISOString()} className="text-muted-foreground">
          {dateTime.format(m.createdAt)}
        </time>
      </p>
      {m.type === "venue" && (
        <p className="break-words">
          {venue}
          {m.venueWebsite && venue && " — "}
          {website ? (
            <a href={website} target="_blank" rel="noopener noreferrer" className="text-primary underline">
              {website}
            </a>
          ) : (
            m.venueWebsite
          )}
        </p>
      )}
      {m.message && <p className="break-words whitespace-pre-line">{m.message}</p>}
      <p className="flex flex-wrap gap-x-2 gap-y-1 text-sm text-muted-foreground">
        {m.email ? (
          <a href={`mailto:${m.email}`} className="text-primary underline">
            {m.email}
          </a>
        ) : (
          <span>no e-mail</span>
        )}
        <span aria-hidden="true">·</span>
        <span>{m.language.toUpperCase()}</span>
        <span aria-hidden="true">·</span>
        <span>{m.userId ? "logged in" : "not logged in"}</span>
        {m.userAgent && (
          <>
            <span aria-hidden="true">·</span>
            <span className="break-all">{m.userAgent}</span>
          </>
        )}
      </p>
      <MessageActions id={m.id} status={m.status} />
    </article>
  );
}
