"use client";
// Shown by Next instead of /events when rendering throws (e.g. PostgreSQL is down). Error boundaries are React
// class components under the hood, so this file must be a Client Component. Details stay in the server log.

export default function EventsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <h1 className="mb-4 text-2xl font-semibold">Events</h1>
      <p className="mb-4">Events are unavailable right now, try again later.</p>
      <button onClick={reset} className="rounded bg-zinc-900 px-3 py-1 text-white dark:bg-zinc-100 dark:text-black">
        Try again
      </button>
    </main>
  );
}
