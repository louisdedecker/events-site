// /<locale>/connect-ai (task 027): how a user (not a developer) adds our MCP server to their AI assistant.
// Static: the texts depend only on the language, so the page is built once per language at `npm run build`.
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { CopyButton } from "@/components/copy-button";

/** The prod MCP endpoint (task 027): the same URL in every language. */
const MCP_URL = "https://bel-events.supertoaster.be/api/mcp";

export async function generateMetadata() {
  const t = await getTranslations("connectAi");
  return { title: t("title") };
}

/** One host = a title and its numbered steps, keys in translations/*.json under connectAi.hosts.<host>. */
const HOSTS = ["claude", "chatgpt", "claudeCode"] as const;
const EXAMPLES = ["jazz", "weekend", "venue"] as const;

export default function ConnectAiPage() {
  const t = useTranslations("connectAi");
  return (
    <main className="mx-auto w-full max-w-2xl space-y-8 px-4 py-10 sm:px-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p>{t("intro")}</p>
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
            {(["step1", "step2", "step3"] as const).map((step) => (
              <li key={step}>
                {/* <code>…</code> in the text: command names, menu paths */}
                {t.rich(`hosts.${host}.${step}`, {
                  code: (chunks) => <code className="rounded bg-zinc-100 px-1 text-sm dark:bg-zinc-800">{chunks}</code>,
                  url: MCP_URL,
                })}
              </li>
            ))}
          </ol>
        </section>
      ))}

      <section className="space-y-2">
        <h2 className="font-semibold">{t("examplesTitle")}</h2>
        <ul className="list-disc space-y-1 pl-5 italic">
          {EXAMPLES.map((ex) => (
            <li key={ex}>{t(`examples.${ex}`)}</li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("note")}</p>
    </main>
  );
}
