// Keeps the MCP handler in memory (task 030). mcp-handler takes the server's `instructions` as a fixed text when the
// handler is created, and ours name the venues: a new venue needs a new handler. No cron: the venues are checked
// when a request arrives, at most once per `maxAgeMs`. One container on Coolify, so the server's memory is enough.

interface Options<V, H> {
  /** Reads the venues (one small query). */
  load: () => Promise<V[]>;
  /** Builds a handler that names these venues. */
  make: (venues: V[]) => H;
  maxAgeMs: number;
  /** The clock; passed in by the tests. */
  now?: () => number;
}

/** Returns `get()`: the current handler, rebuilt when the venues changed. */
export function createHandlerCache<V, H>({ load, make, maxAgeMs, now = Date.now }: Options<V, H>) {
  let cached: { key: string; handler: H; checkedAt: number } | undefined;

  return async function get(): Promise<H> {
    if (cached && now() - cached.checkedAt < maxAgeMs) return cached.handler;
    let venues: V[];
    try {
      venues = await load();
    } catch (err) {
      // database down: the server still answers (tools/list…), and the next request asks for the venues again
      console.error("[mcp] venues for the instructions not read", err);
      return cached?.handler ?? make([]);
    }
    const key = JSON.stringify(venues);
    cached = { key, handler: cached?.key === key ? cached.handler : make(venues), checkedAt: now() };
    return cached.handler;
  };
}
