import { type KeyboardEvent, type Ref, useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatAnswerString, isOption, normalizeAnswer, parseAnswerString } from "./document";

const sameAnswers = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/**
 * Answers typed as one string, one letter per question ("ABCD-A"). The text the teacher types is
 * kept as is while it means the same answers, so a trailing "-" does not vanish mid-typing.
 */
export function AnswerStringInput({
  answers,
  onChange,
  onEnter,
  invalid,
  inputRef,
  className,
  ...props
}: {
  answers: readonly string[];
  onChange: (answers: string[]) => void;
  /** Called on Enter, e.g. to move to the next student. */
  onEnter?: () => void;
  invalid?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  className?: string;
  "aria-label": string;
  placeholder?: string;
}) {
  const [text, setText] = useState(() => formatAnswerString(answers));

  useEffect(() => {
    setText((t) =>
      sameAnswers(parseAnswerString(t, answers.length), answers) ? t : formatAnswerString(answers),
    );
  }, [answers]);

  return (
    <Input
      ref={inputRef}
      value={text}
      maxLength={answers.length}
      spellCheck={false}
      autoComplete="off"
      autoCapitalize="characters"
      aria-invalid={invalid || undefined}
      className={cn("h-11 font-mono uppercase tracking-[0.2em]", className)}
      onChange={(e) => {
        setText(e.target.value);
        onChange(parseAnswerString(e.target.value, answers.length));
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && onEnter) {
          e.preventDefault();
          onEnter();
        }
      }}
      {...props}
    />
  );
}

/**
 * One small box per question, for checking and fixing single answers. Typing a letter moves to
 * the next box; Backspace on an empty box and the arrow keys move between boxes.
 */
export function AnswerGrid({
  answers,
  onChange,
  label,
  highlight,
}: {
  answers: readonly string[];
  onChange: (answers: string[]) => void;
  /** Accessible name of each box, given the 1-based question number. */
  label: (question: number) => string;
  /** Questions (0-based) to mark, e.g. a wrong answer when checking a student. */
  highlight?: (index: number, value: string) => "invalid" | "missing" | null;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const focus = (i: number) => {
    const el = refs.current[i];
    if (el) {
      el.focus();
      el.select();
    }
  };

  const set = (i: number, value: string) => {
    const next = [...answers];
    next[i] = value;
    onChange(next);
  };

  const onKeyDown = (i: number) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      focus(i + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focus(i - 1);
    } else if (e.key === "Backspace" && answers[i] === "") {
      e.preventDefault();
      focus(i - 1);
    }
  };

  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(3.25rem,1fr))] gap-1.5">
      {answers.map((value, i) => {
        const mark = highlight?.(i, value) ?? (value !== "" && !isOption(value) ? "invalid" : null);
        return (
          <label
            // biome-ignore lint/suspicious/noArrayIndexKey: the position is the question number.
            key={i}
            className="flex flex-col items-center gap-0.5"
          >
            <span className="text-muted-foreground text-xs tabular-nums">{i + 1}</span>
            <input
              ref={(el) => {
                refs.current[i] = el;
              }}
              value={value}
              aria-label={label(i + 1)}
              aria-invalid={mark === "invalid" || undefined}
              spellCheck={false}
              autoComplete="off"
              className={cn(
                "h-10 w-full min-w-0 rounded-md border border-input bg-transparent text-center font-mono font-semibold text-base uppercase shadow-xs outline-none transition-[color,box-shadow] dark:bg-input/30",
                "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                mark === "invalid" &&
                  "border-destructive bg-destructive/10 text-destructive dark:bg-destructive/20",
                mark === "missing" && "border-dashed border-primary/70",
              )}
              onFocus={(e) => e.target.select()}
              onKeyDown={onKeyDown(i)}
              onChange={(e) => {
                const typed = e.target.value;
                const last = normalizeAnswer(typed.slice(-1));
                set(i, typed === "" ? "" : last);
                if (typed !== "") focus(i + 1);
              }}
            />
          </label>
        );
      })}
    </div>
  );
}
