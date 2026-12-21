// The tabs of the settings (feature 008): each tab is a page with its own address under /profile. "Your venues" is not
// here: it has no address yet (shown greyed, "Soon", in settings-tabs.tsx).

/** The tabs with an address, in the order of the screen (minus "Your venues", which comes between artists and ai). */
export const SETTINGS_TABS = [
  { key: "profile", href: "/profile" },
  { key: "artists", href: "/profile/artists" },
  { key: "ai", href: "/profile/ai" },
] as const;

export type SettingsTab = (typeof SETTINGS_TABS)[number]["key"];

/** The open tab for a path without the language (`usePathname()` of `@/i18n/navigation`), undefined for another page. */
export function openTab(pathname: string): SettingsTab | undefined {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return SETTINGS_TABS.find((tab) => tab.href === path)?.key;
}

/**
 * The old link to a list of artists, `/profile?artists=liked|disliked` (feature 004 M12, still in mails, bookmarks and
 * the browser's history): the address of the Your artists tab on that list, or null when there is nothing to redirect.
 */
export function oldArtistsLink(artists: string | string[] | undefined): string | null {
  const value = Array.isArray(artists) ? artists[0] : artists;
  if (value !== "liked" && value !== "disliked") return null;
  return `/profile/artists?artists=${value}`;
}
