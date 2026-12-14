// The site's theme: light or dark. Until the visitor picks one (theme-button.tsx), nothing is stored and the CSS
// follows the device's setting (prefers-color-scheme). The choice is kept in this browser (localStorage, not the
// account: it works logged out too) and put on <html data-theme="…">, which the `dark:` variant in globals.css reads.

export type Theme = "light" | "dark";

const KEY = "theme";

/**
 * Runs in the server's HTML (theme-script.tsx), before the browser draws anything: puts the stored choice on <html>. From a React effect it would
 * come too late, and the page would flash in the other theme first. The server can't do it: it doesn't know the
 * choice, and the page shell is the same static HTML for everybody. try/catch: localStorage can be blocked.
 */
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

/** The same as THEME_SCRIPT, for when React has built a new <html> (theme-script.tsx). Browser only. */
export function applyStoredTheme() {
  try {
    const stored = localStorage.getItem(KEY);
    if (stored === "light" || stored === "dark") document.documentElement.dataset.theme = stored;
  } catch {
    // localStorage blocked: no choice to restore
  }
}

/** The theme on screen now: the visitor's choice, else the device's setting. Browser only. */
export function currentTheme(): Theme {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Switches the page at once and remembers the choice. */
export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // localStorage blocked: the choice lasts until the next page load
  }
}
