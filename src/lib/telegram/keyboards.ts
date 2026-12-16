import { InlineKeyboard } from "grammy";
import { INTERVIEW_DOMAINS, INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import {
  CLIENT_PERSONAS,
  SALES_FORMATS,
  SALES_METHODOLOGIES,
} from "@/lib/domain/methodologies";
import type { QuizOption, Track } from "@/lib/domain/training-types";
import { getAppUrl } from "@/lib/env";

export function buildMainMenuKeyboard(isLinked: boolean): InlineKeyboard {
  return new InlineKeyboard()
    .text("📈 Продажи и маркетинг", "tr:sales")
    .text("💼 Собеседования", "tr:interview")
    .row()
    .text("✍️ Своя тема / Вакансия", "tr:custom")
    .text("🔁 Работа над ошибками", "tr:mistakes")
    .row()
    .text("📊 Статистика", "nav:stats")
    .text(
      isLinked ? "🔗 Обновить привязку" : "🔗 Привязать веб-профиль",
      "nav:link"
    );
}

export function buildBackToMenuKeyboard(): InlineKeyboard {
  return new InlineKeyboard().text("⬅️ Назад в меню", "nav:menu");
}

export function buildMethodologiesKeyboard(page = 0): InlineKeyboard {
  const perPage = 6;
  const totalPages = Math.ceil(SALES_METHODOLOGIES.length / perPage);
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  const slice = SALES_METHODOLOGIES.slice(
    safePage * perPage,
    (safePage + 1) * perPage
  );

  const kb = new InlineKeyboard();
  slice.forEach((m, idx) => {
    kb.text(`${m.code} · ${m.name.split(" ")[0]}`, `cfg:m:${m.code}`);
    if (idx % 2 === 1) kb.row();
  });
  if (slice.length % 2 === 1) kb.row();

  if (safePage > 0) {
    kb.text("⬅️ Назад", `cfg:mp:${safePage - 1}`);
  }
  if (safePage < totalPages - 1) {
    kb.text("Ещё методики ➡️", `cfg:mp:${safePage + 1}`);
  }
  kb.row().text("🏠 Главное меню", "nav:menu");
  return kb;
}

export function buildSalesFormatKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const fmt of SALES_FORMATS) {
    kb.text(fmt.title, `cfg:f:${fmt.id}`).row();
  }
  kb.text("⬅️ Методики", "tr:sales").text("🏠 Меню", "nav:menu");
  return kb;
}

export function buildPersonaKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  CLIENT_PERSONAS.forEach((p, idx) => {
    kb.text(p.title, `cfg:p:${p.id}`);
    if (idx % 2 === 1) kb.row();
  });
  if (CLIENT_PERSONAS.length % 2 === 1) kb.row();
  kb.text("⬅️ Формат", "cfg:back:sf").text("🏠 Меню", "nav:menu");
  return kb;
}

export function buildInterviewDomainsKeyboard(page = 0): InlineKeyboard {
  const perPage = 6;
  const totalPages = Math.ceil(INTERVIEW_DOMAINS.length / perPage);
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  const slice = INTERVIEW_DOMAINS.slice(
    safePage * perPage,
    (safePage + 1) * perPage
  );

  const kb = new InlineKeyboard();
  slice.forEach((d, idx) => {
    kb.text(d.title.slice(0, 24), `cfg:dom:${d.id}`);
    if (idx % 2 === 1) kb.row();
  });
  if (slice.length % 2 === 1) kb.row();

  if (safePage > 0) {
    kb.text("⬅️ Назад", `cfg:dp:${safePage - 1}`);
  }
  if (safePage < totalPages - 1) {
    kb.text("Ещё направления ➡️", `cfg:dp:${safePage + 1}`);
  }
  kb.row().text("🏠 Главное меню", "nav:menu");
  return kb;
}

export function buildInterviewSpecsKeyboard(domainId: string): InlineKeyboard {
  const domain =
    INTERVIEW_DOMAINS.find((d) => d.id === domainId) ?? INTERVIEW_DOMAINS[0];
  const kb = new InlineKeyboard();
  domain.specializations.forEach((spec, idx) => {
    kb.text(spec.slice(0, 36), `cfg:sp:${domain.id}:${idx}`).row();
  });
  kb.text("⬅️ Направления", "tr:interview").text("🏠 Меню", "nav:menu");
  return kb;
}

export function buildInterviewFormatKeyboard(): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const fmt of INTERVIEW_FORMATS) {
    kb.text(fmt.title, `cfg:f:${fmt.id}`).row();
  }
  kb.text("⬅️ Направления", "tr:interview").text("🏠 Меню", "nav:menu");
  return kb;
}

export function buildDifficultyKeyboard(
  track: Track,
  isExamMode: boolean
): InlineKeyboard {
  const kb = new InlineKeyboard()
    .text("🎯 Адаптивная", "cfg:d:adaptive")
    .row()
    .text("Junior", "cfg:d:junior")
    .text("Middle", "cfg:d:middle")
    .row()
    .text("Senior", "cfg:d:senior");

  if (track === "interview") {
    kb.text("Lead", "cfg:d:lead");
  }

  kb.row()
    .text(
      isExamMode ? "🛡 Режим экзамена: ВКЛ" : "🛡 Режим экзамена: ВЫКЛ",
      "cfg:exam:toggle"
    )
    .row()
    .text("🚀 Начать тренировку", "cfg:go")
    .row()
    .text("🏠 Главное меню", "nav:menu");

  return kb;
}

export function buildActiveTrainingKeyboard(params: {
  isExamMode: boolean;
  quizOptions?: QuizOption[];
}): InlineKeyboard {
  const kb = new InlineKeyboard();

  if (params.quizOptions && params.quizOptions.length > 0) {
    for (const opt of params.quizOptions) {
      const label =
        opt.text.length > 48 ? `${opt.text.slice(0, 45)}...` : opt.text;
      kb.text(label, `qz:${opt.id}`).row();
    }
  }

  if (!params.isExamMode) {
    kb.text("💡 Подсказка", "act:hint").text(
      "⏭ Следующий вопрос",
      "act:next"
    );
  } else {
    kb.text("⏭ Следующий вопрос", "act:next");
  }

  kb.row()
    .text("🎯 Сменить навык", "act:skill")
    .text("🏁 Завершить тренировку", "act:finish");

  return kb;
}

export function buildSkillSwitchKeyboard(track: Track): InlineKeyboard {
  const kb = new InlineKeyboard();
  if (track === "sales") {
    SALES_METHODOLOGIES.slice(0, 6).forEach((m, idx) => {
      kb.text(m.code, `sk:m:${m.code}`);
      if (idx % 3 === 2) kb.row();
    });
    kb.row().text("📚 Все методики", "tr:sales");
  } else {
    INTERVIEW_DOMAINS.slice(0, 6).forEach((d, idx) => {
      kb.text(d.title.slice(0, 22), `sk:d:${d.id}`);
      if (idx % 2 === 1) kb.row();
    });
    kb.row().text("💼 Все направления", "tr:interview");
  }

  kb.row()
    .text("↩️ Вернуться к текущей", "nav:resume")
    .text("🏠 Меню", "nav:menu");
  return kb;
}

export function buildMistakesKeyboard(
  mistakes: Array<{ id: string; skillTag: string; lastScore: number }>
): InlineKeyboard {
  const kb = new InlineKeyboard();
  for (const m of mistakes.slice(0, 5)) {
    const tag =
      m.skillTag.length > 26 ? `${m.skillTag.slice(0, 23)}...` : m.skillTag;
    kb.text(`🔁 ${tag} (${m.lastScore}/100)`, `mr:${m.id}`).row();
  }
  kb.text("⬅️ В меню", "nav:menu");
  return kb;
}

export function buildCompletedKeyboard(sessionId: string): InlineKeyboard {
  const kb = new InlineKeyboard();
  const appUrl = getAppUrl();
  if (appUrl.startsWith("https://")) {
    kb.url("🌐 Открыть разбор в вебе", `${appUrl}/training/${sessionId}`).row();
  }
  kb.text("🔄 Новая тренировка", "nav:menu").text("📊 Статистика", "nav:stats");
  return kb;
}
