// Checks what the feedback form sends (feature 003, M4–M6, §Limits). Runs on the server, in the Server Action:
// anyone can POST anything, so every value is checked here, whatever the browser did.
// The errors are translation keys (feedback.errors.<key> in translations/*.json), one per field: the form shows each
// one under its field.
import { z } from "zod";

export const FEEDBACK_TYPES = ["venue", "bug", "other"] as const;
export type FeedbackType = (typeof FEEDBACK_TYPES)[number];

/** Maximum lengths (§Limits): the form shows "{max} characters at most." with the field's value. */
export const FEEDBACK_LIMITS = { venueName: 200, venueCity: 100, venueWebsite: 500, message: 2000, email: 254 } as const;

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

export type FeedbackValidation = { ok: true; values: FeedbackValues } | { ok: false; fieldErrors: FeedbackFieldErrors };

/** A text field: not a string → "", trimmed, then "" → null. */
const text = z.preprocess(
  (v) => (typeof v === "string" ? v.trim() : ""),
  z.string().transform((s) => (s === "" ? null : s)),
);

/** "hetdepot.be" → "https://hetdepot.be"; keeps http(s)://. null when it doesn't look like a web address. */
export function normalizeWebsite(input: string): string | null {
  if (/\s/.test(input)) return null;
  // a scheme other than http(s) ("javascript:", "ftp://") gets https:// too, and then fails the checks below
  const withScheme = /^https?:\/\//i.test(input) ? input : `https://${input}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  // a real site has a dot in its name ("hetdepot" alone is not a web address)
  if (!url.hostname.includes(".") || url.hostname.startsWith(".") || url.hostname.endsWith(".")) return null;
  return withScheme;
}

const schema = z
  .object({
    type: z.enum(FEEDBACK_TYPES, { error: "typeInvalid" }),
    venueName: text,
    venueCity: text,
    venueWebsite: text,
    message: text,
    email: text,
  })
  .transform((v, ctx) => {
    const isVenue = v.type === "venue";
    const issue = (path: FeedbackField, message: FeedbackErrorKey) => ctx.addIssue({ code: "custom", path: [path], message });
    const tooLong = (field: keyof typeof FEEDBACK_LIMITS, value: string | null) => {
      if (value !== null && value.length > FEEDBACK_LIMITS[field]) {
        issue(field, "tooLong");
        return true;
      }
      return false;
    };

    // venue fields: only for a venue suggestion; ignored (not stored) for the other types
    let website: string | null = null;
    if (isVenue) {
      if (v.venueName === null) issue("venueName", "venueNameRequired");
      else tooLong("venueName", v.venueName);
      tooLong("venueCity", v.venueCity);
      if (v.venueWebsite !== null && !tooLong("venueWebsite", v.venueWebsite)) {
        website = normalizeWebsite(v.venueWebsite);
        if (website === null) issue("venueWebsite", "websiteInvalid");
        else tooLong("venueWebsite", website); // https:// added can push it over the limit
      }
    }

    if (v.message === null) {
      if (!isVenue) issue("message", "messageRequired");
    } else tooLong("message", v.message);

    if (v.email !== null && !tooLong("email", v.email) && !z.email().safeParse(v.email).success) {
      issue("email", "emailInvalid");
    }

    return {
      type: v.type,
      venueName: isVenue ? v.venueName : null,
      venueCity: isVenue ? v.venueCity : null,
      venueWebsite: website,
      message: v.message,
      email: v.email,
    } satisfies FeedbackValues;
  });

/** Checks the form's values (a plain object, e.g. Object.fromEntries(formData)). */
export function validateFeedback(input: Record<string, unknown>): FeedbackValidation {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, values: result.data };
  const fieldErrors: FeedbackFieldErrors = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as FeedbackField;
    fieldErrors[field] ??= issue.message as FeedbackErrorKey; // the first error of a field wins
  }
  return { ok: false, fieldErrors };
}
