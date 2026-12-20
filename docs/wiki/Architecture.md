# Architecture

## Overview

```
┌──────────────────────── Tauri window (WebView) ────────────────────────┐
│ React UI (src/)                                                         │
│   features/*  ── pure TS logic (scoring, analysis, OMR, parsing)        │
│        │                                                                │
│        ├── Web Worker: OMR reader (features/ljk/omr.worker.ts)          │
│        ├── tauri-plugin-sql ──► SQLite  qoreksiin.db                     │
│        ├── plugin-dialog/fs  ──► files the teacher saves or opens        │
│        └── invoke("ai_send") ─┐                                         │
└───────────────────────────────┼─────────────────────────────────────────┘
                                ▼
                Rust (src-tauri/): keychain + HTTPS to the AI provider
```

There is no backend server. The Rust side is small: it registers plugins, runs SQL migrations, and owns the AI API keys.

## Repository layout

```
src/                     React + TypeScript (Vite)
  App.tsx                shell: header, sidebar navigation, update banner, pages
  components/            reusable app components (collapsible section, letter badge, copy as image…)
  components/ui/         shadcn/ui primitives
  features/
    import/              Excel reading (ExcelJS) and the answer template
    exams/               exam document, editor, saved exams (SQLite), .qoreksiin files
    grading/             scoring rules, scoring, results view, hardest questions, per-student cards
    analysis/            item analysis (difficulty, discrimination, distractors, KR-20/21)
    objectives/          objective banks, question → objective mapping, achievement analysis
    classes/             saved class rosters
    export/              recap and student report builders
    reports/             table/report renderers to xlsx (ExcelJS), docx (docx), pdf (pdfmake)
    ljk/                 answer sheet layout, PDF generator, OMR reader (Web Worker), review UI
    ai/                  online AI photo reader: providers, prompt, settings, client
    updates/             update check and install
    about/               About page
  i18n/                  i18next setup and locales (id, en)
  lib/                   theme, file saving, copy as image, Tauri helpers, record store
  types/                 shared data types (exam, roster, objectives)
src-tauri/
  src/lib.rs             plugins, SQL migrations, app_info and updater_configured commands
  src/ai.rs              keychain commands and ai_send
  capabilities/          permissions granted to the WebView
  tauri.conf.json        app config (identifier id.qoreksiin.app, bundles, updater endpoint)
docs/
  PLAN.md                roadmap and decisions (Indonesian)
  RELEASING.md           signing key setup and release steps (Indonesian)
  wiki/                  source of this wiki
```

## Data model

The central type is `ExamDocument` (`src/types/exam.ts`):

- `answerKey: string[]`: one letter per question.
- `sheets: AnswerSheet[]`: one per student, with `name`, `className`, optional `absen` (attendance number), and `answers: string[]` (`""` for blank).
- `rules: ScoringRules`: option count, points for correct/wrong/blank, guess correction, per-question weights, mark range, decimals, optional passing mark (KKM).
- `ljk?`: exam tag and per-student codes printed on named answer sheets.
- `objectives?`: learning objectives, the objective of each question, threshold, and achievement bands.

Grading is a pure function of the document: `checkExam(exam, rules)` in `features/grading/scoring.ts` gives a `StudentResult` per sheet. Item analysis (`features/analysis/item-analysis.ts`) and objective analysis (`features/objectives/objectives.ts`) are pure functions over the same data, so the results view simply recomputes them with `useMemo` whenever the document, rules, or class filter change.

## Storage

- **SQLite** database `qoreksiin.db` in the app config directory (`%APPDATA%\id.qoreksiin.app` on Windows, `~/Library/Application Support/id.qoreksiin.app` on macOS, `~/.config/id.qoreksiin.app` on Linux), through `tauri-plugin-sql`.
- Each table stores one JSON document per row plus a few columns for listing (title, dates, counts). Exams are stored as the same JSON as a `.qoreksiin` file.
- Migrations are defined in `src-tauri/src/lib.rs`: v1 `exams`, v2 `classes`, v3 `objective_banks`. **Never edit a migration that has shipped**; its checksum is stored in the database. Add a new version instead. A test checks they are numbered in order.
- `src/lib/record-store.ts` is the generic store used by classes and objective banks: SQLite in the desktop app, `localStorage` in the browser preview, with upsert on conflict.
- Small preferences (language, theme, last scoring rules, custom point systems, AI provider settings and consent) live in `localStorage`.

## OMR (answer sheet reader)

Everything is in `src/features/ljk/` and runs in a Web Worker, offline:

1. Adaptive threshold of the grayscale image.
2. Connected components to find the four solid corner markers.
3. The small orientation mark next to the top-left marker gives the rotation (0/90/180/270°).
4. A homography (`homography.ts`) maps sheet millimetres to image pixels.
5. Each bubble's darkness is compared with the paper around it; double marks and faint marks (erasures) are flagged.
6. The code boxes (named sheets) or attendance-number bubbles (blank sheets) identify the student (`sheets.ts`).

PDFs from scanners are rasterised with pdf.js; photos and camera frames are read directly. The geometry shared by the PDF generator and the reader is in `layout.ts`; see [File formats and LJK](File-Formats-and-LJK).

## AI photo reader

- Providers: Google Gemini, OpenRouter, Anthropic, and any OpenAI-compatible server (`features/ai/providers.ts`).
- The WebView builds the request **without** the API key and calls the Rust command `ai_send`. Rust reads the key from the OS keychain (`keyring` crate), adds the provider's auth header, and sends it only if the URL belongs to that provider. Custom servers must use `https://` unless they are on localhost. Keys never enter the WebView.
- The prompt asks only for the marks the student made, as JSON. Results go into the same review list as the OMR reader.

## Updates

`tauri-plugin-updater` checks `latest.json` from the latest GitHub release on start. Updates must be signed; the public key is injected at build time from the `TAURI_UPDATER_PUBKEY` repository variable. Builds without it report `updater_configured = false` and the UI points teachers to the releases page. See [Contributing and releasing](Contributing#releasing).

## Internationalisation

i18next with `src/i18n/locales/id.json` (default) and `en.json`. The language is stored in `localStorage` as `qoreksiin.language`. Reports and exported files are produced in the current UI language.
