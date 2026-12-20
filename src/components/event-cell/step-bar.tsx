// The bar at the bottom of the preview: ‹ on the left, › on the right, and on a phone the hint "Swipe for more events"
// in the middle. Behind them, the bar fills with a light teal from the left, as far as the event shown in the whole
// list. An arrow with nothing further is not shown, its place stays empty (the hint doesn't move).
// Shown on a phone or in a narrow window only, unless `className` says otherwise ("flex": always).
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function StepBar({
  hasPrev,
  hasNext,
  disabled,
  onStep,
  progress,
  className,
}: {
  hasPrev: boolean;
  hasNext: boolean;
  /** while other events load */
  disabled: boolean;
  onStep: (delta: -1 | 1) => void;
  /** the place of the event in the whole list, 0–1 */
  progress: number;
  className?: string;
}) {
  const t = useTranslations("preview");
  const arrow = "relative size-11 rounded-full disabled:cursor-wait";
  return (
    <div
      className={cn(
        "relative hidden shrink-0 items-center justify-between gap-2 border-t px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] max-sm:flex phone:flex",
        className,
      )}
    >
      {/* the progress: behind the arrows and the hint (they are `relative`, so they paint over it) */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-primary/15 transition-[width] duration-300"
        style={{ width: `${Math.min(100, progress * 100)}%` }}
      />
      {hasPrev ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onStep(-1)}
          disabled={disabled}
          aria-label={t("previous")}
          className={arrow}
        >
          <ChevronLeftIcon aria-hidden="true" className="size-7" strokeWidth={2.5} />
        </Button>
      ) : (
        <span aria-hidden="true" className="size-11 shrink-0" />
      )}
      <p className="relative hidden text-center text-base font-medium phone:block">{t("swipeHint")}</p>
      {hasNext ? (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => onStep(1)}
          disabled={disabled}
          aria-label={t("next")}
          className={arrow}
        >
          <ChevronRightIcon aria-hidden="true" className="size-7" strokeWidth={2.5} />
        </Button>
      ) : (
        <span aria-hidden="true" className="size-11 shrink-0" />
      )}
    </div>
  );
}
