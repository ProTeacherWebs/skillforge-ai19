import type { Bot, Context } from "grammy";
import { AiConfigError, AiProviderError } from "@/lib/ai/client";
import { INTERVIEW_DOMAINS } from "@/lib/domain/interviews";
import { SALES_METHODOLOGIES } from "@/lib/domain/methodologies";
import {
  buildRetryConfigFromMistake,
  MistakeNotFoundError,
} from "@/lib/domain/mistakes";
import {
  buildTrainingConfigFromBridge,
  getResumeBridgeByCode,
  ResumeBridgeExpiredError,
  ResumeBridgeNotFoundError,
} from "@/lib/domain/resume-bridge";
import {
  advanceTrainingStep,
  completeTrainingSession,
  ExamHintForbiddenError,
  getTrainingSessionDto,
  requestTrainingHint,
  SessionCompletedError,
  SessionNotFoundError,
  startTrainingSession,
  submitTrainingAnswer,
} from "@/lib/domain/training-engine";
import type {
  ClientPersona,
  DifficultyLevel,
  MethodologyCode,
  TrainingFormat,
  TrainingSessionConfig,
  TrainingSessionData,
} from "@/lib/domain/training-types";
import { getAppUrl } from "@/lib/env";
import { transcribeAudioBuffer } from "@/lib/speech/transcribe";
import {
  buildActiveTrainingKeyboard,
  buildBackToMenuKeyboard,
  buildCompletedKeyboard,
  buildDifficultyKeyboard,
  buildInterviewDomainsKeyboard,
  buildInterviewFormatKeyboard,
  buildInterviewSpecsKeyboard,
  buildMainMenuKeyboard,
  buildMethodologiesKeyboard,
  buildMistakesKeyboard,
  buildPersonaKeyboard,
  buildSalesFormatKeyboard,
  buildSkillSwitchKeyboard,
} from "./keyboards";
import {
  consumeTelegramLinkCode,
  ensureTelegramUser,
  getBotState,
  getMistakeForTelegramRetry,
  getTelegramStatsSummary,
  listTelegramOpenMistakes,
  saveBotState,
  type TelegramDraftConfig,
} from "./state";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function truncateText(text: string, maxLen = 3800): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 3)}...`;
}

function buildConfigFromDraft(draft: TelegramDraftConfig): TrainingSessionConfig {
  if (draft.track === "sales") {
    return {
      track: "sales",
      format: (draft.format as TrainingFormat) ?? "objection_handling",
      difficulty: draft.difficulty ?? "adaptive",
      isExamMode: Boolean(draft.isExamMode),
      examTimeLimitSec: 180,
      methodology: draft.methodology ?? "PAS",
      businessSphere: draft.businessSphere ?? "SaaS / B2B IT",
      clientPersona: draft.clientPersona ?? "skeptical",
      customTopic: draft.customTopic,
    };
  }

  return {
    track: "interview",
    format: (draft.format as TrainingFormat) ?? "real_interview",
    difficulty: draft.difficulty ?? "adaptive",
    isExamMode: Boolean(draft.isExamMode),
    examTimeLimitSec: 180,
    interviewDomain: draft.interviewDomain ?? "Профильное направление",
    interviewSpecialization: draft.interviewSpecialization ?? "Общая подготовка",
    customTopic: draft.customTopic,
  };
}

function formatDraftPreview(draft: TelegramDraftConfig): string {
  const diffLabel = draft.difficulty ?? "adaptive";
  const examLabel = draft.isExamMode ? "Вкл (без подсказок)" : "Выкл";
  if (draft.track === "sales") {
    return [
      `<b>Настройка тренировки продаж</b>`,
      `• Методика: <code>${escapeHtml(draft.methodology ?? "PAS")}</code>`,
      `• Формат: <code>${escapeHtml(draft.format ?? "objection_handling")}</code>`,
      `• Характер клиента: <code>${escapeHtml(draft.clientPersona ?? "skeptical")}</code>`,
      `• Сложность: <code>${escapeHtml(diffLabel)}</code>`,
      `• Режим экзамена: ${examLabel}`,
    ].join("\n");
  }

  return [
    `<b>Настройка собеседования</b>`,
    `• Направление: ${escapeHtml(draft.interviewDomain ?? "Выбрано")}`,
    `• Специализация: ${escapeHtml(draft.interviewSpecialization ?? "Общая")}`,
    `• Формат: <code>${escapeHtml(draft.format ?? "real_interview")}</code>`,
    `• Сложность: <code>${escapeHtml(diffLabel)}</code>`,
    `• Режим экзамена: ${examLabel}`,
  ].join("\n");
}

function formatTaskMessage(session: TrainingSessionData): string {
  const prompt = [...session.messages]
    .reverse()
    .find(
      (m) => m.role === "assistant" && m.stepNumber === session.currentStep
    );

  const examBadge = session.config.isExamMode ? " · 🛡 ЭКЗАМЕН" : "";
  const lines: string[] = [
    `<b>${escapeHtml(session.topic)}</b>`,
    `Шаг <b>${session.currentStep}/${session.totalSteps}</b> · Уровень: <code>${escapeHtml(session.difficultyEffective.toUpperCase())}</code>${examBadge}`,
    "",
    escapeHtml(prompt?.content ?? "Сформируйте ваш ответ."),
  ];

  if (prompt?.buggySnippet) {
    lines.push("", `<pre>${escapeHtml(prompt.buggySnippet.slice(0, 1400))}</pre>`);
  }

  if (prompt?.quizOptions && prompt.quizOptions.length > 0) {
    lines.push("", "<b>Выберите вариант ответа кнопкой ниже:</b>");
    prompt.quizOptions.forEach((opt, idx) => {
      lines.push(`${idx + 1}. ${escapeHtml(opt.text)}`);
    });
  } else {
    lines.push(
      "",
      "<i>Отправьте ответ текстовым или голосовым сообщением (🎤).</i>"
    );
  }

  return truncateText(lines.join("\n"));
}

function formatLatestEvaluationMessage(session: TrainingSessionData): string | null {
  const latest = session.evaluations[session.evaluations.length - 1];
  if (!latest) return null;

  const criteriaLines = latest.criteria
    .map(
      (c) =>
        `• ${escapeHtml(c.name)}: <b>${c.score}/${c.maxScore}</b> — ${escapeHtml(c.comment)}`
    )
    .join("\n");

  const parts: string[] = [
    `📊 <b>Оценка шага ${latest.stepNumber}: ${latest.score}/100</b>`,
    "",
    criteriaLines,
  ];

  if (latest.methodologyChecks && latest.methodologyChecks.length > 0) {
    const checks = latest.methodologyChecks
      .map((mc) => {
        const icon =
          mc.status === "met" ? "✅" : mc.status === "partial" ? "⚠️" : "❌";
        return `${icon} <b>${escapeHtml(mc.step)}</b> (${escapeHtml(mc.label)}): ${escapeHtml(mc.feedback)}`;
      })
      .join("\n");
    parts.push("", "<b>Проверка методики:</b>", checks);
  }

  if (latest.strengths.length > 0) {
    parts.push(
      "",
      `<b>Сильные стороны:</b> ${escapeHtml(latest.strengths.slice(0, 2).join("; "))}`
    );
  }

  if (latest.weaknesses.length > 0) {
    parts.push(
      `<b>Зоны роста:</b> ${escapeHtml(latest.weaknesses.slice(0, 2).join("; "))}`
    );
  }

  parts.push(
    "",
    `<b>Улучшенный вариант ответа:</b>\n${escapeHtml(latest.improvedAnswer.slice(0, 700))}`
  );

  return truncateText(parts.join("\n"));
}

function formatSummaryMessage(session: TrainingSessionData): string {
  const lines: string[] = [
    `🏁 <b>Тренировка завершена!</b>`,
    `Тема: ${escapeHtml(session.topic)}`,
    `Итоговый балл: <b>${session.averageScore !== null ? `${session.averageScore}/100` : "Без оценки"}</b>`,
  ];

  if (session.summary) {
    lines.push("", `<b>Вердикт:</b> ${escapeHtml(session.summary.verdict)}`);
    if (session.summary.strengths.length > 0) {
      lines.push(
        "",
        `✅ <b>Сильные стороны:</b>\n• ${session.summary.strengths.map(escapeHtml).join("\n• ")}`
      );
    }
    if (session.summary.weaknesses.length > 0) {
      lines.push(
        "",
        `⚠️ <b>Зоны роста:</b>\n• ${session.summary.weaknesses.map(escapeHtml).join("\n• ")}`
      );
    }
    if (session.summary.nextSteps.length > 0) {
      lines.push(
        "",
        `🎯 <b>Следующие шаги:</b>\n• ${session.summary.nextSteps.map(escapeHtml).join("\n• ")}`
      );
    }
  }

  if (session.config.isExamMode && session.evaluations.length > 0) {
    lines.push(
      "",
      `<i>Режим экзамена завершён — все ${session.evaluations.length} оценок раскрыты.</i>`
    );
  }

  const appUrl = getAppUrl();
  if (!appUrl.startsWith("https://")) {
    lines.push("", `Разбор в вебе: <code>${escapeHtml(appUrl)}/training/${session.id}</code>`);
  }

  return truncateText(lines.join("\n"));
}

function formatHumanError(err: unknown): string {
  if (err instanceof AiConfigError) {
    return `⚙️ ${err.message}`;
  }
  if (err instanceof AiProviderError) {
    return `⚠️ AI-провайдер временно недоступен: ${err.message}`;
  }
  if (err instanceof ExamHintForbiddenError) {
    return "🛡 В режиме экзамена подсказки отключены.";
  }
  if (err instanceof SessionNotFoundError) {
    return "Сессия не найдена. Запустите новую тренировку из меню.";
  }
  if (err instanceof SessionCompletedError) {
    return "Эта тренировка уже завершена. Откройте меню для новой сессии.";
  }
  if (err instanceof MistakeNotFoundError) {
    return "Запись об ошибке не найдена.";
  }
  if (err instanceof ResumeBridgeNotFoundError || err instanceof ResumeBridgeExpiredError) {
    return `⚠️ ${err.message}`;
  }
  return err instanceof Error ? `Ошибка: ${err.message}` : "Произошла ошибка.";
}

async function sendSessionStepOrSummary(
  ctx: Context,
  tgId: number,
  session: TrainingSessionData
) {
  if (session.status === "completed") {
    await saveBotState(tgId, { state: "menu", activeSessionId: null });
    await ctx.reply(formatSummaryMessage(session), {
      parse_mode: "HTML",
      reply_markup: buildCompletedKeyboard(session.id),
    });
    return;
  }

  await saveBotState(tgId, {
    state: "in_training",
    activeSessionId: session.id,
  });

  const currentPrompt = [...session.messages]
    .reverse()
    .find(
      (m) => m.role === "assistant" && m.stepNumber === session.currentStep
    );

  await ctx.reply(formatTaskMessage(session), {
    parse_mode: "HTML",
    reply_markup: buildActiveTrainingKeyboard({
      isExamMode: session.config.isExamMode,
      quizOptions: currentPrompt?.quizOptions,
    }),
  });
}

async function handleAnswerSubmission(params: {
  ctx: Context;
  tgId: number;
  sessionId: string;
  answer: string;
  inputMode: "text" | "voice";
  selectedOptionId?: string;
}) {
  const updated = await submitTrainingAnswer({
    sessionId: params.sessionId,
    answer: params.answer,
    inputMode: params.inputMode,
    selectedOptionId: params.selectedOptionId,
  });

  if (updated.config.isExamMode && updated.status === "active") {
    await params.ctx.reply(
      "✅ Ответ зафиксирован (режим экзамена: детальный разбор откроется после завершения).",
      { parse_mode: "HTML" }
    );
  } else {
    const evalText = formatLatestEvaluationMessage(updated);
    if (evalText) {
      await params.ctx.reply(evalText, { parse_mode: "HTML" });
    }
  }

  await sendSessionStepOrSummary(params.ctx, params.tgId, updated);
}

async function startCustomTopicSession(params: {
  ctx: Context;
  tgId: number;
  tgUser: { id: string; userId: string | null };
  topicText: string;
}) {
  const clean = params.topicText.trim();
  const isVacancyLike = clean.length >= 160;
  const config: TrainingSessionConfig = {
    track: "interview",
    format: "real_interview",
    difficulty: "adaptive",
    isExamMode: false,
    examTimeLimitSec: 180,
    interviewDomain: isVacancyLike ? "По тексту вакансии" : "Своя тема",
    interviewSpecialization: clean.slice(0, 100),
    vacancyText: isVacancyLike ? clean : undefined,
    customTopic: clean.slice(0, 1800),
  };

  const session = await startTrainingSession({
    userId: params.tgUser.userId,
    telegramUserId: params.tgUser.id,
    sourceChannel: "telegram",
    config,
  });

  await sendSessionStepOrSummary(params.ctx, params.tgId, session);
}

export function registerTelegramHandlers(bot: Bot) {
  bot.command("start", async (ctx) => {
    if (!ctx.from) return;
    const tgUser = await ensureTelegramUser(ctx.from);
    const payload = ctx.match?.trim() || "";

    if (payload.startsWith("rb_")) {
      const shortCode = payload.slice(3).trim();
      try {
        const bridge = await getResumeBridgeByCode(shortCode);
        await ctx.reply(
          [
            `🎯 <b>Импорт из конструктора резюме</b>`,
            `Позиция: <b>${escapeHtml(bridge.position)}</b>`,
            `Совпадение резюме: <b>${bridge.matchPercent}%</b>`,
            `Пробелы к отработке: ${escapeHtml(bridge.missingSkills.join(", "))}`,
            "",
            `<i>Генерирую персональное задание...</i>`,
          ].join("\n"),
          { parse_mode: "HTML" }
        );

        const session = await startTrainingSession({
          userId: tgUser.userId,
          telegramUserId: tgUser.id,
          resumeBridgeId: bridge.id,
          sourceChannel: "resume_bridge",
          config: buildTrainingConfigFromBridge(bridge),
        });

        await sendSessionStepOrSummary(ctx, ctx.from.id, session);
      } catch (err) {
        await saveBotState(ctx.from.id, { state: "menu", activeSessionId: null });
        await ctx.reply(formatHumanError(err), {
          reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)),
        });
      }
      return;
    }

    if (payload.startsWith("link_")) {
      const code = payload.slice(5).trim();
      const linked = await consumeTelegramLinkCode({
        telegramId: ctx.from.id,
        code,
        username: ctx.from.username,
        firstName: ctx.from.first_name,
      });
      await saveBotState(ctx.from.id, { state: "menu", activeSessionId: null });
      await ctx.reply(
        linked.ok
          ? "✅ Telegram успешно привязан к вашему веб-профилю! История и ошибки объединены."
          : `⚠️ ${linked.error}`,
        {
          reply_markup: buildMainMenuKeyboard(
            linked.ok || Boolean(tgUser.userId)
          ),
        }
      );
      return;
    }

    await saveBotState(ctx.from.id, {
      state: "menu",
      draftConfig: {},
      activeSessionId: null,
    });

    await ctx.reply(
      [
        `👋 <b>Добро пожаловать в SkillForge AI!</b>`,
        ``,
        `Управляйте ботом полностью через кнопки ниже: выберите тренажёр продаж (12 методик), собеседования, свою тему или работу над ошибками.`,
        `Во время тренировки отвечайте текстом или голосовыми сообщениями.`,
      ].join("\n"),
      {
        parse_mode: "HTML",
        reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)),
      }
    );
  });

  bot.on("callback_query:data", async (ctx) => {
    if (!ctx.from) return;
    await ctx.answerCallbackQuery().catch(() => undefined);

    const data = ctx.callbackQuery.data;
    const tgId = ctx.from.id;
    const tgUser = await ensureTelegramUser(ctx.from);
    const botState = await getBotState(tgId);

    try {
      if (data === "nav:menu") {
        await saveBotState(tgId, { state: "menu", draftConfig: {} });
        await ctx.reply("Выберите направление или действие:", {
          reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)),
        });
        return;
      }

      if (data === "nav:link") {
        await saveBotState(tgId, { state: "awaiting_link_code" });
        await ctx.reply(
          "Отправьте одноразовый код привязки вида <code>SF-XXXXXX</code>, сгенерированный в разделе «Профиль» на сайте.",
          {
            parse_mode: "HTML",
            reply_markup: buildBackToMenuKeyboard(),
          }
        );
        return;
      }

      if (data === "nav:stats") {
        const stats = await getTelegramStatsSummary(tgUser);
        await ctx.reply(
          [
            `📊 <b>Ваша статистика SkillForge AI</b>`,
            `• Всего сессий: <b>${stats.totalSessions}</b> (завершено: ${stats.completedSessions})`,
            `• Средний балл: <b>${stats.averageScore !== null ? `${stats.averageScore}/100` : "—"}</b>`,
            `• Открытых ошибок к повторению: <b>${stats.openMistakesCount}</b>`,
            `• Закрытых тем: <b>${stats.resolvedMistakesCount}</b>`,
          ].join("\n"),
          {
            parse_mode: "HTML",
            reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)),
          }
        );
        return;
      }

      if (data === "nav:resume") {
        if (!botState.activeSessionId) {
          await ctx.reply("Активной тренировки нет. Запустите новую из меню:", {
            reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)),
          });
          return;
        }
        const session = await getTrainingSessionDto(botState.activeSessionId);
        await sendSessionStepOrSummary(ctx, tgId, session);
        return;
      }

      if (data === "tr:sales") {
        const draft: TelegramDraftConfig = {
          track: "sales",
          methodology: "PAS",
          format: "objection_handling",
          clientPersona: "skeptical",
          difficulty: "adaptive",
          isExamMode: false,
        };
        await saveBotState(tgId, { state: "menu", draftConfig: draft });
        await ctx.reply(
          "📈 <b>Тренажёр продаж</b>\nВыберите методику (шаг 1 из 4):",
          {
            parse_mode: "HTML",
            reply_markup: buildMethodologiesKeyboard(0),
          }
        );
        return;
      }

      if (data.startsWith("cfg:mp:")) {
        const page = Number.parseInt(data.slice(7), 10) || 0;
        await ctx.reply("Выберите методику продаж:", {
          reply_markup: buildMethodologiesKeyboard(page),
        });
        return;
      }

      if (data.startsWith("cfg:m:")) {
        const code = data.slice(6) as MethodologyCode;
        const methodology =
          SALES_METHODOLOGIES.find((m) => m.code === code) ??
          SALES_METHODOLOGIES[0];
        const nextDraft: TelegramDraftConfig = {
          ...botState.draftConfig,
          track: "sales",
          methodology: methodology.code,
        };
        await saveBotState(tgId, { draftConfig: nextDraft });
        await ctx.reply(
          `Методика <b>${escapeHtml(methodology.code)}</b> (${escapeHtml(methodology.tagline)}).\nВыберите формат тренировки:`,
          {
            parse_mode: "HTML",
            reply_markup: buildSalesFormatKeyboard(),
          }
        );
        return;
      }

      if (data === "cfg:back:sf") {
        await ctx.reply("Выберите формат тренировки продаж:", {
          reply_markup: buildSalesFormatKeyboard(),
        });
        return;
      }

      if (data === "tr:interview") {
        const draft: TelegramDraftConfig = {
          track: "interview",
          format: "real_interview",
          difficulty: "adaptive",
          isExamMode: false,
        };
        await saveBotState(tgId, { state: "menu", draftConfig: draft });
        await ctx.reply(
          "💼 <b>Подготовка к собеседованию</b>\nВыберите профессиональное направление:",
          {
            parse_mode: "HTML",
            reply_markup: buildInterviewDomainsKeyboard(0),
          }
        );
        return;
      }

      if (data.startsWith("cfg:dp:")) {
        const page = Number.parseInt(data.slice(7), 10) || 0;
        await ctx.reply("Выберите направление собеседования:", {
          reply_markup: buildInterviewDomainsKeyboard(page),
        });
        return;
      }

      if (data.startsWith("cfg:dom:")) {
        const domainId = data.slice(8);
        const domain =
          INTERVIEW_DOMAINS.find((d) => d.id === domainId) ??
          INTERVIEW_DOMAINS[0];
        const nextDraft: TelegramDraftConfig = {
          ...botState.draftConfig,
          track: "interview",
          interviewDomainId: domain.id,
          interviewDomain: domain.title,
          interviewSpecialization: domain.specializations[0],
        };
        await saveBotState(tgId, { draftConfig: nextDraft });
        await ctx.reply(
          `Направление: <b>${escapeHtml(domain.title)}</b>.\nВыберите специализацию:`,
          {
            parse_mode: "HTML",
            reply_markup: buildInterviewSpecsKeyboard(domain.id),
          }
        );
        return;
      }

      if (data.startsWith("cfg:sp:")) {
        const parts = data.slice(7).split(":");
        const domainId = parts[0];
        const specIdx = Number.parseInt(parts[1] ?? "0", 10) || 0;
        const domain =
          INTERVIEW_DOMAINS.find((d) => d.id === domainId) ??
          INTERVIEW_DOMAINS[0];
        const spec =
          domain.specializations[specIdx] ?? domain.specializations[0];
        const nextDraft: TelegramDraftConfig = {
          ...botState.draftConfig,
          track: "interview",
          interviewDomainId: domain.id,
          interviewDomain: domain.title,
          interviewSpecialization: spec,
        };
        await saveBotState(tgId, { draftConfig: nextDraft });
        await ctx.reply(
          `Специализация: <b>${escapeHtml(spec)}</b>.\nВыберите формат собеседования:`,
          {
            parse_mode: "HTML",
            reply_markup: buildInterviewFormatKeyboard(),
          }
        );
        return;
      }

      if (data.startsWith("cfg:f:")) {
        const format = data.slice(6) as TrainingFormat;
        const track = botState.draftConfig.track ?? "interview";
        const nextDraft: TelegramDraftConfig = {
          ...botState.draftConfig,
          track,
          format,
        };
        await saveBotState(tgId, { draftConfig: nextDraft });

        if (track === "sales") {
          await ctx.reply("Выберите характер клиента:", {
            reply_markup: buildPersonaKeyboard(),
          });
        } else {
          await ctx.reply(formatDraftPreview(nextDraft), {
            parse_mode: "HTML",
            reply_markup: buildDifficultyKeyboard(
              "interview",
              Boolean(nextDraft.isExamMode)
            ),
          });
        }
        return;
      }

      if (data.startsWith("cfg:p:")) {
        const persona = data.slice(6) as ClientPersona;
        const nextDraft: TelegramDraftConfig = {
          ...botState.draftConfig,
          track: "sales",
          clientPersona: persona,
        };
        await saveBotState(tgId, { draftConfig: nextDraft });
        await ctx.reply(formatDraftPreview(nextDraft), {
          parse_mode: "HTML",
          reply_markup: buildDifficultyKeyboard(
            "sales",
            Boolean(nextDraft.isExamMode)
          ),
        });
        return;
      }

      if (data.startsWith("cfg:d:")) {
        const difficulty = data.slice(6) as DifficultyLevel;
        const track = botState.draftConfig.track ?? "interview";
        const nextDraft: TelegramDraftConfig = {
          ...botState.draftConfig,
          difficulty,
        };
        await saveBotState(tgId, { draftConfig: nextDraft });
        await ctx.reply(formatDraftPreview(nextDraft), {
          parse_mode: "HTML",
          reply_markup: buildDifficultyKeyboard(
            track,
            Boolean(nextDraft.isExamMode)
          ),
        });
        return;
      }

      if (data === "cfg:exam:toggle") {
        const track = botState.draftConfig.track ?? "interview";
        const nextDraft: TelegramDraftConfig = {
          ...botState.draftConfig,
          isExamMode: !botState.draftConfig.isExamMode,
        };
        await saveBotState(tgId, { draftConfig: nextDraft });
        await ctx.reply(formatDraftPreview(nextDraft), {
          parse_mode: "HTML",
          reply_markup: buildDifficultyKeyboard(
            track,
            Boolean(nextDraft.isExamMode)
          ),
        });
        return;
      }

      if (data === "cfg:go") {
        await ctx.reply("⏳ Генерирую стартовое задание...");
        const config = buildConfigFromDraft(botState.draftConfig);
        const session = await startTrainingSession({
          userId: tgUser.userId,
          telegramUserId: tgUser.id,
          sourceChannel: "telegram",
          config,
        });
        await sendSessionStepOrSummary(ctx, tgId, session);
        return;
      }

      if (data === "tr:custom") {
        await saveBotState(tgId, { state: "awaiting_custom_topic" });
        await ctx.reply(
          "✍️ Отправьте следующим сообщением вашу тему (например: «Отработка возражений для B2B логистики» или полный текст вакансии). Можно текстом или голосом.",
          { reply_markup: buildBackToMenuKeyboard() }
        );
        return;
      }

      if (data === "tr:mistakes") {
        const openMistakes = await listTelegramOpenMistakes(tgUser);
        if (openMistakes.length === 0) {
          await ctx.reply(
            "🎉 Открытых ошибок к повторению пока нет! Проходите тренировки — ответы с оценкой ниже 70 или пропущенным шагом методики попадут сюда автоматически.",
            { reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)) }
          );
          return;
        }

        const lines = openMistakes.map(
          (m, i) =>
            `${i + 1}. <b>${escapeHtml(m.skillTag)}</b> (${m.lastScore}/100)\n${escapeHtml(m.questionPrompt.slice(0, 120))}`
        );
        await ctx.reply(
          `🔁 <b>Очередь работы над ошибками</b>\nВыберите тему для прицельной перетренировки:\n\n${lines.join("\n\n")}`,
          {
            parse_mode: "HTML",
            reply_markup: buildMistakesKeyboard(openMistakes),
          }
        );
        return;
      }

      if (data.startsWith("mr:")) {
        const mistakeId = data.slice(3);
        const row = await getMistakeForTelegramRetry(mistakeId, tgUser);
        if (!row) {
          throw new MistakeNotFoundError();
        }
        await ctx.reply("⏳ Запускаю перетренировку по выбранной ошибке...");
        const config = buildRetryConfigFromMistake(
          row.mistake,
          row.sessionConfig
        );
        const session = await startTrainingSession({
          userId: tgUser.userId,
          telegramUserId: tgUser.id,
          sourceChannel: "telegram",
          config,
        });
        await sendSessionStepOrSummary(ctx, tgId, session);
        return;
      }

      if (data === "act:hint") {
        if (!botState.activeSessionId) {
          throw new SessionNotFoundError();
        }
        const updated = await requestTrainingHint(botState.activeSessionId);
        const hintMsg = [...updated.messages]
          .reverse()
          .find((m) => m.role === "hint");
        const currentPrompt = [...updated.messages]
          .reverse()
          .find(
            (m) =>
              m.role === "assistant" && m.stepNumber === updated.currentStep
          );
        await ctx.reply(
          `💡 <b>Подсказка:</b>\n${escapeHtml(hintMsg?.content ?? "Сфокусируйтесь на структуре ответа и конкретных фактах.")}`,
          {
            parse_mode: "HTML",
            reply_markup: buildActiveTrainingKeyboard({
              isExamMode: updated.config.isExamMode,
              quizOptions: currentPrompt?.quizOptions,
            }),
          }
        );
        return;
      }

      if (data === "act:next") {
        if (!botState.activeSessionId) {
          throw new SessionNotFoundError();
        }
        await ctx.reply("⏳ Готовлю следующий вопрос...");
        const updated = await advanceTrainingStep(botState.activeSessionId);
        await sendSessionStepOrSummary(ctx, tgId, updated);
        return;
      }

      if (data === "act:finish") {
        if (!botState.activeSessionId) {
          throw new SessionNotFoundError();
        }
        await ctx.reply("⏳ Подвожу итоги сессии...");
        const completed = await completeTrainingSession(
          botState.activeSessionId
        );
        await sendSessionStepOrSummary(ctx, tgId, completed);
        return;
      }

      if (data === "act:skill") {
        let track: "sales" | "interview" =
          botState.draftConfig.track ?? "interview";
        if (botState.activeSessionId) {
          const current = await getTrainingSessionDto(
            botState.activeSessionId
          ).catch(() => null);
          if (current) track = current.config.track;
        }
        await saveBotState(tgId, { state: "awaiting_skill_pick" });
        await ctx.reply("🎯 Выберите новый навык для быстрого переключения:", {
          reply_markup: buildSkillSwitchKeyboard(track),
        });
        return;
      }

      if (data.startsWith("sk:m:")) {
        const code = data.slice(5) as MethodologyCode;
        await ctx.reply(`⏳ Запускаю тренировку по методике ${code}...`);
        const session = await startTrainingSession({
          userId: tgUser.userId,
          telegramUserId: tgUser.id,
          sourceChannel: "telegram",
          config: {
            track: "sales",
            format: "objection_handling",
            difficulty: "adaptive",
            isExamMode: false,
            examTimeLimitSec: 180,
            methodology: code,
            businessSphere: "SaaS / B2B IT",
            clientPersona: "skeptical",
          },
        });
        await sendSessionStepOrSummary(ctx, tgId, session);
        return;
      }

      if (data.startsWith("sk:d:")) {
        const domainId = data.slice(5);
        const domain =
          INTERVIEW_DOMAINS.find((d) => d.id === domainId) ??
          INTERVIEW_DOMAINS[0];
        await ctx.reply(`⏳ Запускаю собеседование: ${domain.title}...`);
        const session = await startTrainingSession({
          userId: tgUser.userId,
          telegramUserId: tgUser.id,
          sourceChannel: "telegram",
          config: {
            track: "interview",
            format: "real_interview",
            difficulty: "adaptive",
            isExamMode: false,
            examTimeLimitSec: 180,
            interviewDomain: domain.title,
            interviewSpecialization: domain.specializations[0],
          },
        });
        await sendSessionStepOrSummary(ctx, tgId, session);
        return;
      }

      if (data.startsWith("qz:")) {
        const optionId = data.slice(3);
        if (!botState.activeSessionId) {
          throw new SessionNotFoundError();
        }
        const current = await getTrainingSessionDto(botState.activeSessionId);
        const prompt = [...current.messages]
          .reverse()
          .find(
            (m) =>
              m.role === "assistant" && m.stepNumber === current.currentStep
          );
        const picked = prompt?.quizOptions?.find((o) => o.id === optionId);
        await ctx.reply("⏳ Проверяю выбранный вариант...");
        await handleAnswerSubmission({
          ctx,
          tgId,
          sessionId: current.id,
          answer: picked?.text ?? optionId,
          inputMode: "text",
          selectedOptionId: optionId,
        });
        return;
      }
    } catch (err) {
      await ctx.reply(formatHumanError(err), {
        reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)),
      });
    }
  });

  bot.on("message:text", async (ctx) => {
    if (!ctx.from) return;
    const text = ctx.message.text.trim();
    if (!text || text.startsWith("/start")) return;

    const tgId = ctx.from.id;
    const tgUser = await ensureTelegramUser(ctx.from);
    const botState = await getBotState(tgId);

    try {
      if (botState.state === "awaiting_link_code") {
        const linked = await consumeTelegramLinkCode({
          telegramId: tgId,
          code: text,
          username: ctx.from.username,
          firstName: ctx.from.first_name,
        });
        await saveBotState(tgId, { state: "menu" });
        await ctx.reply(
          linked.ok
            ? "✅ Профиль успешно привязан! Ваши тренировки в Telegram и на сайте теперь синхронизированы."
            : `⚠️ ${linked.error}`,
          {
            reply_markup: buildMainMenuKeyboard(
              linked.ok || Boolean(tgUser.userId)
            ),
          }
        );
        return;
      }

      if (botState.state === "awaiting_custom_topic") {
        await ctx.reply("⏳ Анализирую тему и формирую первое задание...");
        await startCustomTopicSession({
          ctx,
          tgId,
          tgUser,
          topicText: text,
        });
        return;
      }

      if (botState.state === "in_training" && botState.activeSessionId) {
        await ctx.reply("⏳ Оцениваю ответ...");
        await handleAnswerSubmission({
          ctx,
          tgId,
          sessionId: botState.activeSessionId,
          answer: text,
          inputMode: "text",
        });
        return;
      }

      await ctx.reply(
        "Используйте интерактивные кнопки меню для выбора тренировки:",
        { reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)) }
      );
    } catch (err) {
      await ctx.reply(formatHumanError(err), {
        reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)),
      });
    }
  });

  bot.on("message:voice", async (ctx) => {
    if (!ctx.from) return;
    const tgId = ctx.from.id;
    const tgUser = await ensureTelegramUser(ctx.from);
    const botState = await getBotState(tgId);

    if (
      botState.state !== "awaiting_custom_topic" &&
      !(botState.state === "in_training" && botState.activeSessionId)
    ) {
      await ctx.reply(
        "Сначала выберите тренировку через кнопки меню — после этого можно отвечать голосовыми сообщениями.",
        { reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)) }
      );
      return;
    }

    try {
      await ctx.reply("🎤 Расшифровываю голосовое сообщение...");
      const file = await ctx.api.getFile(ctx.message.voice.file_id);
      if (!file.file_path) {
        await ctx.reply("Не удалось получить аудиофайл из Telegram.");
        return;
      }

      const fileUrl = `https://api.telegram.org/file/bot${bot.token}/${file.file_path}`;
      const audioRes = await fetch(fileUrl);
      if (!audioRes.ok) {
        await ctx.reply("Не удалось скачать голосовое сообщение.");
        return;
      }

      const buffer = await audioRes.arrayBuffer();
      const transcript = await transcribeAudioBuffer({
        buffer,
        filename: "voice.ogg",
        mimeType: ctx.message.voice.mime_type ?? "audio/ogg",
        language: "ru",
      });

      if (!transcript.text) {
        await ctx.reply(
          "Не удалось распознать речь. Попробуйте записать ещё раз или отправьте текстом."
        );
        return;
      }

      await ctx.reply(
        `🎤 <b>Распознанный текст:</b>\n«${escapeHtml(transcript.text)}»`,
        { parse_mode: "HTML" }
      );

      if (botState.state === "awaiting_custom_topic") {
        await startCustomTopicSession({
          ctx,
          tgId,
          tgUser,
          topicText: transcript.text,
        });
        return;
      }

      if (botState.activeSessionId) {
        await handleAnswerSubmission({
          ctx,
          tgId,
          sessionId: botState.activeSessionId,
          answer: transcript.text,
          inputMode: "voice",
        });
      }
    } catch (err) {
      await ctx.reply(formatHumanError(err), {
        reply_markup: buildMainMenuKeyboard(Boolean(tgUser.userId)),
      });
    }
  });
}
