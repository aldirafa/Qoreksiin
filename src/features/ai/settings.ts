import { AI_PROVIDERS, type AiProvider, isProvider } from "./providers";

const STORAGE_KEY = "qoreksiin.ai";

/** Chosen provider and models. Keys are not here: they live in the system keychain. */
export interface AiSettings {
  provider: AiProvider;
  /** Model per provider; empty means the provider's default. */
  models: Record<AiProvider, string>;
  /** Base URL of the custom OpenAI-compatible server. */
  customBaseUrl: string;
  /** When the teacher agreed to send photos to each provider (ISO date), or absent. */
  consent: Partial<Record<AiProvider, string>>;
}

export function defaultAiSettings(): AiSettings {
  return {
    provider: "gemini",
    models: { gemini: "", openrouter: "", anthropic: "", custom: "" },
    customBaseUrl: "",
    consent: {},
  };
}

export function loadAiSettings(storage: Storage = localStorage): AiSettings {
  const settings = defaultAiSettings();
  try {
    const raw = JSON.parse(storage.getItem(STORAGE_KEY) ?? "null");
    if (typeof raw !== "object" || raw === null) return settings;
    if (isProvider(raw.provider)) settings.provider = raw.provider;
    for (const p of AI_PROVIDERS) {
      const model = raw.models?.[p];
      if (typeof model === "string") settings.models[p] = model;
      const consent = raw.consent?.[p];
      if (typeof consent === "string") settings.consent[p] = consent;
    }
    if (typeof raw.customBaseUrl === "string") settings.customBaseUrl = raw.customBaseUrl;
  } catch {
    // Unreadable settings: start again from the defaults.
  }
  return settings;
}

export function saveAiSettings(settings: AiSettings, storage: Storage = localStorage) {
  storage.setItem(STORAGE_KEY, JSON.stringify(settings));
}
