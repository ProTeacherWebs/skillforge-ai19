import { NextResponse } from "next/server";
import { AiConfigError, AiProviderError } from "@/lib/ai/client";
import {
  ExamHintForbiddenError,
  requestTrainingHint,
  SessionCompletedError,
  SessionNotFoundError,
} from "@/lib/domain/training-engine";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await requestTrainingHint(id);
    return NextResponse.json({ session });
  } catch (err) {
    if (err instanceof ExamHintForbiddenError) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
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
    const message = err instanceof Error ? err.message : "Ошибка генерации подсказки";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
