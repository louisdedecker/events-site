"use client";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Link } from "@/i18n/navigation";
import { primaryButton } from "../login-form";
import { verifyLogin, type VerifyResult } from "./actions";

export function VerifyForm() {
  const t = useTranslations("login");
  const locale = useLocale();
  const params = useSearchParams();
  const token = params.get("token");
  const redirect = params.get("redirect") ?? "";
  // useActionState: runs the Server Action on submit, `pending` is true meanwhile, `result` = what it returned
  const [result, action, pending] = useActionState<VerifyResult>(
    () => verifyLogin(token ?? "", redirect, locale),
    undefined,
  );

  const newLink = (
    <Link href={redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : "/login"} data-track="login-new-link" className="text-sm underline hover:no-underline">
      {t("newLink")}
    </Link>
  );

  if (!token) return <div className="space-y-4"><p>{t("missingToken")}</p>{newLink}</div>;
  if (result?.error) {
    return (
      <div className="space-y-4">
        <p role="alert" className="text-red-600 dark:text-red-400">{t("invalid")}</p>
        {newLink}
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("verifyIntro")}</p>
      <button type="submit" disabled={pending} data-track="login-confirm" className={primaryButton}>
        {pending ? t("verifying") : t("verifyButton")}
      </button>
    </form>
  );
}
