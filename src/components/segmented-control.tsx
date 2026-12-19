import { cn } from "@/lib/utils";

/** A row of mutually exclusive buttons, for two to four short choices. */
export function SegmentedControl<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  /** Accessible name of the group. */
  label: string;
}) {
  return (
    <fieldset
      aria-label={label}
      className="inline-flex w-fit self-start rounded-lg border bg-muted/40 p-1"
    >
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            "min-h-9 rounded-md px-4 font-medium text-sm transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            o.value === value
              ? "bg-background text-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  );
}
