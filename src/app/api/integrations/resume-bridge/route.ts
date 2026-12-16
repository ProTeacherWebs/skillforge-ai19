import { NextResponse } from "next/server";
import {
  createResumeBridgeSession,
  ResumeBridgeInputSchema,
} from "@/lib/domain/resume-bridge";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Некорректный JSON в теле запроса." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const parsed = ResumeBridgeInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "Проверьте обязательные поля: position, matchPercent, missingSkills, vacancyDescription.",
        },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const requestOrigin = new URL(req.url).origin;
    const result = await createResumeBridgeSession({
      input: parsed.data,
      requestOrigin,
    });

    return NextResponse.json(result, { status: 201, headers: CORS_HEADERS });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Ошибка создания bridge-сессии";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
