import { NextResponse } from "next/server";
import {
  getTrainingSessionDto,
  SessionNotFoundError,
} from "@/lib/domain/training-engine";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const session = await getTrainingSessionDto(id);
    return NextResponse.json({ session });
  } catch (err) {
    if (err instanceof SessionNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    const message = err instanceof Error ? err.message : "Ошибка загрузки сессии";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
