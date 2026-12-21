"use client";
// The tabs of the settings (feature 008, M2 and M6): links, each to its own address, not shadcn's <Tabs> (those switch
// panels inside one page, without an address). The open one comes from the address, so it is right after a reload or a
// link. On a phone: a 2 × 2 grid. "Your venues" has no page yet: greyed, with a "Soon" badge, not a link.
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Link, usePathname } from "@/i18n/navigation";
import { openTab, SETTINGS_TABS } from "@/lib/settings-tabs";
import { cn } from "@/lib/utils";

const tabClass =
  "flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-sm whitespace-nowrap sm:rounded-b-none sm:border-b-0";

export function SettingsTabs() {
  const t = useTranslations("profile");
  const open = openTab(usePathname()); // the path without /en, /fr, /nl

  const link = (tab: (typeof SETTINGS_TABS)[number]) => {
    const current = tab.key === open;
    return (
      <Link
        key={tab.key}
        href={tab.href}
        aria-current={current ? "page" : undefined}
        data-track="settings-tab"
        data-track-to={tab.key}
        className={cn(
          tabClass,
          "focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]",
          current
            ? "border-foreground bg-background font-semibold sm:border-border sm:-mb-px sm:pb-[calc(0.5rem+1px)]"
            : "border-border hover:bg-muted sm:border-transparent",
        )}
      >
        {t(`tab.${tab.key}`)}
      </Link>
    );
  };

  const [profile, artists, ai] = SETTINGS_TABS;
  return (
    <nav aria-label={t("tabs")} className="grid grid-cols-2 gap-1 sm:flex sm:gap-0.5 sm:border-b">
      {link(profile)}
      {link(artists)}
      <span aria-disabled="true" className={cn(tabClass, "text-muted-foreground border-border sm:border-transparent")}>
        {t("tab.venues")}
        <Badge variant="outline" className="text-muted-foreground font-normal">
          {t("soon")}
        </Badge>
      </span>
      {link(ai)}
    </nav>
  );
}
