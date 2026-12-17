// What the admin page's buttons do (feature 003, M17, M18), without Next.js: the Server Actions
// (src/app/[locale]/admin/actions.ts) call these, the rules below are unit tested.
// Anyone can send the actions' POST requests: the admin cookie is checked FIRST, before even reading the arguments,
// then the arguments (they come from the browser, never trusted).
import { z } from "zod";
import { deleteFeedbackMessage, setFeedbackStatus } from "@/lib/feedback/messages";
import { FEEDBACK_STATUSES } from "@/lib/feedback/statuses";
import { isAdmin } from "./session";

/** ok = done; notAdmin = no valid cookie, nothing changed (the page then shows the password form); invalid = bad
 *  arguments, nothing changed. */
export type AdminActionResult = "ok" | "notAdmin" | "invalid";

type Deps = {
  isAdmin: () => Promise<boolean>;
  setStatus: typeof setFeedbackStatus;
  deleteMessage: typeof deleteFeedbackMessage;
};

const defaults: Deps = { isAdmin, setStatus: setFeedbackStatus, deleteMessage: deleteFeedbackMessage };

const messageId = z.number().int().positive();
const status = z.enum(FEEDBACK_STATUSES);

/** "Mark new / read / done" (M17). */
export async function adminSetStatus(id: unknown, to: unknown, deps: Deps = defaults): Promise<AdminActionResult> {
  if (!(await deps.isAdmin())) return "notAdmin";
  const parsedId = messageId.safeParse(id);
  const parsedStatus = status.safeParse(to);
  if (!parsedId.success || !parsedStatus.success) return "invalid";
  await deps.setStatus(parsedId.data, parsedStatus.data);
  return "ok";
}

/** "Delete", once confirmed (M18). Gone for good. */
export async function adminDeleteMessage(id: unknown, deps: Deps = defaults): Promise<AdminActionResult> {
  if (!(await deps.isAdmin())) return "notAdmin";
  const parsedId = messageId.safeParse(id);
  if (!parsedId.success) return "invalid";
  await deps.deleteMessage(parsedId.data);
  return "ok";
}
