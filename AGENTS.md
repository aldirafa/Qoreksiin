# Qoreksiin

Desktop app (Tauri 2 + Vite + React + TypeScript) for checking traditional multiple-choice tests (one correct answer, options A–D or A–E) and analyzing items. Target users are teachers in Indonesia. Sister app: Qoreksian (essays, `aldirafa/examessayhelper`); keep the two visually consistent.

- Package manager is **bun**. Run `bun run check` (Biome lint, `tsc`, Vitest) before committing; for Rust, `cargo fmt` and `cargo clippy --all-targets -- -D warnings` in `src-tauri/`.
- Everything runs on the teacher's device: no server, no API routes. Student data never leaves the device unless the teacher opts into an online AI feature.
- Read `docs/PLAN.md` for scope and phases.

## Code layout

- `src/types/`: shared data types (exam, answer sheet, results). Refer to them before adding new ones.
- `src/components/ui/`: shadcn/ui primitives (same as Qoreksian). Prefer them over hand-rolled controls.
- `src/components/`: reusable app components (collapsible section, letter badge, copy-as-image button…). New reusable UI goes here.
- `src/features/<feature>/`: pages and logic per feature. Keep logic in plain `.ts` modules with Vitest tests next to them.
- `src/i18n/locales/{id,en}.json`: all UI text. Every key must exist in both files (a test checks this). Indonesian is the default.

## Design language

- Tailwind CSS v4 with the theme tokens in `src/index.css`, and Motion for animation.
- Neutral surfaces like Qoreksian, with Qoreksiin's red/orange/purple accent: `primary` is orange-red, `bg-brand-gradient` is the red → orange → purple gradient.
- Leave breathing space and make targets comfortable for touch (≥ 44 px tall for main actions).
- Always check both light and dark mode.
