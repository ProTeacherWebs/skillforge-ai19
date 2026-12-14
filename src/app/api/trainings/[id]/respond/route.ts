import { NextResponse } from "next/server";
import { z } from "zod";
import { AiConfigError, AiProviderError } from "@/lib/ai/client";
import {
  SessionCompletedError,
  SessionNotFoundError,
  submitTrainingAnswer,
} from "@/lib/domain/training-engine";

const RespondSchema = z.object({
  answer: z.string().max(15000).default(""),
  inputMode: z.enum(["text", "voice"]).default("text"),
  selectedOptionId: z.string().max(64).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = RespondSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректный формат ответа" },
        { status: 400 }
      );
    }

    const session = await submitTrainingAnswer({
      sessionId: id,
      answer: parsed.data.answer,
      inputMode: parsed.data.inputMode,
      selectedOptionId: parsed.data.selectedOptionId,
    });

    return NextResponse.json({ session });
  } catch (err) {
    if (err instanceof SessionNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof SessionCompletedError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof AiConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof AiProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : "Ошибка оценки ответа";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
