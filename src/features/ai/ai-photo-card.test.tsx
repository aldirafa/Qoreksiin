import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setLanguage } from "@/i18n";
import { AiPhotoCard } from "./ai-photo-card";
import { type AiSettings, defaultAiSettings } from "./settings";

const keys = new Map<string, string>();
vi.mock("@/lib/tauri", () => ({ inDesktop: () => true }));
vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(async (command: string, args: { provider: string; key?: string }) => {
    if (command === "ai_key_status") return keys.has(args.provider);
    if (command === "ai_key_save") {
      if (!args.key?.trim()) throw "badKey";
      keys.set(args.provider, args.key);
      return null;
    }
    if (command === "ai_key_delete") {
      keys.delete(args.provider);
      return null;
    }
    throw new Error(command);
  }),
}));

function Harness({ onFiles }: { onFiles: (files: File[]) => void }) {
  const [settings, setSettings] = useState<AiSettings>(defaultAiSettings());
  return (
    <AiPhotoCard
      settings={settings}
      onSettingsChange={setSettings}
      onFiles={onFiles}
      disabled={null}
    />
  );
}

describe("AiPhotoCard", () => {
  beforeEach(async () => {
    keys.clear();
    await setLanguage("id");
  });

  it("asks for a key and consent before photos can be sent", async () => {
    const onFiles = vi.fn();
    render(<Harness onFiles={onFiles} />);

    const drop = screen.getByRole("button", { name: /Tarik foto ke sini untuk dibaca AI/ });
    expect(drop).toBeDisabled();
    expect(screen.getByPlaceholderText("gemini-3.8-flash")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dapatkan API key" })).toHaveAttribute(
      "href",
      "https://aistudio.google.com/apikey",
    );

    await userEvent.type(screen.getByLabelText("API key"), "AIza-test");
    await userEvent.click(screen.getByRole("button", { name: "Simpan key" }));
    expect(keys.get("gemini")).toBe("AIza-test");
    expect(
      await screen.findByText(/Google Gemini · gemini-3.8-flash · key tersimpan/),
    ).toBeVisible();
    expect(drop).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Saya setuju, pakai Google Gemini" }));
    expect(drop).toBeEnabled();
    const photo = new File(["x"], "ani.jpg", { type: "image/jpeg" });
    await userEvent.upload(screen.getByLabelText("Pilih foto atau PDF untuk dibaca AI"), photo);
    expect(onFiles).toHaveBeenCalledWith([photo]);

    await userEvent.click(screen.getByRole("button", { name: "Cabut izin" }));
    expect(drop).toBeDisabled();
  });

  it("lets the teacher change the model and delete the key", async () => {
    keys.set("gemini", "k");
    render(<Harness onFiles={vi.fn()} />);
    await userEvent.click(await screen.findByRole("button", { name: "Ubah" }));
    await userEvent.type(screen.getByLabelText("Model"), "gemini-3.6-flash");
    await userEvent.click(screen.getByRole("button", { name: "Hapus key" }));
    expect(keys.has("gemini")).toBe(false);
    expect(await screen.findByRole("button", { name: "Simpan key" })).toBeDisabled();
  });
});
