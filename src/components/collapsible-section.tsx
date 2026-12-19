import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { type ReactNode, useId, useState } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/** A card whose body opens and closes from its header. The body is not rendered while closed. */
export function CollapsibleSection({
  title,
  description,
  actions,
  defaultOpen = false,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  /** Shown at the right of the header, outside the toggle. */
  actions?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();

  return (
    <Card className={cn("gap-0 py-0", className)}>
      <div className="flex items-center gap-2 px-4 py-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-12 flex-1 items-center gap-3 rounded-md px-2 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <motion.span animate={{ rotate: open ? 0 : -90 }} transition={{ duration: 0.2 }}>
            <ChevronDown className="size-5 text-muted-foreground" aria-hidden />
          </motion.span>
          <span className="flex flex-col">
            <span className="font-semibold">{title}</span>
            {description && <span className="text-muted-foreground text-sm">{description}</span>}
          </span>
        </button>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={bodyId}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="border-t px-6 py-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}
