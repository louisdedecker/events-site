"use server";
// Server Action of the feedback form (feature 003, M7–M10): runs on the server when "Send" is clicked (a POST that
// anyone can send). It only reads the request; the rules live in src/lib/feedback/send.ts (unit tested).
import { headers } from "next/headers";
import { getSessionOrNull } from "@/lib/login/session";
import { clientIp } from "@/lib/rate-limit";
import { sendFeedbackMessage, type SendFeedbackResult } from "@/lib/feedback/send";

export async function sendFeedback(language: string, formData: FormData): Promise<SendFeedbackResult> {
  const requestHeaders = await headers();
  // logged in → the message keeps the account (M8); a broken session lookup must not lose the message
  const session = await getSessionOrNull("feedback");
  // only the text fields: a File in the FormData is ignored (validateFeedback treats a non-string as empty)
  const input = Object.fromEntries(formData.entries());
  return sendFeedbackMessage(input, {
    ip: clientIp(requestHeaders),
    language,
    userId: session?.user.id ?? null,
    userAgent: requestHeaders.get("user-agent"),
  });
}
