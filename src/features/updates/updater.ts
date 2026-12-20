import { invoke } from "@tauri-apps/api/core";
import { useSyncExternalStore } from "react";
import { inDesktop } from "@/lib/tauri";

/** Where the app is in finding and installing an update. */
export type UpdateState =
  | { kind: "idle" }
  | { kind: "unsupported" }
  | { kind: "checking" }
  | { kind: "upToDate" }
  | { kind: "available"; version: string; notes: string; dismissed: boolean }
  | { kind: "downloading"; version: string; percent: number | null }
  | { kind: "restarting"; version: string }
  | { kind: "failed"; during: "check" | "install"; message: string };

/** What the updater needs from Tauri; replaced in tests. */
export interface UpdaterBackend {
  configured(): Promise<boolean>;
  /** The newer version, or null when this one is the latest. */
  check(): Promise<PendingUpdate | null>;
  relaunch(): Promise<void>;
}

export interface PendingUpdate {
  version: string;
  body?: string | null;
  downloadAndInstall(onProgress: (downloaded: number, total: number | null) => void): Promise<void>;
}

export const tauriBackend: UpdaterBackend = {
  async configured() {
    return inDesktop() && (await invoke<boolean>("updater_configured"));
  },
  async check() {
    const { check } = await import("@tauri-apps/plugin-updater");
    const update = await check();
    if (!update) return null;
    return {
      version: update.version,
      body: update.body,
      downloadAndInstall: async (onProgress) => {
        let total: number | null = null;
        let done = 0;
        await update.downloadAndInstall((event) => {
          if (event.event === "Started") total = event.data.contentLength ?? null;
          else if (event.event === "Progress") {
            done += event.data.chunkLength;
            onProgress(done, total);
          }
        });
      },
    };
  },
  async relaunch() {
    const { relaunch } = await import("@tauri-apps/plugin-process");
    await relaunch();
  },
};

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Finds and installs updates; one per app, shared by the banner and the About page. */
export function createUpdater(backend: UpdaterBackend) {
  let state: UpdateState = { kind: "idle" };
  let pending: PendingUpdate | null = null;
  const listeners = new Set<() => void>();
  const set = (next: UpdateState) => {
    state = next;
    for (const l of listeners) l();
  };

  return {
    get: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    /** Looks for an update. Quiet checks (on start) show nothing when they fail. */
    async check({ quiet = false } = {}) {
      if (state.kind === "checking" || state.kind === "downloading") return;
      try {
        if (!(await backend.configured())) return set({ kind: "unsupported" });
      } catch {
        return set({ kind: "unsupported" });
      }
      set({ kind: "checking" });
      try {
        pending = await backend.check();
        set(
          pending
            ? {
                kind: "available",
                version: pending.version,
                notes: pending.body?.trim() ?? "",
                dismissed: false,
              }
            : { kind: "upToDate" },
        );
      } catch (e) {
        set(quiet ? { kind: "idle" } : { kind: "failed", during: "check", message: message(e) });
      }
    },
    /** Hides the banner until the next check; the About page still offers the update. */
    dismiss() {
      if (state.kind === "available") set({ ...state, dismissed: true });
    },
    async install() {
      if (!pending) return;
      const { version } = pending;
      set({ kind: "downloading", version, percent: null });
      try {
        await pending.downloadAndInstall((done, total) =>
          set({
            kind: "downloading",
            version,
            percent: total ? Math.min(100, Math.round((done / total) * 100)) : null,
          }),
        );
        set({ kind: "restarting", version });
        await backend.relaunch();
      } catch (e) {
        set({ kind: "failed", during: "install", message: message(e) });
      }
    },
  };
}

export type Updater = ReturnType<typeof createUpdater>;

let shared: Updater | null = null;

export function appUpdater(): Updater {
  shared ??= createUpdater(tauriBackend);
  return shared;
}

export function useUpdateState(updater: Updater = appUpdater()): UpdateState {
  return useSyncExternalStore(updater.subscribe, updater.get, updater.get);
}
