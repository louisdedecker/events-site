"use client";
// The admin page's two filters (feature 003, M16): shadcn's Select, the choice goes into the URL
// (/admin?type=bug&status=new) so a reload or a bookmark keeps it. English only, no analytics.
import { useTransition } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRouter } from "@/i18n/navigation";
import { adminFiltersQuery, type AdminFilters } from "@/lib/admin/filters";
import type { FeedbackType } from "@/lib/feedback/fields";
import type { FeedbackStatus } from "@/lib/feedback/statuses";
import { STATUS_LABELS, TYPE_LABELS } from "./labels";

/** A Radix Select can't have "" as a value: "All" uses this. */
const ALL = "_all";

export function AdminFiltersBar({ filters }: { filters: AdminFilters }) {
  const router = useRouter(); // the i18n router: "/admin" keeps the page's language
  const [pending, startTransition] = useTransition();

  function apply(next: AdminFilters) {
    startTransition(() => router.push(`/admin${adminFiltersQuery(next)}`, { scroll: false }));
  }

  return (
    <div className="flex flex-wrap gap-2" aria-busy={pending || undefined}>
      <Select
        value={filters.type ?? ALL}
        onValueChange={(v) => apply({ ...filters, type: v === ALL ? undefined : (v as FeedbackType) })}
      >
        <SelectTrigger aria-label="Type" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value={ALL}>All types</SelectItem>
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={filters.status ?? ALL}
        onValueChange={(v) => apply({ ...filters, status: v === ALL ? undefined : (v as FeedbackStatus) })}
      >
        <SelectTrigger aria-label="Status" className="w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value={ALL}>All statuses</SelectItem>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
