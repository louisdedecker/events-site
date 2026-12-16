// The tag filter on /events (2026-12-16): the venues' tags (Pop, Rock, Folk…) the events of the list have.
import type { Event } from "@/types/events-entities";
import { fold } from "./filter-events";

/**
 * The tags found in `events`, most used first (then A→Z), plus `selected` (so the current filter is always an
 * option). Spellings that only differ in case or accents ("R&B", "R&b") are one tag, shown as its most used spelling.
 */
export function tagsOf(events: Pick<Event, "tags">[], selected?: string): string[] {
  const byKey = new Map<string, { count: number; spellings: Map<string, number> }>();
  for (const e of events) {
    for (const raw of new Set(e.tags ?? [])) {
      const tag = raw.trim();
      if (!tag) continue;
      const key = fold(tag);
      const entry = byKey.get(key) ?? { count: 0, spellings: new Map() };
      entry.count++;
      entry.spellings.set(tag, (entry.spellings.get(tag) ?? 0) + 1);
      byKey.set(key, entry);
    }
  }
  const tags = [...byKey.values()]
    .map(({ count, spellings }) => ({ count, name: [...spellings].sort((a, b) => b[1] - a[1])[0][0] }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .map((t) => t.name);
  if (selected && !byKey.has(fold(selected))) tags.unshift(selected);
  return tags;
}
