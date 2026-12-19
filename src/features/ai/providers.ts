/** Online AI services that can read a photo of an answer sheet. */
export const AI_PROVIDERS = ["gemini", "openrouter", "anthropic", "custom"] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];

export interface ProviderInfo {
  label: string;
  /** Model used until the teacher picks another. Empty: the teacher must name one. */
  defaultModel: string;
  /** Where the teacher gets a key; null when a key is optional. */
  keyUrl: string | null;
  keyRequired: boolean;
}

export const PROVIDERS: Record<AiProvider, ProviderInfo> = {
  gemini: {
    label: "Google Gemini",
    defaultModel: "gemini-3.8-flash",
    keyUrl: "https://aistudio.google.com/apikey",
    keyRequired: true,
  },
  openrouter: {
    label: "OpenRouter",
    // Picks a free model that accepts images.
    defaultModel: "openrouter/free",
    keyUrl: "https://openrouter.ai/settings/keys",
    keyRequired: true,
  },
  anthropic: {
    label: "Anthropic (Claude)",
    defaultModel: "claude-opus-5-5",
    keyUrl: "https://platform.claude.com/settings/keys",
    keyRequired: true,
  },
  custom: {
    label: "OpenAI-compatible",
    defaultModel: "",
    keyUrl: null,
    keyRequired: false,
  },
};

export function isProvider(value: unknown): value is AiProvider {
  return (AI_PROVIDERS as readonly unknown[]).includes(value);
}

/** A request without credentials: the desktop shell adds the key and sends it. */
export interface AiRequest {
  provider: AiProvider;
  url: string;
  headers: [string, string][];
  body: string;
}

export interface RequestInput {
  provider: AiProvider;
  model: string;
  /** For the custom provider: the server's base URL, e.g. http://localhost:11434/v1. */
  baseUrl?: string;
  prompt: string;
  /** JPEG, base64 without the data: prefix. */
  imageBase64: string;
}

/** Claude models that accept the server-side refusal fallback. */
const CLAUDE_FALLBACK_MODELS = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-2",
  "claude-fable-5-1",
]);

/** The custom server's chat completions URL. */
export function chatCompletionsUrl(baseUrl: string): string {
  const base = baseUrl.trim().replace(/\/+$/, "");
  return base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
}

function openAiBody(model: string, prompt: string, imageBase64: string): string {
  return JSON.stringify({
    model,
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageBase64}` } },
        ],
      },
    ],
  });
}

export function buildRequest(input: RequestInput): AiRequest {
  const { provider, prompt, imageBase64 } = input;
  const model = input.model.trim() || PROVIDERS[provider].defaultModel;
  switch (provider) {
    case "gemini":
      return {
        provider,
        url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        headers: [],
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                { inline_data: { mime_type: "image/jpeg", data: imageBase64 } },
                { text: prompt },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
      };
    case "openrouter":
      return {
        provider,
        url: "https://openrouter.ai/api/v1/chat/completions",
        headers: [
          ["HTTP-Referer", "https://github.com/aldirafa/Qoreksiin"],
          ["X-Title", "Qoreksiin"],
        ],
        body: openAiBody(model, prompt, imageBase64),
      };
    case "anthropic": {
      const fallback = CLAUDE_FALLBACK_MODELS.has(model);
      return {
        provider,
        url: "https://api.anthropic.com/v1/messages",
        headers: [
          ["anthropic-version", "2026-10-21"],
          ...(fallback
            ? ([["anthropic-beta", "server-side-fallback-2026-07-01"]] as [string, string][])
            : []),
        ],
        body: JSON.stringify({
          model,
          max_tokens: 16000,
          // Reading marks is simple; low effort keeps it quick and cheap.
          output_config: { effort: "low" },
          ...(fallback ? { fallbacks: "default" } : {}),
          messages: [
            {
              role: "user",
              content: [
                {
                  type: "image",
                  source: { type: "base64", media_type: "image/jpeg", data: imageBase64 },
                },
                { type: "text", text: prompt },
              ],
            },
          ],
        }),
      };
    }
    case "custom":
      return {
        provider,
        url: chatCompletionsUrl(input.baseUrl ?? ""),
        headers: [],
        body: openAiBody(model, prompt, imageBase64),
      };
  }
}

/** Why a reply could not be used. */
export type AiErrorCode =
  | "desktopOnly"
  | "noKey"
  | "badUrl"
  | "keychain"
  | "network"
  | "timeout"
  | "auth"
  | "rateLimit"
  | "model"
  | "refusal"
  | "server"
  | "badReply";

export class AiError extends Error {
  constructor(
    readonly code: AiErrorCode,
    readonly detail = "",
  ) {
    super(detail ? `${code}: ${detail}` : code);
  }
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null;

function errorMessage(body: unknown): string {
  if (!isObject(body)) return "";
  const error = body.error;
  if (typeof error === "string") return error;
  if (isObject(error) && typeof error.message === "string") return error.message;
  return "";
}

/** The text of a provider's reply, or an AiError. */
export function replyText(provider: AiProvider, status: number, raw: string): string {
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    body = null;
  }
  if (status < 200 || status >= 300) {
    const detail = errorMessage(body) || raw.slice(0, 200);
    if (status === 401 || status === 403) throw new AiError("auth", detail);
    if (status === 429) throw new AiError("rateLimit", detail);
    if (status === 404) throw new AiError("model", detail);
    if (status === 400 && /model/i.test(detail)) throw new AiError("model", detail);
    throw new AiError("server", `${status} ${detail}`.trim());
  }
  if (!isObject(body)) throw new AiError("badReply");

  if (provider === "gemini") {
    const candidate = Array.isArray(body.candidates) ? body.candidates[0] : null;
    if (!isObject(candidate)) {
      const feedback = isObject(body.promptFeedback) ? body.promptFeedback.blockReason : null;
      throw new AiError(feedback ? "refusal" : "badReply", String(feedback ?? ""));
    }
    if (candidate.finishReason === "SAFETY" || candidate.finishReason === "PROHIBITED_CONTENT") {
      throw new AiError("refusal");
    }
    const parts =
      isObject(candidate.content) && Array.isArray(candidate.content.parts)
        ? candidate.content.parts
        : [];
    return parts
      .filter((p): p is Json => isObject(p) && typeof p.text === "string" && p.thought !== true)
      .map((p) => p.text as string)
      .join("");
  }

  if (provider === "anthropic") {
    if (body.stop_reason === "refusal") throw new AiError("refusal");
    const content = Array.isArray(body.content) ? body.content : [];
    return content
      .filter((b): b is Json => isObject(b) && b.type === "text" && typeof b.text === "string")
      .map((b) => b.text as string)
      .join("");
  }

  // OpenAI-compatible (OpenRouter, custom). Some servers answer 200 with an error object.
  if (body.error) throw new AiError("server", errorMessage(body));
  const choice = Array.isArray(body.choices) ? body.choices[0] : null;
  const message = isObject(choice) && isObject(choice.message) ? choice.message : null;
  if (!message) throw new AiError("badReply");
  if (typeof message.refusal === "string" && message.refusal) throw new AiError("refusal");
  const content = message.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((p): p is Json => isObject(p) && typeof p.text === "string")
      .map((p) => p.text as string)
      .join("");
  }
  throw new AiError("badReply");
}
