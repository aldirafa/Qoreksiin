import { invoke } from "@tauri-apps/api/core";
import { inDesktop } from "@/lib/tauri";
import { type AiReading, parseAiReading, readingPrompt } from "./prompt";
import { AiError, type AiProvider, buildRequest, replyText } from "./providers";
import type { AiSettings } from "./settings";

/** Turns an error string from the desktop shell into an AiError. */
function shellError(error: unknown): AiError {
  const text = String(error);
  const [code, ...rest] = text.split(": ");
  const detail = rest.join(": ");
  switch (code) {
    case "noKey":
    case "badUrl":
    case "timeout":
    case "keychain":
    case "network":
      return new AiError(code, detail);
    default:
      return new AiError("server", text);
  }
}

async function call<T>(command: string, args: Record<string, unknown>): Promise<T> {
  if (!inDesktop()) throw new AiError("desktopOnly");
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw shellError(error);
  }
}

export const hasAiKey = (provider: AiProvider) => call<boolean>("ai_key_status", { provider });
export const saveAiKey = (provider: AiProvider, key: string) =>
  call<void>("ai_key_save", { provider, key });
export const deleteAiKey = (provider: AiProvider) => call<void>("ai_key_delete", { provider });

/** Sends one photo to the chosen provider and reads the answers from its reply. */
export async function readPhotoWithAi(
  settings: AiSettings,
  imageBase64: string,
  questionCount: number,
  optionCount: 4 | 5,
): Promise<AiReading> {
  const provider = settings.provider;
  const request = buildRequest({
    provider,
    model: settings.models[provider],
    baseUrl: settings.customBaseUrl,
    prompt: readingPrompt(questionCount, optionCount),
    imageBase64,
  });
  const reply = await call<{ status: number; body: string }>("ai_send", {
    provider,
    url: request.url,
    headers: request.headers,
    body: request.body,
  });
  const reading = parseAiReading(
    replyText(provider, reply.status, reply.body),
    questionCount,
    optionCount,
  );
  if (!reading) throw new AiError("badReply");
  return reading;
}
