import { OPTION_LETTERS } from "@/types/exam";

/**
 * What the model is asked. The photo may be a handwritten list, another school's answer sheet, or
 * the question paper with options circled: the model only reports the marks, it never answers the
 * questions itself.
 */
export function readingPrompt(questionCount: number, optionCount: 4 | 5): string {
  const last = OPTION_LETTERS[optionCount - 1];
  return `This photo shows one student's answers to a multiple-choice test with ${questionCount} questions, numbered 1 to ${questionCount}, each with options A to ${last}.
It may be any of these:
- a handwritten list on paper, such as "1. A  2. C";
- a printed answer sheet with bubbles or boxes, of any layout;
- the question paper itself, with the chosen option circled, ticked or crossed.

Report exactly what the student marked for each question. Do not work out the correct answers and do not guess.
- One clear choice: that letter.
- No answer: "".
- An answer crossed out and replaced: the final answer only.
- Two or more options marked and none crossed out: all of them, e.g. "AC".
- A mark you cannot read with confidence: "?".
The student's name and class are often written at the top; copy them as written, or use null.

Reply with JSON only, no other text, in this shape:
{"student_name": "Ani Rahmawati", "class_name": "VII-A", "answers": {"1": "A", "2": "", "3": "?"}}
Include every question from 1 to ${questionCount} in "answers".`;
}

/** Why a question needs the teacher's eye. */
export type AnswerFlag = "ok" | "multiple" | "unclear";

export interface AiReading {
  name: string | null;
  className: string | null;
  answers: string[];
  flags: AnswerFlag[];
}

/** Finds the JSON object in a reply, even inside a code fence or after a sentence. */
function jsonObject(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start < 0 || end <= start) return null;
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

const text = (v: unknown): string | null =>
  typeof v === "string" && v.trim() !== "" && v.trim().toLowerCase() !== "null" ? v.trim() : null;

/** Reads the model's JSON into one answer per question. Null when there is no usable JSON. */
export function parseAiReading(
  reply: string,
  questionCount: number,
  optionCount: 4 | 5,
): AiReading | null {
  const data = jsonObject(reply);
  if (typeof data !== "object" || data === null) return null;
  const obj = data as Record<string, unknown>;
  const raw = obj.answers;
  const byNumber = new Map<number, unknown>();
  if (Array.isArray(raw)) {
    raw.forEach((v, i) => {
      if (typeof v === "object" && v !== null && "q" in v) {
        const item = v as { q: unknown; a?: unknown; answer?: unknown };
        byNumber.set(Number(item.q), item.a ?? item.answer);
      } else byNumber.set(i + 1, v);
    });
  } else if (typeof raw === "object" && raw !== null) {
    for (const [k, v] of Object.entries(raw)) byNumber.set(Number.parseInt(k, 10), v);
  } else return null;

  const valid = new Set<string>(OPTION_LETTERS.slice(0, optionCount));
  const answers: string[] = [];
  const flags: AnswerFlag[] = [];
  for (let q = 1; q <= questionCount; q++) {
    const value = byNumber.get(q);
    const letters = typeof value === "string" ? value.toUpperCase().replace(/[^A-Z?]/g, "") : "";
    if (value === undefined || value === null || letters.includes("?")) {
      // Missing from the reply or unreadable: left blank for the teacher to fill in.
      answers.push("");
      flags.push(value === undefined || letters.includes("?") ? "unclear" : "ok");
    } else if ([...letters].some((l) => !valid.has(l))) {
      answers.push("");
      flags.push("unclear");
    } else {
      const unique = [...new Set(letters)].sort().join("");
      answers.push(unique);
      flags.push(unique.length > 1 ? "multiple" : "ok");
    }
  }
  return {
    name: text(obj.student_name ?? obj.name),
    className: text(obj.class_name ?? obj.class),
    answers,
    flags,
  };
}
