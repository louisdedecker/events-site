"use client";
// "Copy" next to a text the user must paste somewhere else (the MCP URL on /connect-ai, task 027).
// A Client Component: the clipboard is a browser API (navigator.clipboard), it doesn't exist on the server.
import { useTranslations } from "next-intl";
import { useState } from "react";
import { headerButton } from "@/components/login-button";

export function CopyButton({ text }: { text: string }) {
  const t = useTranslations("connectAi");
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      data-track="connect-ai-copy"
      className={`${headerButton} shrink-0`}
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000); // back to "Copy" after 2 s
      }}
    >
      {copied ? t("copied") : t("copy")}
    </button>
  );
}
