// /<locale>/profile/… (feature 008): "Settings", its title and its tabs around every tab's page. A layout keeps its
// state between its pages (only the page part is rendered again), so the tabs don't flash. Each page checks the login.
import { useTranslations } from "next-intl";
import { getTranslations } from "next-intl/server";
import { SettingsTabs } from "./settings-tabs";

export async function generateMetadata() {
  const t = await getTranslations("profile");
  return { title: t("title") };
}

export default function SettingsLayout({ children }: LayoutProps<"/[locale]/profile">) {
  const t = useTranslations("profile");
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold">{t("title")}</h1>
      <SettingsTabs />
      <div className="mt-8">{children}</div>
    </main>
  );
}
