// /<locale>/connect-ai/allow (feature 005, M3): "Connect Claude to bel-events?". Our OAuth server sends a logged-in user
// here (consentPage in src/lib/login/auth.ts), with the app's signed request in the address.
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";
import { redirect } from "@/i18n/navigation";
import { readConnectRequest } from "@/lib/login/connect-request";
import { getSession } from "@/lib/login/session";
import { AllowButtons } from "./allow-buttons";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("allowAiApp");
  return { title: t("pageTitle"), robots: { index: false, follow: false } };
}

type Props = PageProps<"/[locale]/connect-ai/allow">;

export default function AllowPage({ searchParams }: Props) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6">
      {/* the request in the address and the session: per request */}
      <Suspense>
        <AllowContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AllowContent({ searchParams }: Pick<Props, "searchParams">) {
  await connection(); // a real visitor, not a prefetch: the request has an expiry date (see src/lib/login/session.ts)
  const request = await readConnectRequest(await searchParams);
  const t = await getTranslations("allowAiApp");
  if (!request || request === "expired") {
    return (
      <>
        <h1 className="mb-2 text-2xl font-semibold">{t("pageTitle")}</h1>
        <p role="alert">{t("expired")}</p>
      </>
    );
  }
  const session = await getSession();
  // logged out since: the login page reads the same signed request
  if (!session) return redirect({ href: `/login?${request.query}`, locale: await getLocale() });

  const { app, site, returnTo } = request;
  const b = (address: React.ReactNode) => <strong className="font-medium">{address}</strong>;
  const box = "space-y-2 rounded-lg border p-4";
  const note = "text-sm text-zinc-600 dark:text-zinc-400";
  return (
    // wrap-anywhere: the app's name and the addresses can be one long word
    <div className="space-y-4 wrap-anywhere">
      <h1 className="text-2xl font-semibold">{t("title", { app })}</h1>
      <p className={note}>{t("account", { email: session.user.email })}</p>
      <section className={box}>
        <h2 className="font-semibold">{t("can", { app })}</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t("canMarks")}</li>
          <li>{t("canArtists")}</li>
          <li>{t("canChange")}</li>
        </ul>
      </section>
      <section className={box}>
        <h2 className="font-semibold">{t("cannot", { app })}</h2>
        <ul className="list-disc pl-5">
          <li>{t("cannotEmail")}</li>
        </ul>
      </section>
      <div className={`space-y-1 ${note}`}>
        <p>{t.rich("site", { address: site, b })}</p>
        <p>{t.rich(returnTo.onThisComputer ? "returnToComputer" : "returnTo", { address: returnTo.address, b })}</p>
        <p>{t("disconnect")}</p>
      </div>
      <AllowButtons query={request.query} />
    </div>
  );
}
