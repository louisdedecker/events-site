// Slices the filtered list into one page (task 00012). Done in TypeScript, like filterEvents(): the filters run
// on the full list first, so the page and the total count always match what the filters selected.
import type { PerPage } from "./params";

export interface Page<T> {
  items: T[];
  page: number; // the page actually shown (clamped to 1…pageCount)
  pageCount: number; // ≥ 1, even for an empty list
  total: number;
  from: number; // 1-based position of the first item shown (0 when empty), for "showing 101–200 of 888"
  to: number;
}

export function paginate<T>(all: T[], perPage: PerPage, requestedPage: number): Page<T> {
  const total = all.length;
  const size = perPage === "all" ? Math.max(total, 1) : Number(perPage);
  const pageCount = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, requestedPage), pageCount); // ?page=99 on a 9-page list → last page
  const start = (page - 1) * size;
  const items = all.slice(start, start + size);
  return { items, page, pageCount, total, from: items.length ? start + 1 : 0, to: start + items.length };
}
