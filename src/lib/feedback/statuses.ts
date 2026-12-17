// A message's statuses (feature 003, M17), without the database code: the admin page's client parts import them too.
export const FEEDBACK_STATUSES = ["new", "read", "done"] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];
