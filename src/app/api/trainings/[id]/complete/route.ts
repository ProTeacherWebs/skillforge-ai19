import { NextResponse } from "next/server";
import {
  completeTrainingSession,
  SessionNotFoundError,
} from "@/lib/domain/training-engine";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await completeTrainingSession(id);
    return NextResponse.json({ session });
  } catch (err) {
    if (err instanceof SessionNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    const message = err instanceof Error ? err.message : "Ошибка завершения";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
