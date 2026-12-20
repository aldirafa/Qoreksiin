# Developer guide

Qoreksiin is a desktop app built with **Tauri 2** (Rust) and **Vite + React 19 + TypeScript**. Everything runs on the teacher's device: there is no server and no API routes. Student data never leaves the device unless the teacher opts into the online AI photo reader.

The user-facing UI and the teacher guide are in Indonesian (with an English translation of the UI). Code, comments, commit messages, and these developer pages are in English.

See also: [Architecture](Architecture) · [File formats and LJK](File-Formats-and-LJK) · [Contributing and releasing](Contributing)

## Prerequisites

- [bun](https://bun.sh) 1.3+ (the package manager and script runner; do not use npm or yarn)
- [Rust](https://rustup.rs) 1.92+ (stable)
- Tauri's system libraries: see [Tauri prerequisites](https://tauri.app/start/prerequisites/). On Ubuntu/Debian:

  ```sh
  sudo apt install libwebkit2gtk-4.1-dev libdbus-1-dev libayatana-appindicator3-dev librsvg2-dev libxdo-dev build-essential
  ```

  On Windows you need the Microsoft C++ Build Tools and WebView2 (preinstalled on Windows 11); on macOS, the Xcode command line tools.

## Getting started

```sh
git clone https://github.com/aldirafa/Qoreksiin.git
cd Qoreksiin
bun install
bun run app:dev
```

`bun run app:dev` compiles the Rust side (slow the first time) and opens the desktop app with hot reload for the frontend.

## Commands

| Command              | What it does                                                                                                                                                         |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `bun run app:dev`    | Desktop app with hot reload                                                                                                                                          |
| `bun run dev`        | UI only, in a browser at <http://localhost:1420>. Desktop features (SQLite, keychain, updater, native save dialogs) are unavailable or fall back to browser storage. |
| `bun run check`      | Biome lint, `tsc` typecheck, and Vitest. **Run before every commit.**                                                                                                |
| `bun run format`     | Format and fix with Biome                                                                                                                                            |
| `bun run test:watch` | Vitest in watch mode                                                                                                                                                 |
| `bun run build`      | Typecheck and build the frontend into `dist/`                                                                                                                        |
| `bun run app:build`  | Build installers for the current OS into `src-tauri/target/release/bundle/`                                                                                          |

Rust, from `src-tauri/`:

```sh
cargo fmt
cargo clippy --all-targets -- -D warnings
cargo test
```

`tauri::generate_context!` embeds the built frontend, so run `bun run build` once before `cargo clippy` or `cargo test` on a fresh clone.

## Browser preview vs desktop

`bun run dev` is the fastest loop for UI work and is what the screenshots in this wiki were taken from. Code that needs the desktop shell checks `inDesktop()` from `src/lib/tauri.ts` and degrades gracefully:

| Feature                               | Desktop                                            | Browser preview  |
| ------------------------------------- | -------------------------------------------------- | ---------------- |
| Saved exams, classes, objective banks | SQLite (`tauri-plugin-sql`)                        | `localStorage`   |
| Saving files                          | Native save dialog (`plugin-dialog` + `plugin-fs`) | Browser download |
| AI photo reader                       | Keys in the OS keychain, requests sent from Rust   | Not available    |
| Updates                               | `tauri-plugin-updater`                             | Hidden           |

To test desktop-only UI in a browser (for example in Playwright), you can stub `window.__TAURI_INTERNALS__.invoke` and answer the commands the page calls.

## Tests

- Vitest with jsdom. Tests live next to the code as `*.test.ts(x)`.
- Keep logic in plain `.ts` modules (scoring, analysis, parsing, OMR) so it can be tested without rendering.
- `src/i18n` has a test that every key exists in both `id.json` and `en.json`.
- The OMR reader is tested against synthetic sheets rendered by `src/features/ljk/test-sheet.ts`, including rotation, perspective, faint and double marks.
- Rust: `cargo test` covers the AI request guard (keys only go to their provider's host) and that SQL migrations are numbered in order.

## Conventions

- **UI text** goes in `src/i18n/locales/{id,en}.json`; never hard-code strings. Indonesian is the default. Plurals use `_one`/`_other` keys in both files.
- **Components**: prefer the shadcn/ui primitives in `src/components/ui/` and the shared components in `src/components/`.
- **Styling**: Tailwind CSS v4 with the theme tokens in `src/index.css`. `primary` is the orange-red accent; `bg-brand-gradient` is the red → orange → purple gradient. Keep main actions at least 44 px tall, and check both light and dark mode.
- **Sister app**: Qoreksian (essays) shares the look and tooling; keep the two consistent.
