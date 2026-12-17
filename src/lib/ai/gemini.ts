import "server-only";
import {
  AiVendorError,
  OUTPUT_SCHEMA,
  systemPrompt,
  userPrompt,
  type AiChecker,
  type PageImage,
  type RawCheck,
} from "./checker";
import type { CheckRequest } from "./schema";

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 60_000;

/**
 * Google Gemini, called from our server only (the browser never talks to Google).
 * Use a PAID-tier key: on the paid tier Google does not use prompts to improve its products.
 */
export class GeminiChecker implements AiChecker {
  readonly vendor = "gemini";
  constructor(
    private apiKey: string,
    private model: string,
  ) {}

  async check(req: CheckRequest, pages: PageImage[]): Promise<RawCheck> {
    const body = {
      systemInstruction: { parts: [{ text: systemPrompt() }] },
      contents: [
        {
          role: "user",
          parts: [
            { text: userPrompt(req) },
            ...pages.map((p) => ({
              inlineData: { mimeType: p.mime, data: p.data.toString("base64") },
            })),
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
        responseSchema: OUTPUT_SCHEMA,
      },
    };

    let res: Response;
    try {
      res = await fetch(
        `${ENDPOINT}/${encodeURIComponent(this.model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(TIMEOUT_MS),
          cache: "no-store",
        },
      );
    } catch (e) {
      throw new AiVendorError(
        e instanceof Error && e.name === "TimeoutError"
          ? "timeout"
          : "unavailable",
      );
    }
    if (
      res.status === 400 ||
      res.status === 401 ||
      res.status === 403 ||
      res.status === 404
    ) {
      // Bad key, wrong model name or a request the vendor refuses. The status code only: never the body (it may echo our input).
      throw new AiVendorError("rejected", `gemini ${res.status}`);
    }
    if (!res.ok) throw new AiVendorError("unavailable", `gemini ${res.status}`);

    const json = (await res.json()) as {
      candidates?: {
        content?: { parts?: { text?: string }[] };
        finishReason?: string;
      }[];
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
        thoughtsTokenCount?: number;
      };
      modelVersion?: string;
    };
    const text =
      json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ??
      "";
    let raw: unknown = null;
    try {
      raw = JSON.parse(text);
    } catch {
      raw = null; // not JSON: buildResult sends it to the teacher
    }
    const u = json.usageMetadata ?? {};
    return {
      raw,
      model: json.modelVersion ?? this.model,
      inputTokens: u.promptTokenCount ?? 0,
      // Thinking tokens are billed as output.
      outputTokens: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
    };
  }
}
