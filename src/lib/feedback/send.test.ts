import { describe, expect, it, vi } from "vitest";
import { createRateLimiter } from "@/lib/rate-limit";
import { HONEYPOT_FIELD } from "./fields";
import { sendFeedbackMessage, type SendFeedbackContext } from "./send";

const context: SendFeedbackContext = { ip: "1.2.3.4", language: "fr", userId: "user-1", userAgent: "Mozilla/5.0" };

/** A fresh limiter (5 per 10 minutes, M10) and a fake store, so no database is needed. */
function setup() {
  const store = vi.fn(async () => 42);
  const limiter = createRateLimiter({ max: 5, windowMs: 10 * 60_000 });
  return { store, limiter, deps: { store, limiter } };
}

describe("sendFeedbackMessage", () => {
  it("valid → stored with the context (M8), result ok with the type", async () => {
    const { store, deps } = setup();
    const r = await sendFeedbackMessage({ type: "venue", venueName: "Het Depot", venueWebsite: "hetdepot.be" }, context, deps);
    expect(r).toEqual({ status: "ok", type: "venue" });
    expect(store).toHaveBeenCalledWith({
      type: "venue",
      venueName: "Het Depot",
      venueCity: null,
      venueWebsite: "https://hetdepot.be",
      message: null,
      email: null,
      language: "fr",
      userId: "user-1",
      userAgent: "Mozilla/5.0",
    });
  });

  it("field errors → returned, nothing stored (M7)", async () => {
    const { store, deps } = setup();
    const r = await sendFeedbackMessage({ type: "bug", message: "" }, context, deps);
    expect(r).toEqual({ status: "fieldErrors", fieldErrors: { message: "messageRequired" } });
    expect(store).not.toHaveBeenCalled();
  });

  it("honeypot filled → pretends it worked, nothing stored (M9)", async () => {
    const { store, deps } = setup();
    const r = await sendFeedbackMessage({ type: "bug", message: "buy now", [HONEYPOT_FIELD]: "ACME" }, context, deps);
    expect(r).toEqual({ status: "ok", type: "bug" });
    expect(store).not.toHaveBeenCalled();
  });

  it("honeypot filled with an invalid type → still ok (a robot learns nothing)", async () => {
    const { store, deps } = setup();
    expect(await sendFeedbackMessage({ type: "spam", [HONEYPOT_FIELD]: "x" }, context, deps)).toEqual({ status: "ok", type: "venue" });
    expect(store).not.toHaveBeenCalled();
  });

  it("a sixth message from the same IP within 10 minutes → tooMany, not stored (M10)", async () => {
    const { store, deps } = setup();
    const input = { type: "other", message: "hello" };
    for (let i = 0; i < 5; i++) expect((await sendFeedbackMessage(input, context, deps)).status).toBe("ok");
    expect(await sendFeedbackMessage(input, context, deps)).toEqual({ status: "tooMany" });
    expect(store).toHaveBeenCalledTimes(5);
    // another IP is not blocked
    expect((await sendFeedbackMessage(input, { ...context, ip: "5.6.7.8" }, deps)).status).toBe("ok");
  });

  it("forms with field errors don't count toward the limit", async () => {
    const { deps } = setup();
    for (let i = 0; i < 10; i++) await sendFeedbackMessage({ type: "bug" }, context, deps);
    expect((await sendFeedbackMessage({ type: "bug", message: "x" }, context, deps)).status).toBe("ok");
  });

  it("an unknown language is stored as en", async () => {
    const { store, deps } = setup();
    await sendFeedbackMessage({ type: "other", message: "x" }, { ...context, language: "de" }, deps);
    expect(store).toHaveBeenCalledWith(expect.objectContaining({ language: "en" }));
  });

  it("the database fails → error", async () => {
    const { deps } = setup();
    const store = vi.fn(async () => {
      throw new Error("connection refused");
    });
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await sendFeedbackMessage({ type: "other", message: "x" }, context, { ...deps, store })).toEqual({ status: "error" });
    spy.mockRestore();
  });
});
