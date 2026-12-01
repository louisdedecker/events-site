// /<locale>/login (task 013): e-mail field → "Check your mail". ?redirect=… = where to go after logging in.
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { env } from "@/lib/env";
import { LoginForm } from "./login-form";

export async function generateMetadata() {
  const t = await getTranslations("login");
  return { title: t("title") };
}

export default function LoginPage() {
  const t = useTranslations("login");
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold">{t("title")}</h1>
      {/* task 028: why log in (the mark buttons of logged-out visitors lead here) */}
      <p className="mb-2">{t("why")}</p>
      <p className="mb-6 text-sm text-zinc-600 dark:text-zinc-400">{t("intro")}</p>
      {/* the form reads ?redirect= (request data): inside <Suspense>, the title above stays static */}
      <Suspense>
        <LoginForm defaultEmail={env.devLoginEmail} />
      </Suspense>
    </main>
  );
}
