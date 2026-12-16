export type Track = "sales" | "interview";

export type SalesFormat =
  | "client_simulation"
  | "objection_handling"
  | "sales_copy"
  | "product_pitch";

export type InterviewFormat =
  | "free_answer"
  | "quiz"
  | "real_interview"
  | "case_study"
  | "bug_hunt";

export type TrainingFormat = SalesFormat | InterviewFormat;

export type ClientPersona =
  | "skeptical"
  | "aggressive"
  | "doubting"
  | "interested";

export type DifficultyLevel =
  | "junior"
  | "middle"
  | "senior"
  | "lead"
  | "adaptive";

export type ConcreteDifficulty = Exclude<DifficultyLevel, "adaptive">;

export type MethodologyCode =
  | "PAS"
  | "AIDA"
  | "BAB"
  | "4P"
  | "4U"
  | "FAB"
  | "ACCA"
  | "PASTOR"
  | "QUEST"
  | "SLAP"
  | "STAR"
  | "HSO";

export interface MethodologyStep {
  code: string;
  title: string;
  description: string;
  promptQuestion: string;
}

export interface SalesMethodology {
  code: MethodologyCode;
  name: string;
  tagline: string;
  description: string;
  whenToUse: string;
  steps: MethodologyStep[];
  commonMistakes: string[];
  badExample: string;
  goodExample: string;
}

export interface MethodologyCheck {
  step: string;
  label: string;
  status: "met" | "partial" | "missed";
  feedback: string;
}

export interface EvaluationCriterion {
  name: string;
  score: number;
  maxScore: number;
  comment: string;
}

export interface AnswerEvaluation {
  id: string;
  stepNumber: number;
  score: number;
  criteria: EvaluationCriterion[];
  methodologyChecks?: MethodologyCheck[];
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  userAnswer: string;
  improvedAnswer: string;
  reasoning: string;
}

export interface QuizOption {
  id: string;
  text: string;
  explanation?: string;
}

export interface TrainingMessage {
  id: string;
  stepNumber: number;
  role: "assistant" | "user" | "hint" | "system";
  content: string;
  createdAt: string;
  inputMode?: "text" | "voice";
  quizOptions?: QuizOption[];
  correctOptionId?: string;
  selectedOptionId?: string;
  buggySnippet?: string;
  snippetLanguage?: string;
}

export interface VacancyAnalysis {
  role: string;
  grade: "junior" | "middle" | "senior" | "lead";
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  softSkills: string[];
  focusAreas: string[];
  interviewPlan: string[];
}

export interface TrainingSessionConfig {
  track: Track;
  format: TrainingFormat;
  difficulty: DifficultyLevel;
  isExamMode: boolean;
  examTimeLimitSec: number;
  // Sales
  methodology?: MethodologyCode;
  businessSphere?: string;
  clientPersona?: ClientPersona;
  customProduct?: string;
  customAudience?: string;
  // Interview
  interviewDomain?: string;
  interviewSpecialization?: string;
  vacancyText?: string;
  vacancyAnalysis?: VacancyAnalysis;
  customTopic?: string;
  // Contextual references
  mistakeItemId?: string;
  learningPlanItemId?: string;
}

export interface TrainingSessionSummary {
  verdict: string;
  strengths: string[];
  weaknesses: string[];
  nextSteps: string[];
}

export interface TrainingSessionData {
  id: string;
  topic: string;
  status: "active" | "completed";
  config: TrainingSessionConfig;
  difficultyEffective: Exclude<DifficultyLevel, "adaptive">;
  currentStep: number;
  totalSteps: number;
  messages: TrainingMessage[];
  evaluations: AnswerEvaluation[];
  averageScore: number | null;
  summary?: TrainingSessionSummary | null;
  startedAt: string;
  completedAt: string | null;
}
