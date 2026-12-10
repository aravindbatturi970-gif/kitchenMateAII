export class AiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 500, code = "ai_error") {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export type AiStatus = {
  configured: boolean;
  model: string;
  visionModel: string;
  baseUrl: string;
};

export function aiStatus(): AiStatus {
  const key = process.env.OPENAI_API_KEY?.trim() ?? "";
  return {
    configured: key.length > 0,
    model: process.env.AI_MODEL?.trim() || "gpt-4o-mini",
    visionModel: process.env.AI_VISION_MODEL?.trim() || process.env.AI_MODEL?.trim() || "gpt-4o-mini",
    baseUrl: process.env.OPENAI_BASE_URL?.trim() || "https://freebuff.com/api/v1/paid",
  };
}

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
};

function endpoint(status: AiStatus): string {
  return `${status.baseUrl.replace(/\/$/, "")}/chat/completions`;
}

export async function callChat(
  messages: ChatMessage[],
  options: { model?: string; temperature?: number; maxTokens?: number; json?: boolean } = {},
): Promise<string> {
  const status = aiStatus();
  if (!status.configured) {
    throw new AiError(
      "AI features are not configured. Add OPENAI_API_KEY to your environment to enable photo scanning, voice parsing and the cooking assistant.",
      503,
      "ai_not_configured",
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(endpoint(status), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: options.model ?? status.model,
        messages,
        temperature: options.temperature ?? 0.4,
        max_tokens: options.maxTokens ?? 1200,
        ...(options.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: controller.signal,
    });

    if (response.status === 429) {
      throw new AiError("The AI service is rate limited right now. Please try again in a moment.", 429, "ai_rate_limited");
    }
    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new AiError(
        `The AI service returned an error (${response.status}). ${text.slice(0, 300)}`.trim(),
        response.status === 401 ? 502 : response.status,
        response.status === 401 ? "ai_auth_failed" : "ai_error",
      );
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) throw new AiError("The AI service returned an empty response.", 502, "ai_empty");
    return content;
  } catch (error) {
    if (error instanceof AiError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new AiError("The AI service took too long to respond. Please try again.", 504, "ai_timeout");
    }
    throw new AiError(
      "Could not reach the AI service. Check your internet connection and try again.",
      502,
      "ai_unreachable",
    );
  } finally {
    clearTimeout(timeout);
  }
}

export function extractJson<T>(text: string): T {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new AiError("The AI response was not valid JSON. Please try again.", 502, "ai_invalid_json");
  }
  try {
    return JSON.parse(trimmed.slice(start, end + 1)) as T;
  } catch {
    throw new AiError("The AI response could not be parsed. Please try again.", 502, "ai_invalid_json");
  }
}

export type VisionIngredient = { name: string; confidence: number; category: string };

const VISION_CATEGORIES = new Set([
  "vegetables",
  "fruits",
  "grains",
  "rice-cereals",
  "pulses-lentils",
  "dairy",
  "eggs",
  "meat-seafood",
  "spices",
  "oils-sauces",
  "nuts-seeds",
  "baking",
  "frozen",
  "other",
]);

export async function detectIngredientsFromImage(dataUrl: string): Promise<VisionIngredient[]> {
  const status = aiStatus();
  const raw = await callChat(
    [
      {
        role: "system",
        content:
          "You identify food ingredients in photographs for a kitchen inventory app. " +
          "Only report ingredients that are clearly visible. Never guess quantities, weights or expiry dates. " +
          'Respond with JSON only: {"ingredients":[{"name":"onion","confidence":0.9,"category":"vegetables"}]}. ' +
          "Use these categories: vegetables, fruits, grains, rice-cereals, pulses-lentils, dairy, eggs, meat-seafood, spices, oils-sauces, nuts-seeds, baking, frozen, other. " +
          "If you cannot identify any ingredients, return an empty ingredients array.",
      },
      {
        role: "user",
        content: [
          { type: "text", text: "List the visible food ingredients in this kitchen photo." },
          { type: "image_url", image_url: { url: dataUrl } },
        ],
      },
    ],
    { model: status.visionModel, temperature: 0.1, maxTokens: 600, json: true },
  );

  const parsed = extractJson<{ ingredients?: Array<{ name?: string; confidence?: number; category?: string }> }>(raw);
  const seen = new Set<string>();
  const results: VisionIngredient[] = [];
  for (const item of parsed.ingredients ?? []) {
    const name = String(item.name ?? "").trim().toLowerCase();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const category = String(item.category ?? "other").toLowerCase();
    results.push({
      name,
      confidence: Math.min(Math.max(Number(item.confidence) || 0.5, 0), 1),
      category: VISION_CATEGORIES.has(category) ? category : "other",
    });
  }
  return results.slice(0, 30);
}
