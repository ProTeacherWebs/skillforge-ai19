import { describe, expect, it } from "vitest";
import { INTERVIEW_DOMAINS, INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import {
  CLIENT_PERSONAS,
  SALES_FORMATS,
  SALES_METHODOLOGIES,
} from "@/lib/domain/methodologies";
import { computeNormalizedScore } from "@/lib/domain/training-engine";

describe("100-point scoring rubric", () => {
  it("sums 4 criteria of 0-25 to 0-100", () => {
    expect(
      computeNormalizedScore([
        { score: 0, maxScore: 25 },
        { score: 0, maxScore: 25 },
        { score: 0, maxScore: 25 },
        { score: 0, maxScore: 25 },
      ])
    ).toBe(0);

    expect(
      computeNormalizedScore([
        { score: 19, maxScore: 25 },
        { score: 20, maxScore: 25 },
        { score: 18, maxScore: 25 },
        { score: 19, maxScore: 25 },
      ])
    ).toBe(76);

    expect(
      computeNormalizedScore([
        { score: 25, maxScore: 25 },
        { score: 25, maxScore: 25 },
        { score: 25, maxScore: 25 },
        { score: 25, maxScore: 25 },
      ])
    ).toBe(100);
  });

  it("clamps out-of-range scores and handles custom maxScore", () => {
    expect(
      computeNormalizedScore([
        { score: 30, maxScore: 25 },
        { score: 25, maxScore: 25 },
      ])
    ).toBe(100);

    expect(
      computeNormalizedScore([
        { score: -10, maxScore: 25 },
        { score: 0, maxScore: 25 },
      ])
    ).toBe(0);

    expect(
      computeNormalizedScore([
        { score: 8, maxScore: 10 },
        { score: 16, maxScore: 20 },
      ])
    ).toBe(80);
  });

  it("returns 0 when criteria list is empty or max is zero", () => {
    expect(computeNormalizedScore([])).toBe(0);
    expect(computeNormalizedScore([{ score: 10, maxScore: 0 }])).toBe(0);
  });
});

describe("Domain catalogs completeness", () => {
  it("contains all 12 required sales methodologies with steps and examples", () => {
    const expectedCodes = [
      "PAS",
      "AIDA",
      "BAB",
      "4P",
      "4U",
      "FAB",
      "ACCA",
      "PASTOR",
      "QUEST",
      "SLAP",
      "STAR",
      "HSO",
    ];
    expect(SALES_METHODOLOGIES.map((m) => m.code)).toEqual(expectedCodes);

    for (const m of SALES_METHODOLOGIES) {
      expect(m.steps.length).toBeGreaterThanOrEqual(2);
      expect(m.badExample.length).toBeGreaterThan(10);
      expect(m.goodExample.length).toBeGreaterThan(10);
    }
  });

  it("contains 4 sales formats, 4 client personas, 5 interview formats, and 12 domains", () => {
    expect(SALES_FORMATS).toHaveLength(4);
    expect(CLIENT_PERSONAS).toHaveLength(4);
    expect(INTERVIEW_FORMATS).toHaveLength(5);
    expect(INTERVIEW_DOMAINS).toHaveLength(12);
  });
});
