// The three translation files must have exactly the same keys (task 019): a key missing in fr.json would show
// "details.rows.director" on the French site instead of a label.
import { describe, expect, it } from "vitest";
import en from "../../translations/en.json";
import fr from "../../translations/fr.json";
import nl from "../../translations/nl.json";

/** { a: { b: "x", c: "y" } } → ["a.b", "a.c"] */
function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "object" && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("messages", () => {
  it.each([
    ["fr", fr],
    ["nl", nl],
  ])("%s.json has the same keys as en.json", (_, messages) => {
    expect(keys(messages).sort()).toEqual(keys(en).sort());
  });

  it("has a label for every event category", () => {
    expect(Object.keys(en.categories)).toEqual([
      "concert", "movie", "theatre", "comedy", "dance", "exhibition", "festival", "workshop", "other",
    ]);
  });
});
