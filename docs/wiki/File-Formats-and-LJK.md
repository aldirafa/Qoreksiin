# File formats and LJK

## Excel answer workbook (import)

Read by `src/features/import/workbook.ts` from the first sheet of an `.xlsx` file (max 10 MB):

| Row  | Column A                | Column B (optional) | Following columns         |
| ---- | ----------------------- | ------------------- | ------------------------- |
| 1    | `Nama`                  | `Kelas`             | question numbers 1, 2, 3… |
| 2    | any label, e.g. `KUNCI` | empty               | answer key (A–E)          |
| 3 on | student name            | student class       | student answers           |

- Blank cells and `-` mean "not answered". Lower case is accepted.
- Problems (missing key, answers outside A–E, missing names) do not reject the file; they are reported as issues in the editor.
- The template the app offers (`features/import/template-download.tsx`) has a data-validation dropdown of A–E in each answer cell.

## Excel class roster (import)

Read by `src/features/classes/roster-workbook.ts`. The header row (`No`, `Nama`, `Kelas`, in any order) is searched for in the first 10 rows, so a title above the table is fine. `No` is the attendance number (1–99). Without a header the sheet is parsed like pasted text: one student per row, optionally starting with a number.

## `.qoreksiin` exam file

A UTF-8 JSON file (`src/features/exams/exam-file.ts`). The same text is stored in the `data` column of the `exams` table.

```json
{
  "format": "qoreksiin.exam",
  "version": 1,
  "id": "…",
  "exam": {
    "title": "UH IPA Bab 1",
    "subject": "IPA",
    "date": "2026-12-20",
    "createdAt": "2026-12-20T03:00:00.000Z",
    "updatedAt": "2026-12-20T03:10:00.000Z",
    "answerKey": ["B", "D", "A"],
    "sheets": [
      {
        "id": "…",
        "name": "Ani Rahmawati",
        "className": "VII-A",
        "absen": 1,
        "answers": ["B", "", "C"]
      }
    ],
    "rules": {
      "optionCount": 5,
      "correctPoints": 1,
      "wrongPoints": 0,
      "blankPoints": 0,
      "guessCorrection": false,
      "questionWeights": [1, 1, 1],
      "minMark": 0,
      "maxMark": 100,
      "decimals": 0,
      "passingMark": 75
    },
    "ljk": { "tag": 42, "codes": { "<sheet id>": 1 } },
    "objectives": {
      "list": [
        { "id": "…", "code": "TP 7.1", "description": "Menjelaskan ciri-ciri makhluk hidup" }
      ],
      "byQuestion": ["<objective id>", "<objective id>", ""],
      "threshold": null,
      "bands": [40, 65, 85]
    }
  }
}
```

- `ljk` and `objectives` are optional.
- Readers are lenient: missing or invalid fields fall back to defaults, and arrays are resized to the number of questions. A file whose `version` is newer than the app supports is rejected with a "please update" message.
- Max file size: 20 MB.
- **Compatibility rule:** only add optional fields. If a change cannot be read by older versions, bump `version` and keep reading the old one.

Saved class rosters (`qoreksiin.class`) and objective banks (`qoreksiin.objectives`) are stored the same way in their tables' `data` column, as `{ "format", "version", …fields }` without the nested `exam` object.

## LJK (answer sheet)

The sheet is one A4 portrait page. All geometry, in millimetres from the top-left corner, is in `src/features/ljk/layout.ts`; the PDF generator (`ljk-pdf.ts`) and the reader (`omr.ts`) both use it, so change it only there.

| Element           | Position / size                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------- |
| Corner markers    | 8 mm solid squares centred at (15, 15), (195, 15), (195, 282), (15, 282)                              |
| Orientation mark  | 4 mm square at (27, 15), next to the top-left marker                                                  |
| Sheet code        | 16 boxes of 4 mm at y = 24, from x = 100, every 5.5 mm                                                |
| Attendance number | two columns of bubbles 0–9 at x = 174 and 182, from y = 36, every 4.6 mm                              |
| Answers           | 4 columns × 25 rows (max 100 questions), bubbles 4.6 mm, 6.5 mm apart, rows 7.6 mm apart, from y = 88 |

### Sheet code

Named sheets carry a 16-bit code in the row of boxes:

- 6 bits: **exam tag** (1–63), random per exam, stored in `ljk.tag`.
- 9 bits: **student code** (1–511), stored per sheet in `ljk.codes`. Codes already handed out are kept, so reprinting does not invalidate sheets that were printed earlier.
- 1 bit: even parity.

All boxes empty means a blank sheet (the student fills in the attendance number). A parity error or a zero tag/code makes the code unreadable; a valid code with another exam's tag is reported as "LJK ujian lain".

### Matching a sheet to a student

1. Named sheet: by code.
2. Blank sheet: by attendance number within the class chosen in the scan card. If any student in that class has an `absen`, the number must match it; otherwise the number is the student's position in the class.
3. Otherwise the teacher picks the student, or the sheet becomes a new student.
