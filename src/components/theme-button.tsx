"use client";
// The light / dark button in the top bar, left of Log in / Profile. No React state: the theme lives on <html>
// (lib/theme.ts) and CSS picks the icon, so the server's HTML is right for both themes.
import { MoonIcon, SunIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { track } from "@/lib/analytics";
import { currentTheme, setTheme } from "@/lib/theme";

export function ThemeButton() {
  const t = useTranslations("header");
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label={t("theme")}
      title={t("theme")}
      onClick={() => {
        const to = currentTheme() === "dark" ? "light" : "dark";
        setTheme(to);
        track("theme", { to });
      }}
    >
      {/* the icon shows what a tap gives: the moon in light, the sun in dark */}
      <MoonIcon aria-hidden="true" className="dark:hidden" />
      <SunIcon aria-hidden="true" className="hidden dark:block" />
    </Button>
  );
}
