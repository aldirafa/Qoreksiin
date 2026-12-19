import { cn } from "@/lib/utils";

const LETTER_CLASSES: Record<string, string> = {
  A: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
  B: "bg-red-500/15 text-red-700 dark:text-red-300",
  C: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  D: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  E: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
};

/** An answer option shown as a colored square; each letter keeps its color across the app. */
export function LetterBadge({
  letter,
  correct,
  className,
}: {
  /** The option, or "" for a blank answer. */
  letter: string;
  /** Rings the badge to mark the correct option. */
  correct?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex size-7 shrink-0 items-center justify-center rounded-md font-mono font-semibold text-sm",
        LETTER_CLASSES[letter] ?? "bg-muted text-muted-foreground",
        correct && "ring-2 ring-current/40",
        className,
      )}
    >
      {letter || "–"}
    </span>
  );
}
