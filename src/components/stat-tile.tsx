import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function StatTile({
  label,
  value,
  icon: Icon,
  hint,
  className,
}: {
  label: string;
  value: string | number;
  /** Small text under the value. */
  hint?: string;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1 rounded-lg border bg-background px-4 py-3", className)}>
      <span className="flex items-center gap-1.5 text-muted-foreground text-xs">
        {Icon && <Icon className="size-3.5" aria-hidden />}
        {label}
      </span>
      <span className="font-semibold text-2xl tabular-nums">{value}</span>
      {hint && <span className="text-muted-foreground text-xs">{hint}</span>}
    </div>
  );
}
