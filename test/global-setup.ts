// Runs ONCE before all tests (vitest `globalSetup`): makes sure the test database exists and has the latest schema.
import { loadEnvConfig } from "@next/env";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client } from "pg";

export default async function setup() {
  loadEnvConfig(process.cwd()); // NODE_ENV=test → .env.test (real environment variables, e.g. in CI, win)
  const url = new URL(process.env.DATABASE_URL!);
  const dbName = decodeURIComponent(url.pathname.slice(1));

  // 1. Create the database if needed. CREATE DATABASE can't run inside the database itself: connect to the
  //    `postgres` maintenance database that every PostgreSQL server has.
  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const { rowCount } = await admin.query("select 1 from pg_database where datname = $1", [dbName]);
  if (!rowCount) await admin.query(`create database "${dbName.replace(/"/g, '""')}"`);
  await admin.end();

  // 2. Apply the migrations from ./drizzle, the same files prod gets (only the ones not applied yet).
  const client = new Client({ connectionString: url.toString() });
  await client.connect();
  await migrate(drizzle(client), { migrationsFolder: "./drizzle" });
  await client.end();
}
