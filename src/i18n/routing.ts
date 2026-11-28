// The site's languages (task 00019). Every website URL starts with one of them: /en/events, /fr/events/<id>, …
// Used by the proxy (which language for a URL without one), the [locale] layout and the navigation helpers.
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "fr", "nl"],
  defaultLocale: "en", // when the browser asks for none of the three
  localePrefix: "always", // /en/events, never a plain /events: one URL = one language (also for the event texts)
});

export type Locale = (typeof routing.locales)[number];
