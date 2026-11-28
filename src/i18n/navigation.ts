// Locale-aware versions of Next's Link / redirect / useRouter (task 00019). They add the current language in front
// of the path, so components write "/events?q=jazz" and the browser goes to "/fr/events?q=jazz".
import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
