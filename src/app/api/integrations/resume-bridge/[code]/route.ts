import { NextResponse } from "next/server";
import {
  getResumeBridgeByCode,
  ResumeBridgeExpiredError,
  ResumeBridgeNotFoundError,
} from "@/lib/domain/resume-bridge";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const bridge = await getResumeBridgeByCode(code);
    return NextResponse.json({ bridge }, { status: 200, headers: CORS_HEADERS });
  } catch (err) {
    if (err instanceof ResumeBridgeNotFoundError) {
      return NextResponse.json(
        { error: err.message },
        { status: 404, headers: CORS_HEADERS }
      );
    }
    if (err instanceof ResumeBridgeExpiredError) {
      return NextResponse.json(
        { error: err.message },
        { status: 410, headers: CORS_HEADERS }
      );
    }
    const message =
      err instanceof Error ? err.message : "Ошибка загрузки bridge-сессии";
    return NextResponse.json(
      { error: message },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
