import { describe, expect, it } from "vitest";
import { buildLoginMail, verifyPageUrl } from "./mail";

describe("verifyPageUrl", () => {
  it("links to our verify page, with the token and where to go back", () => {
    const url = new URL(verifyPageUrl("https://bel-events.supertoaster.be", "fr", "abc", "/fr/events?venue=ab&page=3"));
    expect(url.origin + url.pathname).toBe("https://bel-events.supertoaster.be/fr/login/verify");
    expect(url.searchParams.get("token")).toBe("abc");
    expect(url.searchParams.get("redirect")).toBe("/fr/events?venue=ab&page=3");
  });
});

describe("buildLoginMail", () => {
  const url = "http://localhost:3000/en/login/verify?token=abc&redirect=%2Fen%2Fevents";

  it("contains the link, in the text and in the HTML button", async () => {
    const mail = await buildLoginMail("en", url);
    expect(mail.subject).toBe("Your bel-events login");
    expect(mail.text).toContain(url);
    expect(mail.html).toContain(url.replace(/&/g, "&amp;")); // & is escaped inside the HTML attribute
    expect(mail.html).toContain("Log in to bel-events");
  });

  it("is written in the user's language", async () => {
    expect((await buildLoginMail("fr", url)).subject).toBe("Votre connexion à bel-events");
    expect((await buildLoginMail("nl", url)).subject).toBe("Je login voor bel-events");
  });
});
