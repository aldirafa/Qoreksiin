import { describe, expect, it } from "vitest";
import { createDocument } from "./document";
import { ExamFileError, parseExam, serializeExam } from "./exam-file";
import { localExamStore } from "./store";

const doc = () => {
  const d = createDocument({
    title: "UH IPA",
    subject: "IPA",
    date: "2026-12-01",
    answerKey: ["A", "E"],
    sheets: [{ id: "s1", name: "Ani", className: "VII-A", answers: ["A", "B"] }],
  });
  return { ...d, rules: { ...d.rules, passingMark: 70, questionWeights: [1, 2] } };
};

function fileError(text: string): string {
  try {
    parseExam(text);
  } catch (e) {
    if (e instanceof ExamFileError) return e.code;
    throw e;
  }
  throw new Error("expected an ExamFileError");
}

describe("exam files", () => {
  it("keeps answer sheet codes, following sheets to their new ids", () => {
    const original = { ...doc(), ljk: { tag: 42, codes: { s1: 7, gone: 8 } } };
    expect(parseExam(serializeExam(original), { keepIds: true }).ljk).toEqual({
      tag: 42,
      codes: { s1: 7 },
    });
    const copy = parseExam(serializeExam(original));
    const id = copy.sheets[0]?.id ?? "";
    expect(id).not.toBe("s1");
    expect(copy.ljk).toEqual({ tag: 42, codes: { [id]: 7 } });
    expect(parseExam(serializeExam(doc())).ljk).toBeUndefined();
  });

  it("round-trips with the same ids when kept", () => {
    const original = doc();
    expect(parseExam(serializeExam(original), { keepIds: true })).toEqual(original);
  });

  it("gives an imported exam new ids", () => {
    const original = doc();
    const imported = parseExam(serializeExam(original));
    expect(imported.id).not.toBe(original.id);
    expect(imported.sheets[0]?.id).not.toBe("s1");
    expect(imported.sheets[0]?.name).toBe("Ani");
    expect(imported.rules.questionWeights).toEqual([1, 2]);
  });

  it("fills in missing or broken rules", () => {
    const text = JSON.stringify({
      format: "qoreksiin.exam",
      version: 1,
      exam: {
        title: "X",
        answerKey: ["a", "B"],
        sheets: [{ name: "Ani", answers: ["A"] }, "junk"],
        rules: { correctPoints: "4", decimals: 3, questionWeights: [2] },
      },
    });
    const exam = parseExam(text);
    expect(exam.answerKey).toEqual(["A", "B"]);
    expect(exam.sheets).toHaveLength(1);
    expect(exam.sheets[0]?.answers).toEqual(["A", ""]);
    expect(exam.rules).toMatchObject({ correctPoints: 1, decimals: 0, questionWeights: [2, 1] });
  });

  it("rejects other files", () => {
    expect(fileError("not json")).toBe("notExamFile");
    expect(fileError(JSON.stringify({ format: "other" }))).toBe("notExamFile");
    expect(fileError(JSON.stringify({ format: "qoreksiin.exam", version: 99 }))).toBe(
      "newerVersion",
    );
    expect(fileError(JSON.stringify({ format: "qoreksiin.exam", version: 1, exam: {} }))).toBe(
      "invalid",
    );
  });
});

describe("localExamStore", () => {
  it("saves, lists newest first, and removes", async () => {
    const store = localExamStore();
    const a = { ...doc(), id: "a", title: "A", updatedAt: "2026-12-01T00:00:00.000Z" };
    const b = { ...doc(), id: "b", title: "B", updatedAt: "2026-12-02T00:00:00.000Z" };
    await store.save(a);
    await store.save(b);
    expect((await store.list()).map((s) => s.title)).toEqual(["B", "A"]);
    expect(await store.get("a")).toEqual(a);

    await store.save({ ...a, title: "A2", updatedAt: "2026-12-03T00:00:00.000Z" });
    expect((await store.list()).map((s) => s.title)).toEqual(["A2", "B"]);

    await store.remove("b");
    expect((await store.list()).map((s) => s.id)).toEqual(["a"]);
    expect(await store.get("b")).toBeNull();
  });
});
