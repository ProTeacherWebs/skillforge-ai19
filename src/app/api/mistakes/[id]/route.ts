import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import {
  MistakeNotFoundError,
  updateMistakeItemStatus,
} from "@/lib/domain/mistakes";

const UpdateStatusSchema = z.object({
  status: z.enum(["open", "resolved"]),
});

export async function PATCH(
  req: Request,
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
    const body = await req.json();
    const parsed = UpdateStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректный статус" },
        { status: 400 }
      );
    }

    const mistake = await updateMistakeItemStatus({
      mistakeId: id,
      userId: user.id,
      status: parsed.data.status,
    });

    return NextResponse.json({ mistake });
  } catch (err) {
    if (err instanceof MistakeNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    const message =
      err instanceof Error ? err.message : "Ошибка обновления ошибки";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
