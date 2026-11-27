/**
 * The only place that reads process.env.
 * Values that are required use getters: they throw only when the code actually needs them,
 * so e.g. `npm run build` doesn't fail just because EVENTS_FETCH_TOKEN isn't set on the build machine.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const env = {
  get eventsDataDir(): string {
    return process.env.EVENTS_DATA_DIR ?? "/data/shared";
  },
  get eventsFetchToken(): string {
    return required("EVENTS_FETCH_TOKEN");
  },
  get databaseUrl(): string {
    return required("DATABASE_URL");
  },
};
