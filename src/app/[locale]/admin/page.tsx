// /<locale>/admin (feature 003, M11–M14, M19, M20): the owner's admin part. English only, no analytics events.
// - ADMIN_PASSWORD not set → 404: answered by the proxy (src/proxy.ts) before this page; notFound() below is a
//   second guard (it can no longer change the status, the page has started, but it shows "not found")
// - no valid admin cookie → the password form; valid → the messages (Task 4 fills them in)
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { isAdmin } from "@/lib/admin/session";
import { env } from "@/lib/env";
import { adminLogout } from "./actions";
import { AdminLoginForm } from "./login-form";

// M20: search engines must not index or follow the admin pages
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminPage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      {/* the cookie and the environment are read per request: inside <Suspense> (Cache Components) */}
      <Suspense>
        <AdminContent />
      </Suspense>
    </main>
  );
}

async function AdminContent() {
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
  return (
    <div className="flex items-center justify-between gap-4">
      <h1 className="text-2xl font-semibold">Messages</h1>
      <form action={adminLogout}>
        <Button type="submit" variant="outline">
          Log out
        </Button>
      </form>
    </div>
  );
}
