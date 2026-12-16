import { describe, expect, it } from "vitest";
import { computeStreakDays } from "@/lib/domain/dashboard";
import {
  buildRetryConfigFromMistake,
  shouldRecordMistake,
  shouldResolveMistake,
} from "@/lib/domain/mistakes";

describe("Mistake queue thresholds & retry builder", () => {
  it("records mistakes when score < 70 or any methodology step is missed", () => {
    expect(shouldRecordMistake(69)).toBe(true);
    expect(shouldRecordMistake(70)).toBe(false);
    expect(
      shouldRecordMistake(85, [
        { step: "P", label: "Problem", status: "met", feedback: "ok" },
        { step: "A", label: "Agitation", status: "missed", feedback: "missing" },
      ])
    ).toBe(true);
    expect(
      shouldRecordMistake(75, [
        { step: "P", label: "Problem", status: "partial", feedback: "short" },
      ])
    ).toBe(false);
  });

  it("resolves mistakes only when score >= 80 and no steps are missed", () => {
    expect(shouldResolveMistake(80)).toBe(true);
    expect(shouldResolveMistake(79)).toBe(false);
    expect(
      shouldResolveMistake(92, [
        { step: "S", label: "Solution", status: "missed", feedback: "missing" },
      ])
    ).toBe(false);
    expect(
      shouldResolveMistake(84, [
        { step: "P", label: "Problem", status: "met", feedback: "good" },
        { step: "A", label: "Agitation", status: "partial", feedback: "ok" },
      ])
    ).toBe(true);
  });

  it("builds retry training config preserving context and mistakeItemId", () => {
    const now = new Date();
    const config = buildRetryConfigFromMistake(
      {
        id: "11111111-1111-1111-1111-111111111111",
        userId: "22222222-2222-2222-2222-222222222222",
        telegramUserId: null,
        sessionId: "33333333-3333-3333-3333-333333333333",
        evaluationId: "44444444-4444-4444-4444-444444444444",
        track: "sales",
        skillTag: "PAS",
        questionPrompt: "Клиент говорит: у конкурентов дешевле на 30%.",
        userAnswer: "Зато у нас лучше сервис.",
        weaknesses: ["Не усилена цена бездействия (Agitation)"],
        targetGuidance: "Покажите потери клиента в рублях и сроках.",
        lastScore: 54,
        retryCount: 0,
        status: "open",
        resolvedAt: null,
        createdAt: now,
      },
      {
        format: "objection_handling",
        methodology: "PAS",
        businessSphere: "EdTech",
        clientPersona: "aggressive",
      }
    );

    expect(config.track).toBe("sales");
    expect(config.format).toBe("objection_handling");
    expect(config.methodology).toBe("PAS");
    expect(config.businessSphere).toBe("EdTech");
    expect(config.clientPersona).toBe("aggressive");
    expect(config.isExamMode).toBe(false);
    expect(config.mistakeItemId).toBe("11111111-1111-1111-1111-111111111111");
    expect(config.customTopic).toContain("Не усилена цена бездействия");
  });
});

describe("Dashboard streak calculation", () => {
  const ref = new Date("2026-12-16T15:00:00.000Z");

  it("returns 0 for empty dates or inactive streak", () => {
    expect(computeStreakDays([], ref)).toBe(0);
    expect(
      computeStreakDays([new Date("2026-12-13T10:00:00.000Z")], ref)
    ).toBe(0);
  });

  it("counts consecutive days ending today or yesterday", () => {
    expect(
      computeStreakDays(
        [
          new Date("2026-12-16T09:00:00.000Z"),
          new Date("2026-12-16T14:00:00.000Z"),
          new Date("2026-12-15T18:00:00.000Z"),
          new Date("2026-12-14T11:00:00.000Z"),
          new Date("2026-12-10T11:00:00.000Z"),
        ],
        ref
      )
    ).toBe(3);

    expect(
      computeStreakDays(
        [
          new Date("2026-12-15T18:00:00.000Z"),
          new Date("2026-12-14T11:00:00.000Z"),
        ],
        ref
      )
    ).toBe(2);
  });
});
