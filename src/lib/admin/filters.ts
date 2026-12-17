// The admin page's two filters (feature 003, M16), as they are in the URL: /<lang>/admin?type=bug&status=new.
// The URL can hold anything: an unknown value means "all", never an error. No Next.js here: unit tested.
import { FEEDBACK_TYPES, type FeedbackType } from "@/lib/feedback/fields";
import { FEEDBACK_STATUSES, type FeedbackStatus } from "@/lib/feedback/statuses";

export type AdminFilters = { type?: FeedbackType; status?: FeedbackStatus };

type SearchParams = Record<string, string | string[] | undefined>;

/** `?type=x&type=y` gives an array: the first value counts. */
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

function pick<T extends string>(allowed: readonly T[], value: string | undefined): T | undefined {
  return allowed.find((a) => a === value);
}

/** The page's searchParams → the filters for listFeedbackMessages (unknown values left out = all). */
export function parseAdminFilters(params: SearchParams): AdminFilters {
  const filters: AdminFilters = {};
  const type = pick(FEEDBACK_TYPES, first(params.type));
  const status = pick(FEEDBACK_STATUSES, first(params.status));
  if (type) filters.type = type;
  if (status) filters.status = status;
  return filters;
}

/** The filters → the URL's query ("" when none), type first. */
export function adminFiltersQuery({ type, status }: AdminFilters): string {
  const query = new URLSearchParams();
  if (type) query.set("type", type);
  if (status) query.set("status", status);
  const text = query.toString();
  return text ? `?${text}` : "";
}
