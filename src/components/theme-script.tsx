"use client";
// Puts the visitor's stored theme on <html data-theme="…"> (lib/theme.ts). Rendered once, in the root layout. Two moments:
// - a page load: a script in the server's HTML, before the browser draws anything (no flash of the other theme).
//   useServerInsertedHTML: only in the server's HTML, React never renders the <script> in the browser (it would warn)
// - a language change (/en → /fr): React builds a new <html> in the browser, without the attribute, and scripts
//   don't run again → the layout effect puts it back, also before the browser draws
import { useServerInsertedHTML } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import { applyStoredTheme, THEME_SCRIPT } from "@/lib/theme";

export function ThemeScript() {
  const inserted = useRef(false); // the callback runs several times while the page streams: insert it once
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
  });
  useLayoutEffect(applyStoredTheme, []);
  return null;
}
