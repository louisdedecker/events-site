// /<locale>/login/verify?token=…&redirect=… (task 013): the page the login mail links to.
// Opening it (GET) only shows a "Log in" button; the click (POST, a Server Action) logs in. Some mail scanners
// open every link in a mail before the user does: with a GET that logs in, they would use up the one-time token.
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { VerifyForm } from "./verify-form";

export async function generateMetadata() {
  const t = await getTranslations("login");
  return { title: t("verifyTitle") };
}

export default function VerifyPage() {
  const t = useTranslations("login");
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold">{t("verifyTitle")}</h1>
      <Suspense>
        <VerifyForm />
      </Suspense>
    </main>
  );
}
