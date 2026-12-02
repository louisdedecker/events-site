/** "ab:123" → "ab": the venue's code, as in the venue filter (an event id is "<venue code>:<id on the venue's site>"). */
export function venueCode(eventId: string): string {
  return eventId.split(":")[0];
}
