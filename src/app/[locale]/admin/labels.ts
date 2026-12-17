// The admin page's English names of the types and statuses (feature 003, M15–M17). Admin is English only.
import type { FeedbackType } from "@/lib/feedback/fields";
import type { FeedbackStatus } from "@/lib/feedback/statuses";

export const TYPE_LABELS: Record<FeedbackType, string> = {
  venue: "Suggest a venue",
  bug: "Report a bug",
  other: "Other",
};

export const STATUS_LABELS: Record<FeedbackStatus, string> = { new: "New", read: "Read", done: "Done" };
