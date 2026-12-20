// The migration 0008 (feature 004) on old data: likes, dislikes and pasted artists become one state per artist.
// The shared test database is already migrated, so this file makes its own, at the version before.
import { readdirSync, readFileSync } from "node:fs";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { artistMatchKey, cleanArtistName } from "@/lib/your-artists/names";

const DB = "bel_events_test_migration";
const url = (db: string) => Object.assign(new URL(process.env.DATABASE_URL!), { pathname: `/${db}` }).toString();

// every kind of name the SQL has to give the same key as artistMatchKey
const NAMES = [
  "The Black Keys", "Angèle", "Ange\u0300le", "AC/DC", "!!!", "KoЯn", "Mø", "Ærø", "Cœur de Pirate", "Weiß", "Đorđe",
  "Łona", "Sigur Rós & Guðrún", "Þórr", "방탄소년단", "뉴진스", "Кино", "Йорш", "椎名林檎", "M", "The The", "The", "311",
  "The  Nits", "The\u00a0Kooks", "Hubert \t Félix\u2003Thiéfaine", "Theo", "Tyler, The Creator", "İlhan", "ΑΣ", "Ǿ", "é",
  "\u201cWeird Al\u201d", "P!nk", "🎸", "\ufeffMoby",
];

describe("migration 0008: liked / disliked and pasted artists merged", () => {
  let admin: Client;
  let db: Client;

  async function run(files: string[]) {
    for (const file of files) {
      await db.query("begin");
      // like drizzle's migrate(): one statement after the other, in a transaction
      for (const s of readFileSync(`drizzle/${file}`, "utf8").split("--> statement-breakpoint")) await db.query(s);
      await db.query("commit");
    }
  }
  const react = (user: string, name: string, reaction: string, day: string) =>
    db.query("insert into user_artist_reactions values ($1, $2, $3, $4, $5)", [user, name.trim().toLowerCase(), name.trim(), reaction, day]);
  async function paste(user: string, name: string) {
    await db.query("insert into artists (name) values ($1) on conflict do nothing", [cleanArtistName(name)]);
    await db.query("insert into user_artists (user_id, artist_id) select $1, id from artists where name = $2", [user, cleanArtistName(name)]);
  }
  const listOf = async (user: string) =>
    (
      await db.query(
        `select a.match_key, r.artist_name, r.reaction from user_artist_reactions r join artists a on a.id = r.artist_id
         where user_id = $1 order by a.match_key`,
        [user],
      )
    ).rows.map((r) => [r.match_key, r.artist_name, r.reaction]);

  beforeAll(async () => {
    admin = new Client({ connectionString: url("postgres") });
    await admin.connect();
    await admin.query(`drop database if exists ${DB} with (force)`);
    await admin.query(`create database ${DB}`);
    db = new Client({ connectionString: url(DB) });
    await db.connect();
    const files = readdirSync("drizzle").filter((f) => f.endsWith(".sql")).sort();
    const merge = files.findIndex((f) => f.startsWith("0008_"));
    await run(files.slice(0, merge));
    for (const u of ["alice", "bob", "keys", "pasted"]) await db.query("insert into users (id, name, email) values ($1, '', $1)", [u]);

    await react("alice", "Lorde", "like", "2026-12-01");
    await react("alice", "Moby", "dislike", "2026-12-01");
    await react("alice", "Angèle", "like", "2026-12-01");
    // the same artist under the new rule: the most recent one wins
    await react("alice", "The Black Keys", "like", "2026-12-02");
    await react("alice", "Black Keys", "dislike", "2026-12-03");
    for (const n of ["moby", "angele", "korn", "the nits", "nits"]) await paste("alice", n);
    await react("bob", "Korn", "dislike", "2026-12-01");
    await paste("bob", "the black keys");
    for (const n of NAMES) await react("keys", n, "like", "2026-12-01");
    for (const n of new Set(NAMES.map(cleanArtistName))) await paste("pasted", n);

    await run(files.slice(merge, merge + 1));
  }, 30_000);

  afterAll(async () => {
    await db?.end();
    await admin?.query(`drop database if exists ${DB} with (force)`);
    await admin?.end();
  });

  it("keeps likes and dislikes; pasted artists are liked, except the disliked ones", async () => {
    expect(await listOf("alice")).toEqual([
      ["angele", "Angèle", "like"], // liked and pasted: one row, the typed name
      ["blackkeys", "Black Keys", "dislike"],
      ["korn", "korn", "like"],
      ["lorde", "Lorde", "like"],
      ["moby", "Moby", "dislike"],
      ["nits", expect.stringMatching(/^(the )?nits$/), "like"], // pasted twice: one row
    ]);
    expect(await listOf("bob")).toEqual([["blackkeys", "the black keys", "like"], ["korn", "Korn", "dislike"]]);
  });

  it("the keys written by the SQL are those of artistMatchKey", async () => {
    const expected = [...new Set(NAMES.map(artistMatchKey))].sort();
    expect((await listOf("keys")).map(([key]) => key).sort()).toEqual(expected);
    expect((await listOf("pasted")).map(([key]) => key).sort()).toEqual(expected);
    for (const [key, name] of await listOf("keys")) expect(artistMatchKey(name)).toBe(key);
  });

  it("one artists row per artist, the old table is gone", async () => {
    const { rows } = await db.query("select count(*)::int as n, count(distinct match_key)::int as keys from artists");
    expect(rows[0].n).toBe(rows[0].keys);
    expect((await db.query("select to_regclass('user_artists') as t")).rows[0].t).toBeNull();
  });
});
