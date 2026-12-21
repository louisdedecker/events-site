// /<locale>/connect-ai (task 027, feature 005): how a user (not a developer) adds our MCP server to their AI assistant,
// what it can do without and with an account, and how to connect and disconnect that account.
// Static: the texts depend only on the language, so the page is built once per language at `npm run build`.
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { CopyButton } from "@/components/copy-button";
import { Link } from "@/i18n/navigation";

/** The prod MCP endpoint (task 027): the same URL in every language. */
const MCP_URL = "https://bel-events.supertoaster.be/api/mcp";

export async function generateMetadata() {
  const t = await getTranslations("connectAi");
  return { title: t("title") };
}

/** One host = a title and its numbered steps, keys in translations/*.json under connectAi.hosts.<host>. */
const HOSTS = ["claude", "chatgpt", "claudeCode"] as const;
const STEPS = ["step1", "step2", "step3"] as const;
/** personal: only works with a connected account, said next to the question */
const EXAMPLES = [
  { key: "jazz", personal: false },
  { key: "venue", personal: false },
  { key: "interested", personal: true },
  { key: "like", personal: true },
] as const;

const box = "space-y-2 rounded-lg border p-4";
const note = "text-sm text-zinc-500 dark:text-zinc-400";

/** <code>…</code> in a text: command names, menu paths, buttons. wrap-anywhere: the address is one long word */
const code = (chunks: React.ReactNode) => (
  <code className="rounded bg-zinc-100 px-1 text-sm wrap-anywhere dark:bg-zinc-800">{chunks}</code>
);

export default function ConnectAiPage() {
  const t = useTranslations("connectAi");
  const profileSection = useTranslations("connectedApps")("title");
  return (
    <main className="mx-auto w-full max-w-2xl space-y-8 px-4 py-10 sm:px-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p>{t("intro")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <section className={box}>
          <h2 className="font-semibold">{t("withoutAccount.title")}</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>{t("withoutAccount.search")}</li>
            <li>{t("withoutAccount.details")}</li>
          </ul>
        </section>
        <section className={box}>
          <h2 className="font-semibold">{t("withAccount.title")}</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>{t("withAccount.marks")}</li>
            <li>{t("withAccount.find")}</li>
            <li>{t("withAccount.change")}</li>
          </ul>
        </section>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">{t("urlTitle")}</h2>
        <div className="flex items-center gap-2">
          <code className="min-w-0 flex-1 overflow-x-auto rounded bg-zinc-100 px-3 py-1.5 text-sm dark:bg-zinc-800">
            {MCP_URL}
          </code>
          <CopyButton text={MCP_URL} />
        </div>
      </section>

      {HOSTS.map((host) => (
        <section key={host} className="space-y-2">
          <h2 className="font-semibold">{t(`hosts.${host}.title`)}</h2>
          <ol className="list-decimal space-y-1 pl-5">
            {STEPS.map((step) => (
              <li key={step}>{t.rich(`hosts.${host}.${step}`, { code, url: MCP_URL })}</li>
            ))}
          </ol>
        </section>
      ))}

      <section className="space-y-2">
        <h2 className="font-semibold">{t("account.title")}</h2>
        <ol className="list-decimal space-y-1 pl-5">
          {STEPS.map((step) => (
            <li key={step}>{t.rich(`account.${step}`, { code })}</li>
          ))}
        </ol>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">{t("examplesTitle")}</h2>
        <ul className="list-disc space-y-1 pl-5">
          {EXAMPLES.map(({ key, personal }) => (
            <li key={key}>
              <span className="italic">{t(`examples.${key}`)}</span>
              {personal && <span className={note}> {t("withYourAccount")}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="font-semibold">{t("disconnect.title")}</h2>
        <p>
          {t.rich("disconnect.text", {
            section: profileSection,
            profile: (chunks) => (
              <Link href="/profile/ai" data-track="connect-ai-profile" className="text-primary underline">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </section>

      <p className={note}>{t("note")}</p>
    </main>
  );
}
