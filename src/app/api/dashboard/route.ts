import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getUserDashboard } from "@/lib/domain/dashboard";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ authenticated: false, dashboard: null });
    }
    const dashboard = await getUserDashboard(user.id);
    return NextResponse.json({ authenticated: true, dashboard });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Ошибка загрузки дашборда";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
