// The marks of one user (task 028), as plain objects: they go from the server to the client components as props
// (a Map can't be passed to a Client Component, a plain object can).

export type Reaction = "like" | "dislike";

export interface EventMark {
  seen: boolean;
  interested: boolean;
}

export interface UserMarks {
  /** event id → its mark; an event without a row is neither seen nor interested. */
  events: Record<string, EventMark>;
  /** artist key (artistKey(name)) → like / dislike; no key = no reaction. */
  artists: Record<string, Reaction>;
  /** "Your artists" (feature 004): the names listed in the profile, as stored. */
  yourArtists: string[];
}

export const NO_MARK: EventMark = { seen: false, interested: false };
export const NO_MARKS: UserMarks = { events: {}, artists: {}, yourArtists: [] };
