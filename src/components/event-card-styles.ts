// Classes shared by the card (event-card.tsx, a Server Component) and its ▶ Preview button (artist-preview.tsx, a
// Client Component). A plain module: a value exported from a "use client" file can't be read by a Server Component.

/** Feature 002 (M1): Link and ▶ Preview on a phone (below 640px): they share the width the card's button line leaves
 *  next to the icons, equally (flex-1). From 640px: nothing, the 96px-wide buttons. */
export const phoneButton = "max-sm:w-auto max-sm:min-w-0 max-sm:flex-1";
