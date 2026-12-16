import {
  CLIENT_PERSONAS,
  getMethodologyByCode,
  SALES_FORMATS,
} from "@/lib/domain/methodologies";
import { INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import type {
  AnswerEvaluation,
  DifficultyLevel,
  TrainingMessage,
  TrainingSessionConfig,
} from "@/lib/domain/training-types";

export const SYSTEM_BASE_PROMPT = `Ты — профессиональный AI-тренер и экзаменатор платформы SkillForge AI.
Отвечай строго на русском языке (кроме фрагментов кода и технических терминов).
Всегда возвращай строго валидный JSON без markdown-обрамления и без пояснений вне JSON.
Оценивай объективно, без лести, опираясь на конкретные факты и критерии.`;

function describeSessionContext(
  config: TrainingSessionConfig,
  effectiveDifficulty: Exclude<DifficultyLevel, "adaptive">
): string {
  if (config.track === "sales") {
    const methodology = getMethodologyByCode(config.methodology ?? "PAS");
    const persona =
      CLIENT_PERSONAS.find((p) => p.id === config.clientPersona) ??
      CLIENT_PERSONAS[0];
    const fmt =
      SALES_FORMATS.find((f) => f.id === config.format) ?? SALES_FORMATS[0];

    return [
      `Направление: Продажи и маркетинг`,
      `Формат: ${fmt.title} (${fmt.id})`,
      `Методика: ${methodology.code} (${methodology.name})`,
      `Этапы методики: ${methodology.steps
        .map((s) => `${s.code}: ${s.title} — ${s.description}`)
        .join(" | ")}`,
      `Сфера бизнеса: ${config.businessSphere || "SaaS / B2B IT"}`,
      `Сложность: ${effectiveDifficulty}`,
      `Характер клиента: ${persona.title} — ${persona.shortDesc}`,
      config.customProduct ? `Продукт/услуга: ${config.customProduct}` : "",
      config.customAudience ? `Целевая аудитория: ${config.customAudience}` : "",
      config.customTopic ? `Доп. контекст: ${config.customTopic}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  }

  const fmt =
    INTERVIEW_FORMATS.find((f) => f.id === config.format) ??
    INTERVIEW_FORMATS[0];

  return [
    `Направление: Подготовка к собеседованию`,
    `Домен: ${config.interviewDomain || "Профильное направление"}`,
    `Специализация: ${config.interviewSpecialization || "Общая"}`,
    `Формат: ${fmt.title} (${fmt.id})`,
    `Сложность: ${effectiveDifficulty}`,
    config.vacancyAnalysis
      ? `Целевая вакансия: ${config.vacancyAnalysis.role} (${config.vacancyAnalysis.grade}), ключевые навыки: ${config.vacancyAnalysis.mustHaveSkills.join(", ")}`
      : "",
    config.vacancyText
      ? `Выдержка из вакансии: ${config.vacancyText.slice(0, 1200)}`
      : "",
    config.customTopic ? `Фокус/тема: ${config.customTopic}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function formatFormatOutputRules(format: TrainingSessionConfig["format"]): string {
  if (format === "quiz") {
    return `Формат ЗАДАНИЯ: тест с 4 вариантами ответа.
Верни JSON формата:
{
  "content": "Текст вопроса по заданной специализации",
  "quizOptions": [
    { "id": "opt_a", "text": "Вариант A", "explanation": "Почему верен или ошибочен" },
    { "id": "opt_b", "text": "Вариант B", "explanation": "..." },
    { "id": "opt_c", "text": "Вариант C", "explanation": "..." },
    { "id": "opt_d", "text": "Вариант D", "explanation": "..." }
  ],
  "correctOptionId": "opt_a"
}
Меняй позицию правильного ответа (не всегда opt_a).`;
  }

  if (format === "bug_hunt") {
    return `Формат ЗАДАНИЯ: поиск и исправление ошибок.
Сгенерируй реалистичный фрагмент кода, SQL-запроса или бизнес-процесса с 2–4 реальными дефектами (безопасность, производительность, race condition, логика).
Верни JSON формата:
{
  "content": "Описание задачи: что нужно найти и исправить",
  "buggySnippet": "Многострочный код с ошибками",
  "snippetLanguage": "typescript"
}`;
  }

  return `Верни JSON формата:
{
  "content": "Текст задания или реплика клиента/интервьюера"
}`;
}

export function buildInitialTaskPrompt(
  config: TrainingSessionConfig,
  effectiveDifficulty: Exclude<DifficultyLevel, "adaptive">
): string {
  const ctx = describeSessionContext(config, effectiveDifficulty);
  return `Сгенерируй первое задание (Шаг 1) для тренировки со следующими параметрами:
${ctx}

Правила:
- Для продаж в диалоговых форматах отыгрывай реального клиента с заданным характером и сферой бизнеса; для sales_copy сформулируй чёткий бриф и задачу.
- Для собеседования задай сильный, практический вопрос/кейс/тест/фрагмент с багами уровня ${effectiveDifficulty}.
${formatFormatOutputRules(config.format)}`;
}

export function buildEvaluatePrompt(params: {
  config: TrainingSessionConfig;
  effectiveDifficulty: Exclude<DifficultyLevel, "adaptive">;
  history: TrainingMessage[];
  currentStep: number;
  totalSteps: number;
  userAnswer: string;
  selectedOptionId?: string;
}): string {
  const ctx = describeSessionContext(params.config, params.effectiveDifficulty);
  const shouldContinue = params.currentStep < params.totalSteps;

  const transcript = params.history
    .slice(-10)
    .map((m) => `[Шаг ${m.stepNumber} | ${m.role}]: ${m.content}`)
    .join("\n");

  const methodologyNote =
    params.config.track === "sales"
      ? (() => {
          const m = getMethodologyByCode(params.config.methodology ?? "PAS");
          return `Обязательно заполни "methodologyChecks" для каждого этапа методики ${m.code}: ${m.steps
            .map((s) => `${s.code} (${s.title})`)
            .join(", ")}.`;
        })()
      : `Поле "methodologyChecks" не добавляй или оставь пустым.`;

  const nextTaskNote = shouldContinue
    ? `Так как тренировка продолжается (следующий шаг ${
        params.currentStep + 1
      } из ${params.totalSteps}), обязательно сгенерируй "nextTask" с учётом контекста диалога и ответа пользователя (задай уточняющий follow-up вопрос, реакцию клиента или следующий вопрос).\n${formatFormatOutputRules(
        params.config.format
      ).replace("Верни JSON формата:", 'Формат поля "nextTask":')}`
    : `Это последний шаг (${params.currentStep} из ${params.totalSteps}), поле "nextTask" не нужно.`;

  return `Параметры тренировки:
${ctx}

История диалога:
${transcript}

Текущий ответ пользователя (шаг ${params.currentStep}):
${params.userAnswer}
${params.selectedOptionId ? `Выбранный ID варианта теста: ${params.selectedOptionId}` : ""}

Оцени ответ пользователя по 4 критериям (каждый строго от 0 до 25 баллов):
${
  params.config.track === "sales"
    ? "1) Структура и методика, 2) Работа с потребностью/возражением, 3) Ценность и аргументация, 4) Тон и ведение к следующему шагу."
    : "1) Предметная точность, 2) Глубина и детализация, 3) Структура и ясность, 4) Практичность и примеры."
}
${methodologyNote}

Верни JSON строго такой структуры:
{
  "evaluation": {
    "criteria": [
      { "name": "Название критерия", "score": 18, "maxScore": 25, "comment": "Аргументация" }
    ],
    "methodologyChecks": [
      { "step": "P", "label": "Problem", "status": "met", "feedback": "Комментарий" }
    ],
    "strengths": ["Сильная сторона 1"],
    "weaknesses": ["Слабая сторона 1"],
    "recommendations": ["Конкретный совет 1"],
    "improvedAnswer": "Эталонный улучшенный вариант ответа с сохранением контекста и продукта пользователя",
    "reasoning": "Краткое итоговое обоснование оценки"
  }${shouldContinue ? ',\n  "nextTask": { "content": "..." }' : ""}
}

${nextTaskNote}`;
}

export function buildVacancyParserPrompt(vacancyText: string): string {
  return `Проанализируй описание вакансии и извлеки структурированные требования для проведения индивидуального собеседования.

Текст вакансии:
${vacancyText.slice(0, 8000)}

Верни JSON:
{
  "role": "Точное название должности",
  "grade": "junior | middle | senior | lead",
  "mustHaveSkills": ["навык 1", "навык 2", "..."],
  "niceToHaveSkills": ["доп. навык 1"],
  "softSkills": ["софт-скилл 1"],
  "focusAreas": ["главная зона проверки 1", "зона 2", "зона 3"],
  "interviewPlan": ["Этап 1 интервью", "Этап 2", "Этап 3", "Этап 4", "Этап 5"]
}`;
}

export function buildHintPrompt(
  config: TrainingSessionConfig,
  effectiveDifficulty: Exclude<DifficultyLevel, "adaptive">,
  history: TrainingMessage[]
): string {
  const ctx = describeSessionContext(config, effectiveDifficulty);
  const lastMsgs = history
    .slice(-6)
    .map((m) => `[${m.role}]: ${m.content}`)
    .join("\n");

  return `Пользователь нажал кнопку «Подсказка» во время тренировки.
${ctx}

Контекст:
${lastMsgs}

Дай короткую направляющую подсказку (2–4 предложения), НЕ раскрывая готовый ответ целиком и НЕ называя букву правильного варианта теста напрямую.
Верни JSON: { "hint": "Текст подсказки" }`;
}

export function buildNextQuestionPrompt(
  config: TrainingSessionConfig,
  effectiveDifficulty: Exclude<DifficultyLevel, "adaptive">,
  history: TrainingMessage[],
  nextStep: number
): string {
  const ctx = describeSessionContext(config, effectiveDifficulty);
  const lastMsgs = history
    .slice(-6)
    .map((m) => `[Шаг ${m.stepNumber} | ${m.role}]: ${m.content}`)
    .join("\n");

  return `Сформируй следующее задание (Шаг ${nextStep}) для этой сессии, сохраняя контекст и не повторяя предыдущие вопросы.
${ctx}

Предыдущие сообщения:
${lastMsgs}

${formatFormatOutputRules(config.format)}`;
}

export function buildSessionSummaryPrompt(
  config: TrainingSessionConfig,
  effectiveDifficulty: Exclude<DifficultyLevel, "adaptive">,
  evaluations: AnswerEvaluation[]
): string {
  const ctx = describeSessionContext(config, effectiveDifficulty);
  const evalSummary = evaluations
    .map(
      (e) =>
        `Шаг ${e.stepNumber}: ${e.score}/100. Плюсы: ${e.strengths.join("; ")}. Минусы: ${e.weaknesses.join("; ")}.`
    )
    .join("\n");

  return `Подведи итог завершённой тренировочной сессии.
${ctx}

Результаты по шагам:
${evalSummary || "Ответы не оценивались."}

Верни JSON:
{
  "verdict": "Итоговый объективный вердикт в 2–3 предложениях",
  "strengths": ["Сильная сторона 1", "Сильная сторона 2"],
  "weaknesses": ["Зона роста 1", "Зона роста 2"],
  "nextSteps": ["Следующий практический шаг 1", "Следующий шаг 2"]
}`;
}

export function buildLearningPlanPrompt(params: {
  userName: string;
  targetRole: string;
  specialization: string;
  defaultDifficulty: string;
  customGoal?: string;
  openMistakes: Array<{
    track: string;
    skillTag: string;
    lastScore: number;
    weaknesses: string[];
  }>;
  skillProfiles: Array<{
    track: string;
    skillTag: string;
    currentDifficulty: string;
    avgScore: number;
    attemptsCount: number;
  }>;
  recentSessions: Array<{
    topic: string;
    track: string;
    averageScore: number | null;
    status: string;
  }>;
}): string {
  const mistakesBlock =
    params.openMistakes.length > 0
      ? params.openMistakes
          .map(
            (m) =>
              `- [${m.track}] ${m.skillTag} (балл ${m.lastScore}/100): ${m.weaknesses.join("; ")}`
          )
          .join("\n")
      : "Открытых ошибок пока нет.";

  const profilesBlock =
    params.skillProfiles.length > 0
      ? params.skillProfiles
          .map(
            (p) =>
              `- [${p.track}] ${p.skillTag}: уровень ${p.currentDifficulty}, средний балл ${p.avgScore}/100 (${p.attemptsCount} попыток)`
          )
          .join("\n")
      : "Профиль навыков пока не сформирован.";

  const sessionsBlock =
    params.recentSessions.length > 0
      ? params.recentSessions
          .map(
            (s) =>
              `- [${s.track}] ${s.topic} (${s.status}, балл: ${s.averageScore ?? "—"})`
          )
          .join("\n")
      : "Сессий ещё не было.";

  return `Составь персональный практический план обучения на 1–2 недели (от 4 до 6 модулей) для пользователя платформы SkillForge AI.

Профиль пользователя:
- Имя: ${params.userName}
- Целевая роль: ${params.targetRole || "Универсальный специалист (продажи и собеседования)"}
- Специализация: ${params.specialization || "Не указана"}
- Базовый уровень: ${params.defaultDifficulty || "adaptive"}
${params.customGoal ? `- Явная цель на этот план: ${params.customGoal}` : ""}

Открытые ошибки к отработке:
${mistakesBlock}

Текущие профили навыков:
${profilesBlock}

Недавние тренировки:
${sessionsBlock}

Правила генерации модулей:
1. В первую очередь закрой открытые ошибки и слабые навыки (балл < 75), затем добавь модули для целевой роли.
2. Допустимые значения "recommendedFormat":
   - для track = "sales": "client_simulation" | "objection_handling" | "sales_copy" | "product_pitch"
   - для track = "interview": "free_answer" | "quiz" | "real_interview" | "case_study" | "bug_hunt"
3. Для track = "sales" в поле "skillTag" указывай конкретный код методики из списка: PAS, AIDA, BAB, 4P, 4U, FAB, ACCA, PASTOR, QUEST, SLAP, STAR, HSO.
4. Для track = "sales" максимальный "recommendedDifficulty" — "senior" (не используй "lead" для продаж).
5. "targetScore" — целое число от 75 до 90.

Верни JSON строго следующей структуры:
{
  "title": "Краткое название плана",
  "goal": "Сформулированная цель обучения",
  "summary": "Краткая стратегия на 1–2 недели с учётом слабых мест",
  "items": [
    {
      "track": "sales",
      "skillTag": "PAS",
      "title": "Название модуля",
      "description": "Что именно отработать и на что обратить внимание",
      "recommendedFormat": "objection_handling",
      "recommendedDifficulty": "middle",
      "targetScore": 80
    }
  ]
}`;
}
