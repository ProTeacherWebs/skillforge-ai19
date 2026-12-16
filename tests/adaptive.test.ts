import { describe, expect, it } from "vitest";
import {
  calculateAdaptiveTransition,
  clampDifficultyForTrack,
} from "@/lib/domain/adaptive";

describe("Adaptive difficulty algorithm", () => {
  it("clamps lead to senior for sales track and keeps lead for interviews", () => {
    expect(clampDifficultyForTrack("sales", "lead")).toBe("senior");
    expect(clampDifficultyForTrack("sales", "senior")).toBe("senior");
    expect(clampDifficultyForTrack("interview", "lead")).toBe("lead");
  });

  it("keeps level unchanged when fewer than 2 attempts exist", () => {
    const highSingle = calculateAdaptiveTransition({
      track: "sales",
      currentDifficulty: "middle",
      lastScores: [],
      newScore: 95,
    });
    expect(highSingle.nextDifficulty).toBe("middle");
    expect(highSingle.direction).toBe("stay");

    const lowSingle = calculateAdaptiveTransition({
      track: "interview",
      currentDifficulty: "middle",
      lastScores: [20],
    });
    expect(lowSingle.nextDifficulty).toBe("middle");
    expect(lowSingle.direction).toBe("stay");
  });

  it("promotes difficulty when rolling window average >= 82", () => {
    const res = calculateAdaptiveTransition({
      track: "interview",
      currentDifficulty: "middle",
      lastScores: [80],
      newScore: 86,
    });
    expect(res.windowAvg).toBe(83);
    expect(res.nextDifficulty).toBe("senior");
    expect(res.direction).toBe("up");

    const toLead = calculateAdaptiveTransition({
      track: "interview",
      currentDifficulty: "senior",
      lastScores: [85, 90],
      newScore: 88,
    });
    expect(toLead.nextDifficulty).toBe("lead");
    expect(toLead.direction).toBe("up");
  });

  it("does not promote sales beyond senior", () => {
    const res = calculateAdaptiveTransition({
      track: "sales",
      currentDifficulty: "senior",
      lastScores: [90, 92],
      newScore: 95,
    });
    expect(res.nextDifficulty).toBe("senior");
    expect(res.direction).toBe("stay");
  });

  it("demotes difficulty when rolling window average <= 55 and floors at junior", () => {
    const demoted = calculateAdaptiveTransition({
      track: "sales",
      currentDifficulty: "middle",
      lastScores: [50],
      newScore: 58,
    });
    expect(demoted.windowAvg).toBe(54);
    expect(demoted.nextDifficulty).toBe("junior");
    expect(demoted.direction).toBe("down");

    const floored = calculateAdaptiveTransition({
      track: "interview",
      currentDifficulty: "junior",
      lastScores: [30, 40],
      newScore: 45,
    });
    expect(floored.nextDifficulty).toBe("junior");
    expect(floored.direction).toBe("stay");
  });

  it("keeps level in 56-81 corridor and uses sliding window of 5 scores", () => {
    const stable = calculateAdaptiveTransition({
      track: "sales",
      currentDifficulty: "middle",
      lastScores: [70, 74],
      newScore: 78,
    });
    expect(stable.nextDifficulty).toBe("middle");
    expect(stable.direction).toBe("stay");

    // Older low scores [40, 45] fall out of the 5-score window
    const windowed = calculateAdaptiveTransition({
      track: "interview",
      currentDifficulty: "middle",
      lastScores: [40, 45, 85, 86, 88, 90],
      newScore: 92,
    });
    expect(windowed.lastScores).toEqual([85, 86, 88, 90, 92]);
    expect(windowed.windowSize).toBe(5);
    expect(windowed.nextDifficulty).toBe("senior");
    expect(windowed.direction).toBe("up");
  });
});
