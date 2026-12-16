import { z } from "zod";

export const QuizOptionAiSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  explanation: z.string().optional().default(""),
});

export const GeneratedTaskSchema = z.object({
  content: z.string().min(10),
  quizOptions: z.array(QuizOptionAiSchema).min(2).max(6).optional(),
  correctOptionId: z.string().optional(),
  buggySnippet: z.string().optional(),
  snippetLanguage: z.string().optional(),
});

export const EvaluationCriterionAiSchema = z.object({
  name: z.string().min(1),
  score: z.number().min(0).max(25),
  maxScore: z.number().default(25),
  comment: z.string().min(1),
});

export const MethodologyCheckAiSchema = z.object({
  step: z.string().min(1),
  label: z.string().min(1),
  status: z.enum(["met", "partial", "missed"]),
  feedback: z.string().min(1),
});

export const EvaluationAiSchema = z.object({
  criteria: z.array(EvaluationCriterionAiSchema).min(2).max(6),
  methodologyChecks: z.array(MethodologyCheckAiSchema).optional(),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  recommendations: z.array(z.string()).default([]),
  improvedAnswer: z.string().min(5),
  reasoning: z.string().min(5),
});

export const EvaluateAndContinueSchema = z.object({
  evaluation: EvaluationAiSchema,
  nextTask: GeneratedTaskSchema.optional(),
});

export const VacancyAnalysisAiSchema = z.object({
  role: z.string().min(2),
  grade: z.enum(["junior", "middle", "senior", "lead"]),
  mustHaveSkills: z.array(z.string()).min(1),
  niceToHaveSkills: z.array(z.string()).default([]),
  softSkills: z.array(z.string()).default([]),
  focusAreas: z.array(z.string()).min(1),
  interviewPlan: z.array(z.string()).min(3),
});

export const HintAiSchema = z.object({
  hint: z.string().min(10),
});

export const SessionSummaryAiSchema = z.object({
  verdict: z.string().min(10),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  nextSteps: z.array(z.string()).default([]),
});

export const LearningPlanItemAiSchema = z.object({
  track: z.enum(["sales", "interview"]),
  skillTag: z.string().min(1).max(120),
  title: z.string().min(3).max(200),
  description: z.string().min(10).max(1000),
  recommendedFormat: z.enum([
    "client_simulation",
    "objection_handling",
    "sales_copy",
    "product_pitch",
    "free_answer",
    "quiz",
    "real_interview",
    "case_study",
    "bug_hunt",
  ]),
  recommendedDifficulty: z.enum(["junior", "middle", "senior", "lead"]),
  targetScore: z.number().int().min(60).max(95).default(80),
});

export const LearningPlanAiSchema = z.object({
  title: z.string().min(3).max(200),
  goal: z.string().min(3).max(400),
  summary: z.string().min(10).max(1200),
  items: z.array(LearningPlanItemAiSchema).min(3).max(8),
});

export type GeneratedTaskAi = z.infer<typeof GeneratedTaskSchema>;
export type EvaluationAi = z.infer<typeof EvaluationAiSchema>;
export type EvaluateAndContinueAi = z.infer<typeof EvaluateAndContinueSchema>;
export type VacancyAnalysisAi = z.infer<typeof VacancyAnalysisAiSchema>;
export type SessionSummaryAi = z.infer<typeof SessionSummaryAiSchema>;
export type LearningPlanAi = z.infer<typeof LearningPlanAiSchema>;
