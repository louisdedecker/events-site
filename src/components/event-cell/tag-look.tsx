// A tag of the event cell ("Pop"). The site makes it a link (TagLink, event-card-opener.tsx), the chat plain text.

export const tagLook =
  "inline-flex h-5 items-center rounded-full bg-secondary px-2 text-[11px] leading-none text-secondary-foreground";

export function TagLook({ tag }: { tag: string }) {
  return <span className={tagLook}>{tag}</span>;
}
