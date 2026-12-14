import { desc, eq, isNull, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth/session";
import { customScenarios, getDb } from "@/lib/db";

const ScenarioCreateSchema = z.object({
  track: z.enum(["sales", "interview"]),
  title: z.string().trim().min(3, "Название минимум 3 символа").max(160),
  businessSphere: z.string().trim().max(120).optional().nullable(),
  productDescription: z.string().trim().max(1500).optional().nullable(),
  targetAudience: z.string().trim().max(300).optional().nullable(),
  methodology: z.string().trim().max(32).optional().nullable(),
  clientPersona: z.string().trim().max(32).optional().nullable(),
  interviewDomain: z.string().trim().max(120).optional().nullable(),
  interviewSpecialization: z.string().trim().max(200).optional().nullable(),
  difficulty: z.enum(["junior", "middle", "senior", "lead", "adaptive"]),
  format: z.string().trim().min(2).max(64),
  promptContext: z.string().trim().min(10, "Контекст минимум 10 символов").max(2000),
});

const TEMPLATE_SCENARIOS = [
  {
    id: "tpl_sales_b2b",
    userId: null,
    track: "sales",
    title: "Продажа B2B-аналитики коммерческому директору",
    businessSphere: "SaaS / B2B IT",
    productDescription:
      "Платформа сквозной аналитики и контроля воронки продаж с интеграцией в CRM за 1 день.",
    targetAudience: "Коммерческий директор / РОП в компании от 30 менеджеров",
    methodology: "PAS",
    clientPersona: "skeptical",
    interviewDomain: null,
    interviewSpecialization: null,
    difficulty: "middle",
    format: "objection_handling",
    promptContext:
      "Клиент считает, что текущих отчётов в Excel достаточно, и боится долгого внедрения.",
    isSystemTemplate: true,
    createdAt: new Date("2026-12-10T10:00:00.000Z").toISOString(),
  },
  {
    id: "tpl_interview_pg",
    userId: null,
    track: "interview",
    title: "Собеседование по оптимизации PostgreSQL и System Design",
    businessSphere: null,
    productDescription: null,
    targetAudience: null,
    methodology: null,
    clientPersona: null,
    interviewDomain: "Backend-разработка",
    interviewSpecialization: "Node.js / TypeScript / PostgreSQL",
    difficulty: "middle",
    format: "case_study",
    promptContext:
      "Фокус на индексах, идемпотентности webhook-обработки, кэшировании и транзакциях.",
    isSystemTemplate: true,
    createdAt: new Date("2026-12-11T10:00:00.000Z").toISOString(),
  },
];

export async function GET() {
  try {
    const current = await getCurrentUser();
    const db = getDb();

    if (!current) {
      const publicRows = await db
        .select()
        .from(customScenarios)
        .where(isNull(customScenarios.userId))
        .orderBy(desc(customScenarios.createdAt));

      const scenarios =
        publicRows.length > 0
          ? publicRows.map((r) => ({ ...r, isSystemTemplate: true }))
          : TEMPLATE_SCENARIOS;

      return NextResponse.json({ scenarios, authenticated: false });
    }

    const rows = await db
      .select()
      .from(customScenarios)
      .where(
        or(
          eq(customScenarios.userId, current.id),
          isNull(customScenarios.userId)
        )
      )
      .orderBy(desc(customScenarios.createdAt));

    const userRows = rows.map((r) => ({
      ...r,
      isSystemTemplate: r.userId === null,
    }));

    return NextResponse.json({
      scenarios: userRows.length > 0 ? userRows : TEMPLATE_SCENARIOS,
      authenticated: true,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка загрузки сценариев";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const current = await getCurrentUser();
    if (!current) {
      return NextResponse.json(
        { error: "Войдите в аккаунт, чтобы сохранять собственные сценарии" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const parsed = ScenarioCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Некорректные данные" },
        { status: 400 }
      );
    }

    const db = getDb();
    const [created] = await db
      .insert(customScenarios)
      .values({
        userId: current.id,
        track: parsed.data.track,
        title: parsed.data.title,
        businessSphere: parsed.data.businessSphere ?? null,
        productDescription: parsed.data.productDescription ?? null,
        targetAudience: parsed.data.targetAudience ?? null,
        methodology: parsed.data.methodology ?? null,
        clientPersona: parsed.data.clientPersona ?? null,
        interviewDomain: parsed.data.interviewDomain ?? null,
        interviewSpecialization: parsed.data.interviewSpecialization ?? null,
        difficulty: parsed.data.difficulty,
        format: parsed.data.format,
        promptContext: parsed.data.promptContext,
      })
      .returning();

    return NextResponse.json(
      { scenario: { ...created, isSystemTemplate: false } },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Ошибка создания сценария";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
