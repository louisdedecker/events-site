// The event cards page (task 031, MCP Apps): runs in the BROWSER, inside the host's sandboxed iframe (claude.ai,
// Claude Desktop, ChatGPT…), not in Next.js. `npm run mcp:ui` bundles it (esbuild) into one HTML string,
// `event-cards.generated.ts`, that the MCP route serves as the resource ui://bel-events/event-cards.html.
//
// The host sends the page the tool's result (`structuredContent`); the page picks the layout from it:
// - search_events → { total, events: [...] } → a grid of small cards
// - get_event     → one event with `sessions`  → one big card
// No React here: a few DOM strings, every value escaped.
import {
  App,
  applyDocumentTheme,
  applyHostFonts,
  applyHostStyleVariables,
  type McpUiHostContext,
} from "@modelcontextprotocol/ext-apps";

type ShortEvent = {
  id: string;
  title: string;
  subtitle?: string;
  category: string;
  venue: string;
  city: string;
  dates: string[];
  moreDates?: number;
  thumbnail?: string;
  url: string;
};
type Price = { label: string; amount: number; currency: string };
type Session = { start: string; end?: string; room?: string; status: string; ticketUrl?: string; prices?: Price[] };
type FullEvent = Omit<ShortEvent, "dates" | "moreDates" | "thumbnail"> & {
  description?: string;
  address?: string;
  image?: string;
  sessions: Session[];
};

const root = document.getElementById("root")!;
const app = new App({ name: "bel-events cards", version: "1.0.0" });
let locale = navigator.language || "en";
const timeZone = "Europe/Brussels"; // the events are in Belgium: show their local time, whatever the user's zone

// ---- host theme (decision 4: neutral, following the host) ------------------------------------------------------
function applyContext(ctx: McpUiHostContext | undefined) {
  if (!ctx) return;
  if (ctx.theme) applyDocumentTheme(ctx.theme);
  if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx.styles?.css?.fonts) applyHostFonts(ctx.styles.css.fonts);
  if (ctx.locale) locale = ctx.locale;
}
app.onhostcontextchanged = (ctx) => applyContext(ctx);

// ---- what the host sends -----------------------------------------------------------------------------------------
app.ontoolinput = () => {
  root.innerHTML = `<p class="note">Searching events…</p>`;
};
app.ontoolresult = (result) => {
  const data = result.structuredContent as Record<string, unknown> | undefined;
  if (result.isError || !data) {
    root.innerHTML = ""; // the model explains the error in its answer
  } else if (Array.isArray(data.events)) {
    renderList(data.events as ShortEvent[], Number(data.total ?? data.events.length));
  } else if (Array.isArray(data.sessions)) {
    renderOne(data as unknown as FullEvent);
  }
};

// links open through the host (the sandbox may block a plain target=_blank); window.open as a fallback
root.addEventListener("click", (e) => {
  const a = (e.target as Element).closest("a[href]");
  if (!a) return;
  e.preventDefault();
  const url = a.getAttribute("href")!;
  app.openLink({ url }).catch(() => window.open(url, "_blank", "noopener"));
});

await app.connect();
applyContext(app.getHostContext());

// ---- rendering ---------------------------------------------------------------------------------------------------
function esc(s: unknown): string {
  return String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

/** Only http(s) links and images: a scraped "javascript:…" never becomes a link. */
function safeUrl(u: string | undefined): string | undefined {
  return u && /^https?:\/\//i.test(u) ? u : undefined;
}

/** "2027-03-10T20:00:00+01:00" → "Wed 10 Mar, 20:00"; "2027-03-10" (time unknown) → "Wed 10 Mar". */
function fmtDate(iso: string): string {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const d = new Date(dateOnly ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(!dateOnly && { hour: "2-digit", minute: "2-digit" }),
    timeZone: dateOnly ? "UTC" : timeZone,
  }).format(d);
}

/** "HH:MM" of an ISO date-time, in Belgium. */
function fmtTime(iso: string): string {
  return new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date(iso));
}

/** start + optional end: "Tue 1 Dec, 19:00–22:30" on one day, "Fri 15 Jan → Fri 30 Apr" over several days. */
function fmtRange(start: string, end?: string): string {
  if (!end) return fmtDate(start);
  const sameDay = start.slice(0, 10) === end.slice(0, 10) && start.length > 10 && end.length > 10;
  return sameDay ? `${fmtDate(start)}–${fmtTime(end)}` : `${fmtDate(start)} → ${fmtDate(end)}`;
}

/** One `dates` entry of search_events: "start" or "start → end". */
function fmtEntry(s: string): string {
  const [start, end] = s.split(" → ");
  return fmtRange(start, end);
}

function image(url: string | undefined, cls: string): string {
  const src = safeUrl(url);
  return src ? `<img class="${cls}" src="${esc(src)}" alt="" loading="lazy">` : `<div class="${cls} noimg"></div>`;
}

function renderList(events: ShortEvent[], total: number) {
  if (events.length === 0) {
    root.innerHTML = `<p class="note">No events found.</p>`;
    return;
  }
  const cards = events.map((e) => {
    const more = e.moreDates ? ` <span class="more">+${e.moreDates}</span>` : "";
    return `<a class="card" href="${esc(safeUrl(e.url) ?? "#")}" title="${esc(e.title)}">
      ${image(e.thumbnail, "thumb")}
      <div class="body">
        <span class="label">${esc(e.category)}</span>
        <strong class="title">${esc(e.title)}</strong>
        ${e.subtitle ? `<span class="sub">${esc(e.subtitle)}</span>` : ""}
        <span class="meta">${e.dates[0] ? esc(fmtEntry(e.dates[0])) : ""}${more}</span>
        <span class="meta">${esc(e.venue)}, ${esc(e.city)}</span>
      </div>
    </a>`;
  });
  const rest = total > events.length ? `<p class="note">${events.length} of ${total} events</p>` : "";
  root.innerHTML = `<div class="grid">${cards.join("")}</div>${rest}`;
}

const STATUS: Record<string, string> = {
  available: "available",
  last_tickets: "last tickets",
  sold_out: "sold out",
  cancelled: "cancelled",
  postponed: "postponed",
  free: "free",
  unknown: "",
};

function fmtPrices(prices: Price[] | undefined): string {
  if (!prices?.length) return "";
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: prices[0].currency || "EUR" });
  return prices.map((p) => `${esc(p.label)} ${esc(money.format(p.amount))}`).join(" · ");
}

function renderOne(e: FullEvent) {
  const sessions = e.sessions.map((s) => {
    const when = fmtRange(s.start, s.end);
    const status = STATUS[s.status] ?? s.status;
    const ticket = safeUrl(s.ticketUrl);
    return `<li>
      <span class="when">${esc(when)}${s.room ? ` · ${esc(s.room)}` : ""}</span>
      ${status ? `<span class="status ${esc(s.status)}">${esc(status)}</span>` : ""}
      ${s.prices?.length ? `<span class="meta">${fmtPrices(s.prices)}</span>` : ""}
      ${ticket ? `<a class="tickets" href="${esc(ticket)}">Tickets</a>` : ""}
    </li>`;
  });
  const where = [e.venue, e.address, e.city].filter(Boolean).map(esc).join(", ");
  root.innerHTML = `<article class="big">
    ${image(e.image, "hero")}
    <div class="body">
      <span class="label">${esc(e.category)}</span>
      <strong class="title">${esc(e.title)}</strong>
      ${e.subtitle ? `<span class="sub">${esc(e.subtitle)}</span>` : ""}
      <span class="meta">${where}</span>
      ${e.description ? `<p class="desc">${esc(e.description)}</p>` : ""}
      <ul class="sessions">${sessions.join("")}</ul>
      <a class="button" href="${esc(safeUrl(e.url) ?? "#")}">See on ${esc(e.venue)}'s site</a>
    </div>
  </article>`;
}
