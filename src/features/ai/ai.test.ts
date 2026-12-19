import { describe, expect, it } from "vitest";
import { parseAiReading, readingPrompt } from "./prompt";
import { AiError, buildRequest, chatCompletionsUrl, replyText } from "./providers";

const input = { model: "", prompt: "P", imageBase64: "QUJD" };

function code(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof AiError) return e.code;
    throw e;
  }
  return "none";
}

describe("buildRequest", () => {
  it("builds a Gemini request with the image inline and JSON replies", () => {
    const r = buildRequest({ ...input, provider: "gemini" });
    expect(r.url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
    );
    const body = JSON.parse(r.body);
    expect(body.contents[0].parts[0].inline_data).toEqual({
      mime_type: "image/jpeg",
      data: "QUJD",
    });
    expect(body.generationConfig.responseMimeType).toBe("application/json");
  });

  it("builds a Claude request with fallbacks only for models that take them", () => {
    const r = buildRequest({ ...input, provider: "anthropic" });
    expect(r.url).toBe("https://api.anthropic.com/v1/messages");
    expect(r.headers).toEqual([
      ["anthropic-version", "2026-10-21"],
      ["anthropic-beta", "server-side-fallback-2026-07-01"],
    ]);
    const body = JSON.parse(r.body);
    expect(body.model).toBe("claude-opus-5-5");
    expect(body.fallbacks).toBe("default");
    expect(body.messages[0].content[0].source).toEqual({
      type: "base64",
      media_type: "image/jpeg",
      data: "QUJD",
    });
    const haiku = buildRequest({ ...input, provider: "anthropic", model: "claude-haiku-5-5" });
    expect(JSON.parse(haiku.body).fallbacks).toBeUndefined();
    expect(haiku.headers).toHaveLength(1);
  });

  it("builds OpenAI-compatible requests for OpenRouter and custom servers", () => {
    const r = buildRequest({ ...input, provider: "openrouter" });
    const body = JSON.parse(r.body);
    expect(body.model).toBe("openrouter/free");
    expect(body.messages[0].content[1].image_url.url).toBe("data:image/jpeg;base64,QUJD");
    const custom = buildRequest({
      ...input,
      provider: "custom",
      model: "llava",
      baseUrl: "http://localhost:11434/v1/",
    });
    expect(custom.url).toBe("http://localhost:11434/v1/chat/completions");
    expect(chatCompletionsUrl("https://x.test/v1/chat/completions")).toBe(
      "https://x.test/v1/chat/completions",
    );
  });
});

describe("replyText", () => {
  it("reads each provider's text", () => {
    expect(
      replyText(
        "gemini",
        200,
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "x", thought: true }, { text: "{}" }] } }],
        }),
      ),
    ).toBe("{}");
    expect(
      replyText(
        "anthropic",
        200,
        JSON.stringify({
          content: [
            { type: "thinking", thinking: "" },
            { type: "text", text: "ok" },
          ],
        }),
      ),
    ).toBe("ok");
    expect(
      replyText("openrouter", 200, JSON.stringify({ choices: [{ message: { content: "hi" } }] })),
    ).toBe("hi");
  });

  it("turns failures into codes", () => {
    expect(code(() => replyText("gemini", 401, '{"error":{"message":"bad key"}}'))).toBe("auth");
    expect(code(() => replyText("openrouter", 429, "{}"))).toBe("rateLimit");
    expect(code(() => replyText("anthropic", 404, '{"error":{"message":"model: x"}}'))).toBe(
      "model",
    );
    expect(code(() => replyText("anthropic", 200, '{"stop_reason":"refusal","content":[]}'))).toBe(
      "refusal",
    );
    expect(code(() => replyText("custom", 200, "not json"))).toBe("badReply");
    expect(code(() => replyText("openrouter", 200, '{"error":{"message":"busy"}}'))).toBe("server");
  });
});

describe("parseAiReading", () => {
  it("reads answers, names and doubtful marks", () => {
    const reply =
      'Here you go:\n```json\n{"student_name": "Ani", "class_name": null, "answers": {"1": "a", "2": "", "3": "?", "4": "CA", "5": "F"}}\n```';
    expect(parseAiReading(reply, 6, 5)).toEqual({
      name: "Ani",
      className: null,
      answers: ["A", "", "", "AC", "", ""],
      flags: ["ok", "ok", "unclear", "multiple", "unclear", "unclear"],
    });
  });

  it("accepts a list of answers and rejects replies without JSON", () => {
    expect(parseAiReading('{"answers": ["B", "D"]}', 2, 4)?.answers).toEqual(["B", "D"]);
    expect(parseAiReading('{"answers": [{"q": 2, "a": "C"}]}', 2, 4)?.answers).toEqual(["", "C"]);
    expect(parseAiReading('{"answers": ["E"]}', 1, 4)?.flags).toEqual(["unclear"]);
    expect(parseAiReading("I cannot read this.", 2, 4)).toBeNull();
  });

  it("asks only for the marks, for every question", () => {
    const p = readingPrompt(40, 4);
    expect(p).toContain("options A to D");
    expect(p).toContain("from 1 to 40");
    expect(p).toContain("do not guess");
  });
});
