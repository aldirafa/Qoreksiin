# Contributing and releasing

## Workflow

1. Open an issue first for anything larger than a small fix, so the approach can be agreed.
2. Branch from `main`.
3. Make the change, with tests for new logic.
4. Run the checks:

   ```sh
   bun run check
   ```

   If you touched Rust, also run `cargo fmt`, `cargo clippy --all-targets -- -D warnings`, and `cargo test` in `src-tauri/`.
5. For UI changes, check light and dark mode, and both languages if you added text.
6. Open a pull request against `main`. Describe what changed and how you tested it; screenshots help for UI changes.

## Guidelines

- **Privacy first.** No telemetry, no server. Student data must not leave the device, except through the opt-in AI photo reader after the teacher's consent.
- **Every UI string in both locales** (`id.json` and `en.json`). A test fails otherwise.
- **Logic in plain `.ts` modules** with Vitest tests next to them; components stay thin.
- **Do not edit a shipped SQL migration.** Add a new one in `src-tauri/src/lib.rs`.
- **Keep files backwards compatible.** See [File formats and LJK](File-Formats-and-LJK).
- **Keep Tauri crate and npm package versions aligned** (same major.minor for `tauri`/`@tauri-apps/api` and for each plugin). `tauri build` refuses mismatched versions.
- Formatting and lint are enforced by Biome; run `bun run format` before committing.

## CI

- **CI** (`.github/workflows/ci.yml`), on pushes to `main` and on pull requests: Biome, typecheck, Vitest, frontend build; Rust `fmt`, `clippy`, and `test`.
- **Build installers** (`.github/workflows/build.yml`): run manually from the _Actions_ tab to get Windows, macOS, and Linux installers as workflow artifacts, or push a `v*` tag to create a draft release.
- **Wiki** (`.github/workflows/wiki.yml`): on pushes to `main` that touch `docs/wiki/`, copies that folder to this wiki. Edit the pages in the repository, not in the wiki web editor: changes made there are overwritten by the next sync.

## Releasing

The full steps, including the one-time signing key setup, are in [`docs/RELEASING.md`](https://github.com/aldirafa/Qoreksiin/blob/main/docs/RELEASING.md) (Indonesian). In short:

1. One time: generate an updater signing key with `bun run tauri signer generate`, store the private key and its password as the `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` repository secrets, and the public key as the `TAURI_UPDATER_PUBKEY` repository variable. Back up the private key: without it, installed apps cannot receive further updates.
2. Write the release notes in `docs/releases/vX.Y.Z.md` (named after the tag), in Indonesian plain text with `- ` lists: the app shows them verbatim as "Apa yang baru", so Markdown headings, bold, or links would show as punctuation. Bump `version` in `package.json` and merge both to `main`.
3. Push a tag `vX.Y.Z`. The build workflow creates a **draft** release with the installers, their `.sig` signatures, and `latest.json`; the notes file becomes both the release description and the `notes` in `latest.json`.
4. Check the installers and publish the release. Do not mark it as a pre-release. Editing the description on GitHub does not change `latest.json`, which was written at build time; to fix the notes in the app, delete the draft and the tag, fix the file, and tag again.

Installed apps offer the update the next time they are opened.

## License

Qoreksiin is licensed under the [GNU AGPL-3.0](https://github.com/aldirafa/Qoreksiin/blob/main/LICENSE). By contributing you agree that your contribution is released under the same license.
