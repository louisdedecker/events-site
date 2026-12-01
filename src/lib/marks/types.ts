// The marks of one user (task 028), as plain objects: they go from the server to the client components as props
// (a Map can't be passed to a Client Component, a plain object can).

export type Reaction = "like" | "dislike";

export interface EventMark {
  seen: boolean;
  attending: boolean;
}

export interface UserMarks {
  /** event id → its mark; an event without a row is neither seen nor attending. */
  events: Record<string, EventMark>;
  /** artist key (artistKey(name)) → like / dislike; no key = no reaction. */
  artists: Record<string, Reaction>;
}

export const NO_MARK: EventMark = { seen: false, attending: false };
export const NO_MARKS: UserMarks = { events: {}, artists: {} };
