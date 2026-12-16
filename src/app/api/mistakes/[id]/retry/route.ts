import { NextResponse } from "next/server";
import { AiConfigError, AiProviderError } from "@/lib/ai/client";
import { getCurrentUser } from "@/lib/auth/session";
import {
  MistakeNotFoundError,
  retryMistakeItem,
} from "@/lib/domain/mistakes";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Необходима авторизация." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    const result = await retryMistakeItem({
      mistakeId: id,
      userId: user.id,
    });

    return NextResponse.json(
      { session: result.session, mistakeId: result.mistakeId },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof MistakeNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof AiConfigError) {
      return NextResponse.json({ error: err.message }, { status: 503 });
    }
    if (err instanceof AiProviderError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message =
      err instanceof Error
        ? err.message
        : "Ошибка запуска перетренировки ошибки";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
