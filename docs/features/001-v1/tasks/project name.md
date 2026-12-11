# LATER: choose a project name

> **Status: later.** Final name not chosen yet. **Working name: `bel-events`** (2026-11-28), used for every
> infrastructure name for now: Coolify project `bel-events`, resources `bel-events-db` / `bel-events-app`,
> PostgreSQL database / user `bel_events`, `package.json` name (see task 003, section "Names").
> The website's title is **"Concerts in Belgium"** (2026-12-02); the login mails and the MCP still say `bel-events`.
> "Eventualist" was picked first, then dropped (not convinced). Name ideas from the 2026-11-28 brainstorm below;
> nothing has been checked yet (no trademark search, no domain lookup).

## High-level overview

The project still has a working name ("events - site"). This document keeps every name idea, the constraints that
came up, and the steps to make a final choice, so the brainstorm doesn't have to start over.

### What the name has to cover

- A **single "what's on" agenda for Belgian venues**: n8n scrapes 9 venues daily in Brussels, Antwerp and Liège (AB,
  Botanique, Cirque Royal, Forest National, AFAS Dome, Lotto Arena, Trix, OM, Reflektor). More venues get added
  over time.
- Event types: concerts, theatre, comedy, dance, festivals, and **later movies, exhibitions, culture in general**.
  The data format already has `movie`, `exhibition` and `workshop` categories.
- One name for **three parts**: the website, the REST API (`/api/events`) and the MCP server (task 024).
- Website in EN / FR / NL, but **the name itself: English only** (decided during the brainstorm).

### Constraints that came up

| Constraint | Consequence |
|---|---|
| Must fit **every event type**, not only stage shows | Dropped: Podium, Encore, BelGig, Gig Radar, Kaleidoscène |
| English only | Dropped: Affiche, Vitrine, Sortie(s), Kalendo, Kaleidosortie, Kaléidoville, Sortiscope, Affichoscope |
| Must not copy an existing Belgian agenda | Avoid **UiT** (UiTinVlaanderen / UiT in Brussel, the official Flemish/Brussels culture agenda) |
| Should work for the MCP too | Bonus for names an assistant can be addressed by: "Scout, what's on Friday?" |
| Hard to search for if it's a famous name | Usher is also a well-known singer |

---

## All name ideas (still valid: English, fits every event type)

### Shortlist

| Name | Approach | Why |
|---|---|---|
| **Usher** ⭐ | MCP-friendly | Cinemas, theatres and concert halls all have ushers; "guided to something good". Downside: famous singer |
| **Kalevent** ⭐ | Kaleido + event | Original, clearly about events |
| **Prism** | Metaphor | One source, many colours: one site, every venue |
| **Scout** | MCP-friendly | Finds events for you; easy to say in a sentence |
| **Eventoscope** | "-scope" | A kaleidoscope of events; playful and obvious |

### Kaleido mixes

| Name | Idea |
|---|---|
| Kalevent | Kaleido + event |
| Kaleidar | Kaleido + calendar; also sounds like "radar" |
| Kaleidoday | A different mix of things to do every day |
| Kaleidout | Kaleido + "out" (going out) |
| Kaleido Nights | Evenings out (fits daytime exhibitions less well) |
| Kaleidotown | Everything happening in your city |
| Kalevents | Kaleido + events (plural) |
| Kaleidagenda | Kaleido + agenda; clear but long |
| Kaleo, Kalio | Short invented words |

### "-scope" names

| Name | Idea |
|---|---|
| Eventoscope | Kaleidoscope of events |
| Outscope | A viewer for going out |
| Showscope | Shows, films, exhibitions |

### Metaphor: light, colour, discovery

| Name | Idea |
|---|---|
| Prism | One light, many colours |
| Kaleido | Lots of different things to see |
| Panorama | The whole overview, no category bias |
| Lantern | Lights up what's happening around you |
| Compass | Points you to your next night out |
| Beacon | The event that catches your eye |
| Spotlight | Fits film, stage, exhibition |
| Kiosk | Where you used to check what's on |

### Time: "what's on tonight"

Tonightly, Soonish, Nextdoor Nights, Weekendr

### Action: what the user does (like / dislike / attend)

Gowhere, Goin', Showup, Seeit

### Short invented words (easier trademark / domain)

Evvy (events), Outly (going out), Vivo (lively, live), Zest

### One feed instead of nine venue sites

Allstage, Onefeed, Gather (gathers events; people gather at them)

### Personal taste (likes / dislikes → recommendations later)

Taste Map, Myway Out, Picked

### MCP-friendly (an assistant you address by name)

Scout, Usher, Concierge

---

## Dropped ideas (kept for reference)

| Name | Why dropped |
|---|---|
| Podium, Encore | Stage-specific, don't fit movies / exhibitions |
| BelGig, Gigique, Gig Radar, Venue Radar | "Gig" = concerts only |
| Kaleidoscène | "Scène" is not English, and stage-leaning |
| Affiche, Vitrine, Sortie(s), Agenda | Not English (Agenda: also too generic) |
| Kalendo, Kaleidosortie, Kaléidoville, Sortiscope, Affichoscope | Not English |
| Trois Villes / Tri-City | Ties the project to 3 cities; venues elsewhere will be added |
| Next Up, OnStage.be | Generic / stage-specific |
| UiT | Already the official Flemish/Brussels culture agenda |

---

## How to decide (steps for when this task gets planned)

1. **Shortlist 3 names** from the lists above.
2. **Say them out loud in a sentence:** "I found it on ___", "Ask ___ what's on Friday" (MCP).
3. **Trademark check:** Benelux register (BOIP, <https://www.boip.int>) and EU register (EUIPO, <https://euipo.europa.eu>),
   classes 41 (entertainment / cultural activities) and 42 (software / SaaS).
4. **Domain check:** `.be` at DNS Belgium (<https://www.dnsbelgium.be>), and `.com` / `.events` / `.app`.
5. **Search check:** google the name + "events" / "Belgium": is there an existing app, or a famous person/brand
   that would bury it in search results?
6. **Handles:** GitHub org / repo name, social handles if needed.
7. **Apply the name** (that part becomes a numbered task):
   - `package.json` `name`, README, the `<title>` and metadata of the website
   - Coolify resource names and domains (task 008), GitHub repo name (task 009)
   - MCP server name (task 024), e.g. `name: "bel-events"` in the server info
   - this project's `CLAUDE.md`


# ideas
eventualist.be > not good in the end

eventpulse.be

