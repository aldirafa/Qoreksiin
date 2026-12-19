import { type ComponentProps, useEffect, useState } from "react";
import { Input } from "@/components/ui/input";

/** Parses "2,5", "2.5", "-1" and " 3 "; null when the text is not a number. */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(",", ".");
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/**
 * A number input that accepts a decimal comma and lets the teacher type freely: `onValueChange`
 * fires only with valid numbers, and the field is marked invalid meanwhile.
 */
export function NumberField({
  value,
  onValueChange,
  min,
  max,
  ...props
}: Omit<ComponentProps<typeof Input>, "value" | "onChange" | "min" | "max" | "type"> & {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
}) {
  const [text, setText] = useState(() => formatInput(value));

  // Follow changes made elsewhere (e.g. a preset), unless the text already means this value.
  useEffect(() => {
    setText((t) => (parseNumber(t) === value ? t : formatInput(value)));
  }, [value]);

  const parsed = parseNumber(text);
  const valid =
    parsed !== null && (min === undefined || parsed >= min) && (max === undefined || parsed <= max);

  return (
    <Input
      inputMode="decimal"
      value={text}
      aria-invalid={!valid || props["aria-invalid"] === true}
      onChange={(e) => {
        setText(e.target.value);
        const n = parseNumber(e.target.value);
        if (n !== null && (min === undefined || n >= min) && (max === undefined || n <= max)) {
          onValueChange(n);
        }
      }}
      onBlur={() => {
        if (!valid) setText(formatInput(value));
      }}
      {...props}
    />
  );
}

function formatInput(value: number): string {
  return Number.isFinite(value) ? String(value) : "";
}
