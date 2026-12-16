import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listUserMistakes } from "@/lib/domain/mistakes";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({
        mistakes: [],
        openCount: 0,
        resolvedCount: 0,
        authenticated: false,
      });
    }

    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const statusFilter =
      statusParam === "open" || statusParam === "resolved"
        ? statusParam
        : undefined;

    const allMistakes = await listUserMistakes(user.id);
    const openCount = allMistakes.filter((m) => m.status === "open").length;
    const resolvedCount = allMistakes.filter(
      (m) => m.status === "resolved"
    ).length;

    const mistakes = statusFilter
      ? allMistakes.filter((m) => m.status === statusFilter)
      : allMistakes;

    return NextResponse.json({
      mistakes,
      openCount,
      resolvedCount,
      authenticated: true,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Ошибка загрузки списка ошибок";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
