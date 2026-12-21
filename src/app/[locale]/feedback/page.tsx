// /<locale>/feedback (feature 003, M1–M10; "Suggest something", feature 008): suggest a venue, a bug fix, or anything else. Open to every visitor.
// The title and intro are static (built per language); the form waits for the session (to prefill the e-mail, M6).
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { getSessionOrNull } from "@/lib/login/session";
import { FeedbackForm } from "./feedback-form";

export async function generateMetadata() {
  const t = await getTranslations("feedback");
  return { title: t("title") };
}

export default function FeedbackPage() {
  const t = useTranslations("feedback");
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:px-6">
      <h1 className="mb-2 text-2xl font-semibold">{t("title")}</h1>
      <p className="mb-6 text-muted-foreground">{t("intro")}</p>
      {/* the empty form shows at once; the logged-in visitor's e-mail fills in when the session is read */}
      <Suspense fallback={<FeedbackForm defaultEmail="" />}>
        <FormWithEmail />
      </Suspense>
    </main>
  );
}

async function FormWithEmail() {
  // a broken session lookup = logged out: the form must stay usable
  const session = await getSessionOrNull("feedback page");
  return <FeedbackForm defaultEmail={session?.user.email ?? ""} />;
}
