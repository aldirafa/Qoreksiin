import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "@/i18n";
import { UpdateBanner } from "./update-banner";
import { createUpdater, type PendingUpdate, type UpdaterBackend } from "./updater";

function backend(overrides: Partial<UpdaterBackend> = {}, update: PendingUpdate | null = null) {
  return {
    configured: vi.fn(async () => true),
    check: vi.fn(async () => update),
    relaunch: vi.fn(async () => {}),
    ...overrides,
  } satisfies UpdaterBackend;
}

const pending = (install = vi.fn(async (p: (d: number, t: number | null) => void) => p(50, 100))) =>
  ({ version: "0.2.0", body: "Perbaikan", downloadAndInstall: install }) satisfies PendingUpdate;

describe("createUpdater", () => {
  it("does nothing when the build has no update key", async () => {
    const b = backend({ configured: vi.fn(async () => false) });
    const u = createUpdater(b);
    await u.check();
    expect(u.get()).toEqual({ kind: "unsupported" });
    expect(b.check).not.toHaveBeenCalled();
  });

  it("finds, then installs and restarts", async () => {
    const b = backend({}, pending());
    const u = createUpdater(b);
    await u.check();
    expect(u.get()).toEqual({
      kind: "available",
      version: "0.2.0",
      notes: "Perbaikan",
      dismissed: false,
    });
    u.dismiss();
    expect(u.get()).toMatchObject({ dismissed: true });
    const seen: string[] = [];
    u.subscribe(() => seen.push(JSON.stringify(u.get())));
    await u.install();
    expect(seen).toContain(JSON.stringify({ kind: "downloading", version: "0.2.0", percent: 50 }));
    expect(u.get()).toEqual({ kind: "restarting", version: "0.2.0" });
    expect(b.relaunch).toHaveBeenCalled();
  });

  it("stays quiet when a check on start fails, but reports a manual one", async () => {
    const b = backend({ check: vi.fn(async () => Promise.reject(new Error("offline"))) });
    const u = createUpdater(b);
    await u.check({ quiet: true });
    expect(u.get()).toEqual({ kind: "idle" });
    await u.check();
    expect(u.get()).toEqual({ kind: "failed", during: "check", message: "offline" });
  });

  it("reports a failed install", async () => {
    const u = createUpdater(
      backend({}, pending(vi.fn(async () => Promise.reject(new Error("signature"))))),
    );
    await u.check();
    await u.install();
    expect(u.get()).toEqual({ kind: "failed", during: "install", message: "signature" });
  });
});

describe("UpdateBanner", () => {
  beforeEach(() => {
    void setLanguage("id");
  });

  it("asks before installing and can be put off", async () => {
    const u = createUpdater(backend({}, pending()));
    await act(async () => {
      render(<UpdateBanner updater={u} />);
    });
    expect(await screen.findByText(/0\.2\.0/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Nanti" }));
    expect(u.get()).toMatchObject({ dismissed: true });
  });

  it("shows nothing when up to date", async () => {
    const u = createUpdater(backend());
    const { container } = await act(async () => render(<UpdateBanner updater={u} />));
    expect(u.get()).toEqual({ kind: "upToDate" });
    expect(container.textContent).toBe("");
  });
});
