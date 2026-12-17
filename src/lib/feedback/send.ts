// What happens when the feedback form is sent (feature 003, M7–M10), without Next.js: the Server Action
// (src/app/[locale]/feedback/actions.ts) reads the request (IP, session, user agent) and calls this function, so the
// rules below can be unit tested with a fake store and limiter.
// Order: the honeypot (a robot gets "ok" and learns nothing), the fields, the rate limit (only a message that would
// be stored counts: a visitor fixing a field error isn't punished), then the database.
import { routing } from "@/i18n/routing";
import { createRateLimiter } from "@/lib/rate-limit";
import { createFeedbackMessage, type NewFeedbackMessage } from "./messages";
import { FEEDBACK_TYPES, HONEYPOT_FIELD, type FeedbackFieldErrors, type FeedbackType } from "./fields";
import { validateFeedback } from "./validate";

/** What the form gets back. */
export type SendFeedbackResult =
  | { status: "ok"; type: FeedbackType }
  | { status: "fieldErrors"; fieldErrors: FeedbackFieldErrors }
  | { status: "tooMany" }
  | { status: "error" };

/** Who sends it, read from the request by the Server Action (M8, M10). */
export type SendFeedbackContext = {
  ip: string;
  language: string;
  userId: string | null;
  userAgent: string | null;
};

type Deps = {
  store: (message: NewFeedbackMessage) => Promise<unknown>;
  limiter: ReturnType<typeof createRateLimiter>;
};

/** M10: 5 messages per 10 minutes per IP. In memory, per container (§Limits). */
const feedbackLimiter = createRateLimiter({ max: 5, windowMs: 10 * 60_000 });

const isType = (v: unknown): v is FeedbackType => FEEDBACK_TYPES.includes(v as FeedbackType);

export async function sendFeedbackMessage(
  input: Record<string, unknown>,
  context: SendFeedbackContext,
  { store, limiter }: Deps = { store: createFeedbackMessage, limiter: feedbackLimiter },
): Promise<SendFeedbackResult> {
  const honeypot = input[HONEYPOT_FIELD];
  if (typeof honeypot === "string" && honeypot.trim() !== "") {
    return { status: "ok", type: isType(input.type) ? input.type : "venue" };
  }

  const checked = validateFeedback(input);
  if (!checked.ok) return { status: "fieldErrors", fieldErrors: checked.fieldErrors };

  if (!limiter.take(context.ip).ok) return { status: "tooMany" };

  const language = (routing.locales as readonly string[]).includes(context.language) ? context.language : routing.defaultLocale;
  try {
    await store({ ...checked.values, language, userId: context.userId, userAgent: context.userAgent });
  } catch (error) {
    console.error("[feedback] could not store the message", error);
    return { status: "error" };
  }
  return { status: "ok", type: checked.values.type };
}
