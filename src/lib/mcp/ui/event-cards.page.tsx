// The event cards page (task 031, feature 005; MCP Apps): runs in the BROWSER, inside the AI app's sandboxed iframe
// (claude.ai, Claude Desktop, ChatGPT…), not in Next.js. `npm run mcp:ui` (scripts/build-mcp-ui.mjs) bundles it into one
// HTML string, `event-cards.generated.ts`, that the MCP route serves as the resource ui://bel-events/event-cards.html.
//
// This file is the link with the AI app: it receives the tool's result, the theme and the font, and passes on the calls of
// our tools and the links. The state is in cards-store.ts, what you see in event-cards.tsx.
import { App, applyDocumentTheme, applyHostFonts, applyHostStyleVariables, type McpUiHostContext } from "@modelcontextprotocol/ext-apps";
import { NextIntlClientProvider, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
// by name: esbuild then leaves the rest of the site's texts out of the page
import * as en from "../../../../translations/en.json";
import * as fr from "../../../../translations/fr.json";
import * as nl from "../../../../translations/nl.json";
import { createCardsStore, type CardsAnswer } from "./cards-store";
import { EventCards } from "./event-cards";

const MESSAGES = {
  en: { card: en.card, marks: en.marks, categories: en.categories, yourArtists: en.yourArtists, chatCards: en.chatCards, preview: en.preview },
  fr: { card: fr.card, marks: fr.marks, categories: fr.categories, yourArtists: fr.yourArtists, chatCards: fr.chatCards, preview: fr.preview },
  nl: { card: nl.card, marks: nl.marks, categories: nl.categories, yourArtists: nl.yourArtists, chatCards: nl.chatCards, preview: nl.preview },
};
type Language = keyof typeof MESSAGES;

const app = new App({ name: "bel-events cards", version: "2.0.0" });
const root = createRoot(document.getElementById("root")!);

function draw(language: Language, content: ReactNode) {
  document.documentElement.lang = language;
  root.render(
    <NextIntlClientProvider locale={language} messages={MESSAGES[language]} timeZone="Europe/Brussels">
      {content}
    </NextIntlClientProvider>,
  );
}

// ---- what the AI app sends ----
app.ontoolinput = ({ arguments: args }) => {
  const asked = String(args?.language);
  const language = asked in MESSAGES ? (asked as Language) : "en"; // the tools' default
  draw(language, <Loading />);
};
app.ontoolresult = (result) => {
  const answer = result.structuredContent as CardsAnswer | undefined;
  // an error: the model explains it in its answer. No `ui`: an answer from before this page (an old conversation)
  if (result.isError || !answer?.ui) return root.render(null);
  const store = createCardsStore(answer, (name, args) => app.callServerTool({ name, arguments: args }));
  blockSongs = store.blockSongs;
  // the key: a new result starts from nothing
  draw(store.language, <EventCards key={crypto.randomUUID()} store={store} />);
};
// M22: the AI app's security rules can refuse Deezer's player or Apple's clips, whatever our resource asks for
let blockSongs = () => {};
document.addEventListener("securitypolicyviolation", ({ effectiveDirective }) => {
  if (effectiveDirective === "frame-src" || effectiveDirective === "media-src") blockSongs();
});
app.ontoolcancelled = () => root.render(null);

function applyContext(context: McpUiHostContext | undefined) {
  if (context?.theme) applyDocumentTheme(context.theme); // <html data-theme="dark">, what the site's `dark:` looks at
  if (context?.styles?.variables) applyHostStyleVariables(context.styles.variables); // the font (event-cards.css)
  if (context?.styles?.css?.fonts) applyHostFonts(context.styles.css.fonts);
  // The cells take the AI app's background (decided 2026-12-21): every `bg-background` and the "new" corner follow
  // `--background`. An inline style on <html> wins over the site's light and dark values, which stay when the app
  // sends no colour.
  const background = context?.styles?.variables?.["--color-background-primary"];
  if (background) document.documentElement.style.setProperty("--background", background);
}
app.onhostcontextchanged = applyContext;

// ---- links ----
/** Through the AI app, the sandbox may block a new tab. Only http(s): a scraped "javascript:…" never opens. */
function openLink(url: string) {
  if (!/^https?:\/\//i.test(url)) return;
  app.openLink({ url }).catch(() => window.open(url, "_blank", "noopener"));
}
document.addEventListener("click", (e) => {
  const link = (e.target as Element).closest("a[href]");
  if (!link) return;
  e.preventDefault();
  openLink(link.getAttribute("href")!);
});

function Loading() {
  return <p className="text-sm text-muted-foreground">{useTranslations("chatCards")("loading")}</p>;
}

await app.connect();
applyContext(app.getHostContext());
