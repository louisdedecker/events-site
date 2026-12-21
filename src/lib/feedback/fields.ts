// The feedback form's fields, types and limits (feature 003), without Zod: the client form imports them too, and this
// keeps Zod and the database code out of the browser's bundle. The checks themselves are in validate.ts (server).

export const FEEDBACK_TYPES = ["venue", "bug", "other"] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

/** Maximum lengths (§Limits): the form shows "{max} characters at most." with the field's value. */
export const FEEDBACK_LIMITS = { venueName: 200, venueCity: 100, venueWebsite: 500, message: 2000, email: 254 } as const;

/** The hidden field (M9): people don't see it, form-filling robots do. A name a robot likes to fill. */
export const HONEYPOT_FIELD = "company";

/** The clean values, ready to store: trimmed, empty → null, venue fields null for the other types. */
export type FeedbackValues = {
  type: FeedbackType;
  venueName: string | null;
  venueCity: string | null;
  venueWebsite: string | null;
  message: string | null;
  email: string | null;
};

export type FeedbackField = keyof FeedbackValues;
export type FeedbackErrorKey =
  | "typeInvalid"
  | "venueNameRequired"
  | "messageRequired"
  | "websiteInvalid"
  | "emailInvalid"
  | "tooLong";
export type FeedbackFieldErrors = Partial<Record<FeedbackField, FeedbackErrorKey>>;

const VENUE_FIELDS: FeedbackField[] = ["venueName", "venueCity", "venueWebsite"];

/**
 * The errors still shown after the choice changed from `from` to `to` (feature 008, §Limits): the errors of the
 * fields that leave go. The venue fields leave with "a venue"; the message field changes with every choice (its label
 * and whether it's required), so its error goes too. The e-mail stays. The next "Send" checks everything again.
 */
export function dropLeavingErrors(errors: FeedbackFieldErrors, from: FeedbackType, to: FeedbackType): FeedbackFieldErrors {
  if (from === to) return errors;
  const leaving = new Set<FeedbackField>(["message", ...(from === "venue" ? VENUE_FIELDS : [])]);
  return Object.fromEntries(Object.entries(errors).filter(([field]) => !leaving.has(field as FeedbackField)));
}
