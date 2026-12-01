// Who is looking at the list / overlay, and their marks (task 028). Server only.
import { getSession } from "@/lib/login/session";
import { getMarks } from "./marks";
import { NO_MARKS, type UserMarks } from "./types";

export interface Viewer {
  loggedIn: boolean;
  marks: UserMarks;
}

/** The current visitor's marks. Errors (database down…) never break the page: the list shows without marks. */
export async function getViewer(): Promise<Viewer> {
  let session = null;
  try {
    session = await getSession();
  } catch (err) {
    console.error("[marks] getSession failed", err instanceof Error ? err.message : err);
  }
  if (!session) return { loggedIn: false, marks: NO_MARKS };
  try {
    return { loggedIn: true, marks: await getMarks(session.user.id) };
  } catch (err) {
    console.error("[marks] getMarks failed", err instanceof Error ? err.message : err);
    return { loggedIn: true, marks: NO_MARKS };
  }
}
