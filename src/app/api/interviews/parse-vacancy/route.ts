import { NextResponse } from "next/server";
import { z } from "zod";
import { AiConfigError, AiProviderError, generateJsonWithSchema } from "@/lib/ai/client";
import { buildVacancyParserPrompt, SYSTEM_BASE_PROMPT } from "@/lib/ai/prompts";
import { VacancyAnalysisAiSchema } from "@/lib/ai/schemas";

const ParseVacancyRequestSchema = z.object({
  vacancyText: z
    .string()
    .trim()
    .min(30, "Текст вакансии должен содержать минимум 30 символов")
    .max(12000),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = ParseVacancyRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректный текст вакансии" },
        { status: 400 }
      );
    }

    const { data, provider } = await generateJsonWithSchema({
      systemPrompt: SYSTEM_BASE_PROMPT,
      userPrompt: buildVacancyParserPrompt(parsed.data.vacancyText),
      schema: VacancyAnalysisAiSchema,
    });

    return NextResponse.json({ analysis: data, provider });
  } catch (err) {
    if (err instanceof AiConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof AiProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : "Ошибка анализа вакансии";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
