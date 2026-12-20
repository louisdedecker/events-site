// The cell's main action, ▶ Preview: shadcn's Button (the brand teal), round. 96 × 36px on a computer; on a phone it
// takes the rest of the button line.
import { PlayIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { DataAttributes } from "./data-attributes";

export function PreviewButtonLook({
  artist,
  onClick,
  data,
}: {
  /** whose songs it plays (previewArtist, lib/events/cell-event.ts) */
  artist: string;
  onClick: () => void;
  data?: DataAttributes;
}) {
  const t = useTranslations("card");
  return (
    <Button
      type="button"
      onClick={onClick}
      aria-label={t("previewLabel", { artist })}
      aria-haspopup="dialog"
      {...data}
      className="h-9 w-24 rounded-full max-sm:w-auto max-sm:min-w-0 max-sm:flex-1"
    >
      <PlayIcon aria-hidden="true" fill="currentColor" className="size-3" /> {t("preview")}
    </Button>
  );
}
