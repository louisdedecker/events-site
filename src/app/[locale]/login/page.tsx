// /<locale>/login (task 013): e-mail field → "Check your mail". ?redirect=… = where to go after logging in.
// Also where our OAuth server sends a logged-out user who connects an AI app (feature 005, M2), with the app's signed
// request in the address: the page then names the app.
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { Suspense } from "react";
import { env } from "@/lib/env";
import { readConnectRequest } from "@/lib/login/connect-request";
import { LoginForm } from "./login-form";

export async function generateMetadata() {
  const t = await getTranslations("login");
  return { title: t("title") };
}

export default function LoginPage({ searchParams }: PageProps<"/[locale]/login">) {
  const t = useTranslations("login");
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold">{t("title")}</h1>
      {/* the rest depends on the address (request data): inside <Suspense>, the title above stays static */}
      <Suspense>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginContent({ searchParams }: Pick<PageProps<"/[locale]/login">, "searchParams">) {
  await connection(); // a real visitor, not a prefetch: the request has an expiry date (see src/lib/login/session.ts)
  const request = await readConnectRequest(await searchParams);
  const t = await getTranslations();
  if (request === "expired") return <p role="alert">{t("allowAiApp.expired")}</p>;
  return (
    <>
      {request ? (
        <p className="mb-2 wrap-anywhere">
          {t.rich("login.connect", { app: request.app, b: (name) => <strong>{name}</strong> })}
        </p>
      ) : (
        // task 028: why log in (the mark buttons of logged-out visitors lead here)
        <p className="mb-2">{t("login.why")}</p>
      )}
      <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">{t("login.intro")}</p>
      <LoginForm
        defaultEmail={env.devLoginEmail}
        connect={request ? { app: request.app, again: request.again } : undefined}
      />
    </>
  );
}
