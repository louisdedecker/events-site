// The login mail (task 013): subject + text + HTML, in the user's language.
import { createTranslator } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { sendMail } from "@/lib/mail";

/** Our own page that the mail links to: it shows a "Log in" button (a mail scanner only opens the link). */
export function verifyPageUrl(baseUrl: string, locale: Locale, token: string, redirect: string): string {
  const url = new URL(`/${locale}/login/verify`, baseUrl);
  url.searchParams.set("token", token);
  url.searchParams.set("redirect", redirect);
  return url.toString();
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function buildLoginMail(locale: Locale, url: string) {
  const messages = (await import(`../../../translations/${locale}.json`)).default;
  const t = createTranslator({ locale, messages, namespace: "loginMail" });
  const subject = t("subject");
  const text = `${t("intro")}\n\n${url}\n\n${t("validity")}`;
  const html = `<!doctype html><html lang="${locale}"><body style="font-family:sans-serif;line-height:1.5">
<p>${escapeHtml(t("intro"))}</p>
<p><a href="${escapeHtml(url)}" style="display:inline-block;padding:10px 18px;background:#18181b;color:#fff;border-radius:6px;text-decoration:none">${escapeHtml(t("button"))}</a></p>
<p style="color:#71717a;font-size:14px">${escapeHtml(t("validity"))}</p>
</body></html>`;
  return { subject, text, html };
}

export async function sendLoginMail(to: string, locale: string | undefined, url: string) {
  const lang: Locale = routing.locales.includes(locale as Locale) ? (locale as Locale) : routing.defaultLocale;
  await sendMail({ to, ...(await buildLoginMail(lang, url)) });
}
