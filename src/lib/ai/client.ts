import type { z } from "zod";
import { getAiConfig } from "@/lib/env";

export class AiConfigError extends Error {
  readonly statusCode = 503;

  constructor(
    message = "Не настроен API-ключ AI-провайдера. Добавьте бесплатный GROQ_API_KEY или GEMINI_API_KEY в .env.local (или переменные Vercel)."
  ) {
    super(message);
    this.name = "AiConfigError";
  }
}

export class AiProviderError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 502) {
    super(message);
    this.name = "AiProviderError";
    this.statusCode = statusCode;
  }
}

type ProviderName = "groq" | "gemini" | "openrouter" | "openai";

interface ResolvedProvider {
  name: ProviderName;
  apiKey: string;
  model: string;
}

function resolveAvailableProviders(): ResolvedProvider[] {
  const cfg = getAiConfig();
  const candidates: ResolvedProvider[] = [];

  const map: Record<ProviderName, ResolvedProvider> = {
    groq: { name: "groq", apiKey: cfg.groqApiKey, model: cfg.groqModel },
    gemini: { name: "gemini", apiKey: cfg.geminiApiKey, model: cfg.geminiModel },
    openrouter: {
      name: "openrouter",
      apiKey: cfg.openrouterApiKey,
      model: cfg.openrouterModel,
    },
    openai: { name: "openai", apiKey: cfg.openaiApiKey, model: "gpt-4o-mini" },
  };

  const preferred = cfg.provider as ProviderName;
  if (map[preferred] && map[preferred].apiKey) {
    candidates.push(map[preferred]);
  }

  for (const key of ["groq", "gemini", "openrouter", "openai"] as ProviderName[]) {
    if (key !== preferred && map[key].apiKey) {
      candidates.push(map[key]);
    }
  }

  return candidates;
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    return fenced[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

async function callOpenAiCompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  extraHeaders?: Record<string, string>
): Promise<string> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new AiProviderError(
      `AI API вернул ${res.status}: ${errText.slice(0, 300)}`,
      res.status >= 400 && res.status < 500 ? 502 : 503
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new AiProviderError("AI провайдер вернул пустой ответ");
  }
  return content;
}

const GEMINI_FALLBACK_MODELS = [
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3-flash-preview",
];

async function callGeminiSingleModel(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string
): Promise<{ ok: true; content: string } | { ok: false; status: number; errText: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        temperature: 0.4,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return { ok: false, status: res.status, errText };
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!content) {
    throw new AiProviderError("Gemini API вернул пустой ответ");
  }
  return { ok: true, content };
}

async function callGemini(
  apiKey: string,
  configuredModel: string,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  const candidates = Array.from(
    new Set([configuredModel, ...GEMINI_FALLBACK_MODELS].filter(Boolean))
  );

  let lastStatus = 502;
  let lastErrText = "";

  for (const model of candidates) {
    const result = await callGeminiSingleModel(
      apiKey,
      model,
      systemPrompt,
      userPrompt
    );
    if (result.ok) {
      return result.content;
    }

    lastStatus = result.status;
    lastErrText = result.errText;

    const isModelUnavailable =
      result.status === 404 ||
      /not found|not supported|deprecated|unknown model/i.test(result.errText);
    if (!isModelUnavailable) {
      throw new AiProviderError(
        `Gemini API (${model}) вернул ${result.status}: ${result.errText.slice(0, 300)}`
      );
    }
  }

  throw new AiProviderError(
    `Gemini API вернул ${lastStatus}: ${lastErrText.slice(0, 300)}`
  );
}

async function invokeProvider(
  provider: ResolvedProvider,
  systemPrompt: string,
  userPrompt: string
): Promise<string> {
  if (provider.name === "groq") {
    return callOpenAiCompatible(
      "https://api.groq.com/openai/v1/chat/completions",
      provider.apiKey,
      provider.model,
      systemPrompt,
      userPrompt
    );
  }
  if (provider.name === "openrouter") {
    return callOpenAiCompatible(
      "https://openrouter.ai/api/v1/chat/completions",
      provider.apiKey,
      provider.model,
      systemPrompt,
      userPrompt,
      { "X-Title": "SkillForge AI" }
    );
  }
  if (provider.name === "openai") {
    return callOpenAiCompatible(
      "https://api.openai.com/v1/chat/completions",
      provider.apiKey,
      provider.model,
      systemPrompt,
      userPrompt
    );
  }
  return callGemini(provider.apiKey, provider.model, systemPrompt, userPrompt);
}

export async function generateJsonWithSchema<TSchema extends z.ZodTypeAny>(params: {
  systemPrompt: string;
  userPrompt: string;
  schema: TSchema;
}): Promise<{ data: z.infer<TSchema>; provider: ProviderName }> {
  const providers = resolveAvailableProviders();
  if (providers.length === 0) {
    throw new AiConfigError();
  }

  let lastError: Error | null = null;

  for (const provider of providers) {
    let promptToSend = params.userPrompt;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const raw = await invokeProvider(
          provider,
          params.systemPrompt,
          promptToSend
        );
        const jsonText = extractJsonText(raw);
        const parsedRaw = JSON.parse(jsonText);
        const validated = params.schema.safeParse(parsedRaw);
        if (validated.success) {
          return { data: validated.data, provider: provider.name };
        }
        const issueMsg = validated.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; ");
        promptToSend = `${params.userPrompt}\n\nПредыдущий JSON не прошёл валидацию (${issueMsg}). Верни строго валидный JSON без лишнего текста.`;
        lastError = new AiProviderError(
          `Ошибка формата ответа AI (${provider.name}): ${issueMsg}`
        );
      } catch (err) {
        lastError = err instanceof Error ? err : new Error("Unknown AI error");
        if (attempt === 0) {
          promptToSend = `${params.userPrompt}\n\nВерни строго валидный JSON без пояснений вне объекта.`;
        }
      }
    }
  }

  throw lastError ?? new AiProviderError("Не удалось получить ответ от AI");
}
