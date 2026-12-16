import { describe, expect, it } from "vitest";
import {
  EvaluateAndContinueSchema,
  GeneratedTaskSchema,
  LearningPlanAiSchema,
  SessionSummaryAiSchema,
  VacancyAnalysisAiSchema,
} from "@/lib/ai/schemas";

describe("AI Zod validation schemas", () => {
  it("validates standard, quiz, and bug_hunt tasks", () => {
    expect(
      GeneratedTaskSchema.safeParse({
        content: "Клиент считает цену слишком высокой, ответьте по PAS.",
      }).success
    ).toBe(true);

    expect(
      GeneratedTaskSchema.safeParse({
        content: "Выберите корректный способ предотвращения SQL-инъекции.",
        quizOptions: [
          { id: "opt_a", text: "Конкатенация строк", explanation: "Уязвимо" },
          { id: "opt_b", text: "Параметризованные запросы", explanation: "Верно" },
        ],
        correctOptionId: "opt_b",
      }).success
    ).toBe(true);

    expect(
      GeneratedTaskSchema.safeParse({
        content: "Найдите 2 проблемы производительности в запросе.",
        buggySnippet: "SELECT * FROM users WHERE LOWER(email) = 'a@b.c';",
        snippetLanguage: "sql",
      }).success
    ).toBe(true);
  });

  it("validates evaluation criteria bounds and methodologyChecks", () => {
    const valid = EvaluateAndContinueSchema.safeParse({
      evaluation: {
        criteria: [
          { name: "Структура", score: 20, maxScore: 25, comment: "Чёткий PAS" },
          { name: "Работа с возражением", score: 18, maxScore: 25, comment: "Хорошо" },
          { name: "Аргументация", score: 19, maxScore: 25, comment: "Есть цифры" },
          { name: "Следующий шаг", score: 17, maxScore: 25, comment: "Предложен созвон" },
        ],
        methodologyChecks: [
          { step: "P", label: "Problem", status: "met", feedback: "Боль названа" },
          { step: "A", label: "Agitation", status: "partial", feedback: "Мало цифр" },
          { step: "S", label: "Solution", status: "met", feedback: "Понятное решение" },
        ],
        strengths: ["Уверенный тон"],
        weaknesses: ["Мало расчёта ROI"],
        recommendations: ["Добавьте кейс с цифрами"],
        improvedAnswer: "Из-за ручного учёта вы теряете до 15% лидов...",
        reasoning: "Хорошая структура, но усиление последствий можно углубить.",
      },
      nextTask: {
        content: "А сколько времени у вас занимает внедрение?",
      },
    });
    expect(valid.success).toBe(true);

    const invalidScore = EvaluateAndContinueSchema.safeParse({
      evaluation: {
        criteria: [
          { name: "Критерий 1", score: 35, maxScore: 25, comment: "Перебор" },
          { name: "Критерий 2", score: 20, maxScore: 25, comment: "Ок" },
        ],
        improvedAnswer: "Исправленный ответ",
        reasoning: "Обоснование",
      },
    });
    expect(invalidScore.success).toBe(false);
  });

  it("validates vacancy analysis, session summary, and learning plan", () => {
    expect(
      VacancyAnalysisAiSchema.safeParse({
        role: "Middle Backend Developer",
        grade: "middle",
        mustHaveSkills: ["Node.js", "PostgreSQL"],
        niceToHaveSkills: ["Redis"],
        softSkills: ["Коммуникация"],
        focusAreas: ["Оптимизация SQL"],
        interviewPlan: ["SQL", "Node.js", "Архитектура"],
      }).success
    ).toBe(true);

    expect(
      VacancyAnalysisAiSchema.safeParse({
        role: "Dev",
        grade: "super_senior",
        mustHaveSkills: ["JS"],
        focusAreas: ["DOM"],
        interviewPlan: ["Step 1"],
      }).success
    ).toBe(false);

    expect(
      SessionSummaryAiSchema.safeParse({
        verdict: "Кандидат уверенно владеет базой, стоит углубить System Design.",
        strengths: ["Чистый код"],
        weaknesses: ["Индексы B-tree"],
        nextSteps: ["Разобрать EXPLAIN ANALYZE"],
      }).success
    ).toBe(true);

    const plan = LearningPlanAiSchema.safeParse({
      title: "План на 2 недели",
      goal: "Подготовка к Middle Backend",
      summary: "Сначала закрываем пробелы по SQL, затем системный дизайн.",
      items: [
        {
          track: "interview",
          skillTag: "PostgreSQL",
          title: "Индексы и транзакции",
          description: "Отработка EXPLAIN ANALYZE и уровней изоляции.",
          recommendedFormat: "bug_hunt",
          recommendedDifficulty: "middle",
          targetScore: 80,
        },
        {
          track: "interview",
          skillTag: "System Design",
          title: "Кэширование и очереди",
          description: "Разбор паттернов Redis и очередей сообщений.",
          recommendedFormat: "case_study",
          recommendedDifficulty: "middle",
          targetScore: 80,
        },
        {
          track: "sales",
          skillTag: "PAS",
          title: "Аргументация ценности",
          description: "Презентация технических решений бизнесу по PAS.",
          recommendedFormat: "product_pitch",
          recommendedDifficulty: "middle",
          targetScore: 80,
        },
      ],
    });
    expect(plan.success).toBe(true);
  });
});
