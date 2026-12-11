// Classes shared by the card (event-card.tsx, a Server Component) and its ▶ Preview button (artist-preview.tsx, a
// Client Component). A plain module: a value exported from a "use client" file can't be read by a Server Component.

/** Feature 002 (M1): Link and ▶ Preview on a phone (below 640px): as wide as their text, with smaller text, so
 *  the card's button line fits next to the image on a 375px screen. From 640px: nothing, the 96px-wide buttons. */
export const phoneButton = "max-sm:w-auto max-sm:gap-1 max-sm:px-2 max-sm:text-xs";
