import {
  bigint,
  boolean,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  name: text("name").notNull(),
  targetRole: text("target_role").default("").notNull(),
  specialization: text("specialization").default("").notNull(),
  defaultDifficulty: text("default_difficulty").default("adaptive").notNull(),
  adaptiveEnabled: boolean("adaptive_enabled").default(true).notNull(),
  preferredInputMode: text("preferred_input_mode").default("text").notNull(),
  examTimeLimitSec: integer("exam_time_limit_sec").default(180).notNull(),
  preferredTheme: text("preferred_theme").default("system").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const telegramUsers = pgTable("telegram_users", {
  id: uuid("id").defaultRandom().primaryKey(),
  telegramId: bigint("telegram_id", { mode: "number" }).notNull().unique(),
  username: text("username"),
  firstName: text("first_name"),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const telegramLinkCodes = pgTable("telegram_link_codes", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  code: varchar("code", { length: 16 }).notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const customScenarios = pgTable("custom_scenarios", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  track: text("track").notNull(), // 'sales' | 'interview'
  title: text("title").notNull(),
  businessSphere: text("business_sphere"),
  productDescription: text("product_description"),
  targetAudience: text("target_audience"),
  methodology: text("methodology"),
  clientPersona: text("client_persona"),
  interviewDomain: text("interview_domain"),
  interviewSpecialization: text("interview_specialization"),
  difficulty: text("difficulty").default("middle").notNull(),
  format: text("format").notNull(),
  promptContext: text("prompt_context").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const resumeBridgeSessions = pgTable("resume_bridge_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  shortCode: varchar("short_code", { length: 12 }).notNull().unique(),
  position: text("position").notNull(),
  matchPercent: integer("match_percent").notNull(),
  missingSkills: jsonb("missing_skills").$type<string[]>().notNull(),
  vacancyDescription: text("vacancy_description").notNull(),
  candidateName: text("candidate_name"),
  externalUserId: text("external_user_id"),
  aiBriefing: jsonb("ai_briefing").$type<Record<string, unknown>>(),
  claimedByUserId: uuid("claimed_by_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const trainingSessions = pgTable("training_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  telegramUserId: uuid("telegram_user_id").references(() => telegramUsers.id, {
    onDelete: "set null",
  }),
  resumeBridgeId: uuid("resume_bridge_id").references(
    () => resumeBridgeSessions.id,
    { onDelete: "set null" }
  ),
  customScenarioId: uuid("custom_scenario_id").references(
    () => customScenarios.id,
    { onDelete: "set null" }
  ),
  track: text("track").notNull(),
  format: text("format").notNull(),
  status: text("status").default("active").notNull(),
  isExamMode: boolean("is_exam_mode").default(false).notNull(),
  examTimeLimitSec: integer("exam_time_limit_sec"),
  difficultyRequested: text("difficulty_requested").notNull(),
  difficultyEffective: text("difficulty_effective").notNull(),
  topic: text("topic").notNull(),
  config: jsonb("config").$type<Record<string, unknown>>().notNull(),
  currentStep: integer("current_step").default(1).notNull(),
  totalSteps: integer("total_steps").default(5).notNull(),
  averageScore: integer("average_score"),
  summary: jsonb("summary").$type<Record<string, unknown>>(),
  sourceChannel: text("source_channel").default("web").notNull(),
  startedAt: timestamp("started_at").defaultNow().notNull(),
  completedAt: timestamp("completed_at"),
});

export const trainingMessages = pgTable("training_messages", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => trainingSessions.id, { onDelete: "cascade" }),
  stepNumber: integer("step_number").notNull(),
  role: text("role").notNull(), // 'assistant' | 'user' | 'hint' | 'system'
  content: text("content").notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown>>(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const evaluations = pgTable("evaluations", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => trainingSessions.id, { onDelete: "cascade" }),
  messageId: uuid("message_id")
    .notNull()
    .references(() => trainingMessages.id, { onDelete: "cascade" }),
  userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
  skillTag: text("skill_tag").notNull(),
  score: integer("score").notNull(),
  criteria: jsonb("criteria").$type<Array<Record<string, unknown>>>().notNull(),
  methodologyChecks: jsonb("methodology_checks").$type<
    Array<Record<string, unknown>>
  >(),
  strengths: jsonb("strengths").$type<string[]>().notNull(),
  weaknesses: jsonb("weaknesses").$type<string[]>().notNull(),
  recommendations: jsonb("recommendations").$type<string[]>().notNull(),
  improvedAnswer: text("improved_answer").notNull(),
  reasoning: text("reasoning").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const skillProfiles = pgTable(
  "skill_profiles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    track: text("track").notNull(),
    skillTag: text("skill_tag").notNull(),
    currentDifficulty: text("current_difficulty").default("middle").notNull(),
    attemptsCount: integer("attempts_count").default(0).notNull(),
    avgScore: integer("avg_score").default(0).notNull(),
    lastScores: jsonb("last_scores").$type<number[]>().default([]).notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("skill_profiles_user_track_tag_idx").on(
      table.userId,
      table.track,
      table.skillTag
    ),
  ]
);

export const mistakeItems = pgTable("mistake_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
  telegramUserId: uuid("telegram_user_id").references(() => telegramUsers.id, {
    onDelete: "set null",
  }),
  sessionId: uuid("session_id")
    .notNull()
    .references(() => trainingSessions.id, { onDelete: "cascade" }),
  evaluationId: uuid("evaluation_id")
    .notNull()
    .references(() => evaluations.id, { onDelete: "cascade" }),
  track: text("track").notNull(),
  skillTag: text("skill_tag").notNull(),
  questionPrompt: text("question_prompt").notNull(),
  userAnswer: text("user_answer").notNull(),
  weaknesses: jsonb("weaknesses").$type<string[]>().notNull(),
  targetGuidance: text("target_guidance").notNull(),
  lastScore: integer("last_score").notNull(),
  retryCount: integer("retry_count").default(0).notNull(),
  status: text("status").default("open").notNull(), // 'open' | 'resolved'
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const learningPlans = pgTable("learning_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  goal: text("goal").notNull(),
  summary: text("summary").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const learningPlanItems = pgTable("learning_plan_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  planId: uuid("plan_id")
    .notNull()
    .references(() => learningPlans.id, { onDelete: "cascade" }),
  orderIndex: integer("order_index").notNull(),
  track: text("track").notNull(),
  skillTag: text("skill_tag").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  recommendedFormat: text("recommended_format").notNull(),
  recommendedDifficulty: text("recommended_difficulty").notNull(),
  targetScore: integer("target_score").default(80).notNull(),
  status: text("status").default("pending").notNull(),
  completedAt: timestamp("completed_at"),
});

export const telegramBotStates = pgTable("telegram_bot_states", {
  telegramId: bigint("telegram_id", { mode: "number" }).primaryKey(),
  state: text("state").default("menu").notNull(),
  draftConfig: jsonb("draft_config")
    .$type<Record<string, unknown>>()
    .default({})
    .notNull(),
  activeSessionId: uuid("active_session_id").references(
    () => trainingSessions.id,
    { onDelete: "set null" }
  ),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
