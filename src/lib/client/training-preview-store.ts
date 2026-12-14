"use client";

import {
  getMethodologyByCode,
  CLIENT_PERSONAS,
  SALES_FORMATS,
} from "@/lib/domain/methodologies";
import { INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import type {
  AnswerEvaluation,
  DifficultyLevel,
  MethodologyCheck,
  QuizOption,
  TrainingMessage,
  TrainingSessionConfig,
  TrainingSessionData,
  VacancyAnalysis,
} from "@/lib/domain/training-types";

const SESSIONS_STORAGE_KEY = "skillforge_preview_sessions_v1";

function uid(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function readAllSessions(): Record<string, TrainingSessionData> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, TrainingSessionData>;
  } catch {
    return {};
  }
}

function writeAllSessions(map: Record<string, TrainingSessionData>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage limits
  }
}

export function getPreviewSession(id: string): TrainingSessionData | null {
  const all = readAllSessions();
  return all[id] ?? null;
}

export function listPreviewSessions(): TrainingSessionData[] {
  const all = readAllSessions();
  return Object.values(all).sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()
  );
}

export function savePreviewSession(session: TrainingSessionData): void {
  const all = readAllSessions();
  all[session.id] = session;
  writeAllSessions(all);
}

export function analyzeVacancyLocally(vacancyText: string): VacancyAnalysis {
  const text = vacancyText.trim();
  const lower = text.toLowerCase();

  const firstLine =
    text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 0) ?? "Целевая позиция";
  const role = firstLine.replace(/^вакансия\s*:\s*/i, "").slice(0, 80);

  let grade: VacancyAnalysis["grade"] = "middle";
  if (/\blead\b|тимлид|руководитель|architect/i.test(lower)) grade = "lead";
  else if (/\bsenior\b|сеньор|ведущ/i.test(lower)) grade = "senior";
  else if (/\bjunior\b|джун|стажёр|стажер/i.test(lower)) grade = "junior";

  const skillCatalog: Array<[RegExp, string]> = [
    [/typescript|\bts\b/, "TypeScript"],
    [/node\.?js/, "Node.js"],
    [/next\.?js/, "Next.js"],
    [/react/, "React"],
    [/postgres|postgresql|sql/, "PostgreSQL и оптимизация SQL"],
    [/docker|kubernetes|k8s/, "Docker / контейнеризация"],
    [/redis|кэш|cache/, "Кэширование (Redis)"],
    [/system design|архитектур|высоконагруж/, "System Design"],
    [/zod|валидац/, "Валидация контрактов (Zod)"],
    [/python|fastapi|django/, "Python / Backend"],
    [/test|vitest|jest|pytest|playwright/, "Автоматическое тестирование"],
    [/продаж|b2b|crm|переговор/, "B2B-переговоры и CRM"],
    [/product|метрик|custdev|a\/b/, "Продуктовые метрики и эксперименты"],
  ];

  const detected = skillCatalog
    .filter(([rx]) => rx.test(lower))
    .map(([, label]) => label);

  const mustHaveSkills =
    detected.length > 0
      ? detected.slice(0, 6)
      : ["Профильные хард-скиллы из описания", "Архитектура и принятие решений", "Практический опыт"];

  const niceToHaveSkills =
    detected.length > 6
      ? detected.slice(6, 9)
      : ["Code Review и декомпозиция", "Наблюдаемость и мониторинг"];

  const softSkills = [
    "Аргументация технических и бизнес-решений",
    "Работа в команде с продуктом и смежными ролями",
    "Прозрачная коммуникация рисков и сроков",
  ];

  const focusAreas = mustHaveSkills.slice(0, 3);
  const interviewPlan = [
    `Разбор ключевого опыта по позиции «${role}» и сложных рабочих задач`,
    `Углубление в: ${focusAreas[0] ?? "ключевой стек"}`,
    `Практический кейс / проектирование под требования вакансии`,
    `Поиск узких мест, оптимизация и разбор ошибок`,
    `Поведенческие вопросы и взаимодействие с командой`,
  ];

  return {
    role,
    grade,
    mustHaveSkills,
    niceToHaveSkills,
    softSkills,
    focusAreas,
    interviewPlan,
  };
}

function resolveEffectiveDifficulty(
  difficulty: DifficultyLevel
): Exclude<DifficultyLevel, "adaptive"> {
  if (difficulty === "adaptive") return "middle";
  return difficulty;
}

function buildInitialPrompt(
  config: TrainingSessionConfig,
  stepNumber: number
): Omit<TrainingMessage, "id" | "createdAt"> {
  if (config.track === "sales") {
    const methodology = getMethodologyByCode(config.methodology ?? "PAS");
    const persona =
      CLIENT_PERSONAS.find((p) => p.id === config.clientPersona) ??
      CLIENT_PERSONAS[0];
    const sphere = config.businessSphere?.trim() || "SaaS / B2B IT";
    const product =
      config.customProduct?.trim() ||
      `B2B-решение для автоматизации процессов в сфере «${sphere}»`;
    const audience =
      config.customAudience?.trim() || "Руководитель или собственник бизнеса (ЛПР)";

    if (config.format === "sales_copy") {
      return {
        stepNumber,
        role: "assistant",
        content: `Бриф #${stepNumber} (методика ${methodology.code}):\n• Сфера: ${sphere}\n• Продукт: ${product}\n• Целевая аудитория: ${audience}\n\nЗадача: напишите продающий текст (коммерческое предложение или короткое письмо для ЛПР) строго по шагам ${methodology.steps
          .map((s) => s.code)
          .join(" → ")}.`,
      };
    }

    if (config.format === "objection_handling") {
      const objectionsByPersona: Record<string, string> = {
        skeptical: `«Я уже слышал такие обещания от трёх подрядчиков. В сфере "${sphere}" ваши цифры на практике не сходятся. Докажите на фактах, зачем нам вообще что-то менять?»`,
        aggressive: `«У вас ценник в два раза выше рынка, а времени слушать презентацию у меня нет. Либо за 30 секунд скажите, почему это не слив бюджета, либо заканчиваем разговор!»`,
        doubting: `«Звучит неплохо, но команда и так перегружена. Мы боимся, что внедрение затянется и процессы встанут. Наверное, вернёмся к этому через полгода.»`,
        interested: `«Идея интересная, мы как раз смотрим варианты. Но финансовый директор точно спросит, за счёт чего это окупится в первом квартале. Как вы это объясните?»`,
      };
      return {
        stepNumber,
        role: "assistant",
        content: `Клиент (${persona.title.toLowerCase()}, ${sphere}):\n${
          objectionsByPersona[persona.id]
        }\n\nОтработайте возражение с опорой на методику ${methodology.code} (${methodology.steps
          .map((s) => s.title)
          .join(", ")}).`,
      };
    }

    if (config.format === "product_pitch") {
      return {
        stepNumber,
        role: "assistant",
        content: `Сценарий презентации (${persona.title.toLowerCase()} ЛПР, ${sphere}):\nВы вышли на 3-минутный питч для "${audience}". Продукт: ${product}.\nКлиент: «У вас есть пара минут. Расскажите, что вы предлагаете и какую конкретную задачу это закроет для нас?»`,
      };
    }

    return {
      stepNumber,
      role: "assistant",
      content: `Симуляция звонка (${persona.title.toLowerCase()} клиент, ${sphere}):\nКонтекст: ${product}. Вы общаетесь с представителем аудитории "${audience}".\nКлиент: «Добрый день. Я оставил заявку скорее для понимания рынка, сейчас у нас всё работает по-старому. С чего начнёте диалог?»`,
    };
  }

  // Interview track
  const spec =
    config.interviewSpecialization?.trim() ||
    config.interviewDomain ||
    "Профильная специализация";
  const vacancyPrefix = config.vacancyAnalysis
    ? `По вакансии «${config.vacancyAnalysis.role}»: `
    : "";

  if (config.format === "quiz") {
    const options: QuizOption[] = [
      {
        id: "opt_a",
        text: "Добавить составной индекс под условие WHERE + ORDER BY и проверить план выполнения через EXPLAIN ANALYZE",
        explanation: "Верно: индекс устраняет Seq Scan и сортировку в памяти, а EXPLAIN ANALYZE подтверждает эффект.",
      },
      {
        id: "opt_b",
        text: "Отключить транзакции и перевести все запросы в автокоммит, чтобы ускорить чтение",
        explanation: "Ошибочно: отключение транзакций не ускоряет тяжёлый SELECT и ломает целостность данных.",
      },
      {
        id: "opt_c",
        text: "Увеличить таймаут HTTP-запроса до 60 секунд на стороне клиента",
        explanation: "Ошибочно: маскирует проблему, но не устраняет деградацию БД и блокировки пула соединений.",
      },
      {
        id: "opt_d",
        text: "Заменить параметризованные запросы на конкатенацию строк для сокращения парсинга",
        explanation: "Критически неверно: создаёт уязвимость SQL-инъекции и ухудшает переиспользование планов.",
      },
    ];
    return {
      stepNumber,
      role: "assistant",
      content: `${vacancyPrefix}Вопрос #${stepNumber} (${spec}):\nЭндпоинт отчётности начал отвечать за 4.2 секунды при росте таблицы до 5 млн строк. Какое действие является первым инженерно корректным шагом?`,
      quizOptions: options,
      correctOptionId: "opt_a",
    };
  }

  if (config.format === "bug_hunt") {
    return {
      stepNumber,
      role: "assistant",
      content: `${vacancyPrefix}Задание «Поиск и исправление ошибок» (${spec}):\nНайдите все ошибки безопасности, производительности и логики в приведённом фрагменте, объясните последствия и напишите исправленный вариант:`,
      snippetLanguage: "typescript",
      buggySnippet: `async function getUserOrders(req: Request, db: DbClient) {
  const userId = req.query.userId;
  const rows = await db.query("SELECT * FROM orders WHERE user_id = '" + userId + "'");
  let total = 0;
  for (const r of rows) {
    const items = await db.query(\`SELECT price FROM order_items WHERE order_id = \${r.id}\`);
    items.forEach((i) => total += i.price);
  }
  return { orders: rows, total };
}`,
    };
  }

  if (config.format === "case_study") {
    return {
      stepNumber,
      role: "assistant",
      content: `${vacancyPrefix}Практический кейс #${stepNumber} (${spec}):\nУ сервиса резко выросло число повторных webhook-уведомлений от платёжного провайдера, из-за чего в БД дублируются операции начисления. Опишите, как вы спроектируете идемпотентную обработку, какие ограничения на уровне БД и API добавите и как проверите решение.`,
    };
  }

  if (config.format === "real_interview") {
    return {
      stepNumber,
      role: "assistant",
      content: `${vacancyPrefix}Интервьюер (${spec}):\n«Расскажите о самой сложной задаче или инциденте в вашей практике, связанной с ${
        config.vacancyAnalysis?.focusAreas[0] ?? spec
      }. Какая была исходная проблема, какие альтернативы вы рассматривали и как измерили результат?»`,
    };
  }

  return {
    stepNumber,
    role: "assistant",
    content: `${vacancyPrefix}Вопрос #${stepNumber} (${spec}):\nОбъясните ключевые архитектурные компромиссы при выборе между синхронной обработкой запросов и очередями задач. В каких сценариях очередь обязательна и какие риски она добавляет?`,
  };
}

function buildNextPrompt(
  session: TrainingSessionData,
  nextStep: number,
  lastAnswer: string
): Omit<TrainingMessage, "id" | "createdAt"> {
  const { config } = session;
  if (config.track === "sales") {
    const methodology = getMethodologyByCode(config.methodology ?? "PAS");
    const persona =
      CLIENT_PERSONAS.find((p) => p.id === config.clientPersona) ??
      CLIENT_PERSONAS[0];
    const followUps: Record<string, string[]> = {
      skeptical: [
        `«Хорошо, мысль понятна. Но покажите конкретно: какие гарантии вы фиксируете в договоре, если через месяц не будет обещанного эффекта?»`,
        `«Допустим, цифры выглядят логично. Сколько времени реально займёт запуск у моей команды и кто будет за это отвечать?»`,
      ],
      aggressive: [
        `«Это всё теория! Конкурент вчера дал скидку 25%. Зачем мне платить вам больше прямо сейчас?»`,
        `«Слишком много условий. Назовите один чёткий шаг, который я получу уже на этой неделе!»`,
      ],
      doubting: [
        `«А если сотрудники не станут пользоваться новым подходом и всё вернётся как было? У нас уже был такой опыт.»`,
        `«Можно ли сначала проверить это на одном небольшом участке, без риска для всей команды?»`,
      ],
      interested: [
        `«Да, это откликается. Какие данные от нас нужны для расчёта пилота и сколько стоит первый этап?»`,
        `«Отлично, давайте посмотрим на внедрение: какой следующий шаг вы предлагаете на этой неделе?»`,
      ],
    };

    if (config.format === "sales_copy") {
      return {
        stepNumber: nextStep,
        role: "assistant",
        content: `Раунд #${nextStep} (${methodology.code}):\nТеперь адаптируйте ваш текст под короткое follow-up сообщение в мессенджер (до 500 знаков) с акцентом на финальный шаг (${methodology.steps[methodology.steps.length - 1]?.title}) и снятие главного риска клиента.`,
      };
    }

    const pool = followUps[persona.id] ?? followUps.skeptical;
    const reply = pool[(nextStep - 2) % pool.length];
    const snippet = lastAnswer.trim().slice(0, 60);

    return {
      stepNumber: nextStep,
      role: "assistant",
      content: `Клиент (отреагировал на «${snippet}${lastAnswer.length > 60 ? "…" : ""}»):\n${reply}`,
    };
  }

  const spec =
    config.interviewSpecialization?.trim() ||
    config.interviewDomain ||
    "Профильная специализация";

  if (config.format === "quiz") {
    const quizStep2: QuizOption[] = [
      {
        id: "opt_a",
        text: "Использовать короткий TTL + распределённую блокировку / singleflight при обновлении кэша",
        explanation: "Верно: предотвращает cache stampede при одновременном сбросе популярного ключа.",
      },
      {
        id: "opt_b",
        text: "Удалить TTL и хранить все записи в кэше бесконечно без инвалидации",
        explanation: "Ошибочно: приводит к устаревшим данным и переполнению памяти.",
      },
      {
        id: "opt_c",
        text: "Перезапускать контейнер кэша каждые 10 минут по расписанию",
        explanation: "Ошибочно: гарантированно вызывает лавину запросов в основную БД после рестарта.",
      },
      {
        id: "opt_d",
        text: "Отключать кэш на пиковой нагрузке",
        explanation: "Ошибочно: в пик нагрузки БД получит максимальный удар без защиты.",
      },
    ];
    return {
      stepNumber: nextStep,
      role: "assistant",
      content: `Вопрос #${nextStep} (${spec}):\nКак защитить базу данных от эффекта «лавины кэша» (cache stampede), когда срок жизни горячего ключа истекает при высокой нагрузке?`,
      quizOptions: quizStep2,
      correctOptionId: "opt_a",
    };
  }

  if (config.format === "bug_hunt") {
    return {
      stepNumber: nextStep,
      role: "assistant",
      content: `Задание #${nextStep} («Поиск ошибок», ${spec}):\nПроверьте React/TypeScript компонент на утечки состояния, race condition и ошибки рендера:`,
      snippetLanguage: "tsx",
      buggySnippet: `function SearchResults({ query }: { query: string }) {
  const [items, setItems] = useState<string[]>([]);
  useEffect(() => {
    fetch("/api/search?q=" + query)
      .then((r) => r.json())
      .then((data) => setItems(data));
  });
  return items.map((item) => <div>{item}</div>);
}`,
    };
  }

  const followUpTopic =
    config.vacancyAnalysis?.interviewPlan[nextStep - 1] ??
    `углубление по теме ${spec}`;

  return {
    stepNumber: nextStep,
    role: "assistant",
    content: `Уточняющий вопрос #${nextStep} (${followUpTopic}):\nОпираясь на ваш предыдущий ответ, какие метрики или граничные случаи (edge cases) вы бы проверили в первую очередь и почему?`,
  };
}

function evaluateLocally(
  session: TrainingSessionData,
  stepNumber: number,
  answer: string,
  selectedOptionId?: string
): AnswerEvaluation {
  const trimmed = answer.trim();
  const wordCount = trimmed.split(/\s+/).filter(Boolean).length;
  const currentMsg = [...session.messages]
    .reverse()
    .find((m) => m.role === "assistant" && m.stepNumber === stepNumber);

  // Quiz scoring
  if (session.config.format === "quiz" && currentMsg?.quizOptions) {
    const selected = currentMsg.quizOptions.find((o) => o.id === selectedOptionId);
    const correct = currentMsg.quizOptions.find(
      (o) => o.id === currentMsg.correctOptionId
    );
    const isCorrect = selectedOptionId === currentMsg.correctOptionId;
    const score = isCorrect ? 92 : 36;

    return {
      id: uid("eval"),
      stepNumber,
      score,
      criteria: [
        {
          name: "Точность выбора",
          score: isCorrect ? 25 : 6,
          maxScore: 25,
          comment: isCorrect
            ? "Выбран инженерно корректный вариант."
            : "Выбранный вариант содержит архитектурный или безопасностный риск.",
        },
        {
          name: "Понимание механизма",
          score: isCorrect ? 23 : 10,
          maxScore: 25,
          comment: selected?.explanation ?? "См. разбор вариантов ниже.",
        },
        {
          name: "Учёт последствий в продакшене",
          score: isCorrect ? 22 : 10,
          maxScore: 25,
          comment: isCorrect
            ? "Решение снижает риски деградации сервиса."
            : "Предложенный подход может ухудшить доступность или безопасность.",
        },
        {
          name: "Аргументация",
          score: isCorrect ? 22 : 10,
          maxScore: 25,
          comment: wordCount > 5 ? "Добавлено пояснение к выбору." : "Можно дополнить коротким обоснованием.",
        },
      ],
      strengths: isCorrect
        ? ["Точное попадание в правильную практику", "Корректный приоритет диагностики"]
        : ["Зафиксирована попытка ответа — тема попадёт на повторение"],
      weaknesses: isCorrect
        ? []
        : ["Выбран неоптимальный вариант", "Рекомендуется разобрать причинно-следственную связь"],
      recommendations: [
        `Правильный вариант: ${correct?.text ?? ""}`,
        correct?.explanation ?? "",
      ].filter(Boolean),
      userAnswer: selected ? `${selected.text}${trimmed ? `\nКомментарий: ${trimmed}` : ""}` : trimmed,
      improvedAnswer: `${correct?.text ?? ""} — ${correct?.explanation ?? ""}`,
      reasoning: isCorrect
        ? "Тестовое задание решено верно."
        : "Ответ неверный; сравните свой выбор с разбором эталонного варианта.",
    };
  }

  const hasNumbers = /\d/.test(trimmed);
  const hasQuestionOrCta = /\?|давайте|предлагаю|созвон|пилот|шаг|проверим/i.test(trimmed);
  const lengthBonus = Math.min(8, Math.floor(wordCount / 8));

  const c1 = Math.min(25, 13 + lengthBonus + (hasNumbers ? 3 : 0));
  const c2 = Math.min(25, 12 + lengthBonus + (wordCount >= 18 ? 4 : 0));
  const c3 = Math.min(25, 13 + (hasNumbers ? 5 : 1) + Math.min(6, Math.floor(wordCount / 10)));
  const c4 = Math.min(25, 13 + (hasQuestionOrCta ? 7 : 2) + Math.min(4, Math.floor(wordCount / 15)));

  let methodologyChecks: MethodologyCheck[] | undefined;
  let improvedAnswer = "";

  if (session.config.track === "sales") {
    const methodology = getMethodologyByCode(session.config.methodology ?? "PAS");
    methodologyChecks = methodology.steps.map((step, idx) => {
      const hasStepSignal =
        wordCount >= 12 + idx * 5 && (idx !== methodology.steps.length - 1 || hasQuestionOrCta);
      const status: MethodologyCheck["status"] = hasStepSignal
        ? "met"
        : wordCount >= 8
          ? "partial"
          : "missed";
      return {
        step: step.code,
        label: step.title,
        status,
        feedback:
          status === "met"
            ? `Этап «${step.title}» прослеживается в ответе.`
            : status === "partial"
              ? `Этап «${step.title}» намечен, но не хватает конкретики или цифр.`
              : `Этап «${step.title}» пропущен — стоит явно проговорить: ${step.promptQuestion}`,
      };
    });
    improvedAnswer = methodology.goodExample;
  } else {
    improvedAnswer =
      "Структурированный вариант: 1) Зафиксируйте исходную проблему и метрику (latency/throughput/ошибки); 2) Назовите 2 архитектурных варианта и их компромиссы; 3) Укажите конкретные механизмы защиты (идемпотентность, индексы, валидация, отмена запросов); 4) Опишите, как проверите результат мониторингом и тестами.";
  }

  const score = c1 + c2 + c3 + c4;

  return {
    id: uid("eval"),
    stepNumber,
    score,
    criteria:
      session.config.track === "sales"
        ? [
            {
              name: "Структура и методика",
              score: c1,
              maxScore: 25,
              comment: "Оценена полнота прохождения этапов выбранной методики.",
            },
            {
              name: "Работа с потребностью / возражением",
              score: c2,
              maxScore: 25,
              comment: "Учёт позиции и характера клиента без защитной реакции.",
            },
            {
              name: "Ценность и аргументация",
              score: c3,
              maxScore: 25,
              comment: hasNumbers
                ? "В ответе использованы цифры и измеримые факты."
                : "Добавьте конкретные числа, сроки или кейс для усиления доверия.",
            },
            {
              name: "Тон и ведение к следующему шагу",
              score: c4,
              maxScore: 25,
              comment: hasQuestionOrCta
                ? "Зафиксирован вопрос или предложение следующего шага."
                : "Завершайте реплику чётким вопросом или целевым действием.",
            },
          ]
        : [
            {
              name: "Предметная точность",
              score: c1,
              maxScore: 25,
              comment: "Корректность терминов и технических механизмов.",
            },
            {
              name: "Глубина и детализация",
              score: c2,
              maxScore: 25,
              comment: "Раскрытие причин, ограничений и граничных случаев.",
            },
            {
              name: "Структура и ясность",
              score: c3,
              maxScore: 25,
              comment: "Логическая последовательность изложения.",
            },
            {
              name: "Практичность и примеры",
              score: c4,
              maxScore: 25,
              comment: "Наличие измеримых примеров, метрик или проверок.",
            },
          ],
    methodologyChecks,
    strengths: [
      wordCount >= 15
        ? "Развёрнутая формулировка мысли без односложных отписок"
        : "Чёткий и лаконичный фокус ответа",
      hasNumbers
        ? "Присутствует привязка к числам или параметрам"
        : "Сохранена деловая интонация ответа",
    ],
    weaknesses: [
      ...(hasNumbers ? [] : ["Не хватает конкретных метрик, цифр или сроков"]),
      ...(hasQuestionOrCta
        ? []
        : ["Нет явного перехода к следующему шагу / проверочного критерия"]),
    ],
    recommendations: [
      session.config.track === "sales"
        ? "Явно разделяйте аргументы по этапам методики и закрывайте реплику вопросом к ЛПР."
        : "Начинайте с сути решения, затем называйте компромиссы и способ проверки результата.",
      "В Фазе 2 (Шаг 6) этот разбор будет выполняться живым серверным LLM с учётом всей истории сессии.",
    ],
    userAnswer: trimmed,
    improvedAnswer,
    reasoning:
      "Локальный структурный превью-разбор Фазы 1 (сумма 4 критериев по 25 баллов).",
  };
}

export function createPreviewSession(
  config: TrainingSessionConfig
): TrainingSessionData {
  const id = uid("tr");
  const effectiveDiff = resolveEffectiveDifficulty(config.difficulty);
  const firstPrompt = buildInitialPrompt(config, 1);

  const topic =
    config.track === "sales"
      ? `${config.methodology ?? "PAS"} · ${
          SALES_FORMATS.find((f) => f.id === config.format)?.title ?? "Продажи"
        } (${config.businessSphere || "B2B"})`
      : config.vacancyAnalysis
        ? `Вакансия: ${config.vacancyAnalysis.role}`
        : `${config.interviewSpecialization || config.interviewDomain || "Собеседование"} · ${
            INTERVIEW_FORMATS.find((f) => f.id === config.format)?.title ?? "Интервью"
          }`;

  const session: TrainingSessionData = {
    id,
    topic,
    status: "active",
    config,
    difficultyEffective: effectiveDiff,
    currentStep: 1,
    totalSteps: config.format === "sales_copy" ? 3 : 5,
    messages: [
      {
        ...firstPrompt,
        id: uid("msg"),
        createdAt: new Date().toISOString(),
      },
    ],
    evaluations: [],
    averageScore: null,
    startedAt: new Date().toISOString(),
    completedAt: null,
  };

  savePreviewSession(session);
  return session;
}

export function submitPreviewAnswer(
  sessionId: string,
  payload: {
    answer: string;
    inputMode: "text" | "voice";
    selectedOptionId?: string;
  }
): TrainingSessionData | null {
  const session = getPreviewSession(sessionId);
  if (!session || session.status === "completed") return session;

  const userMessage: TrainingMessage = {
    id: uid("msg"),
    stepNumber: session.currentStep,
    role: "user",
    content: payload.answer.trim() || "(Выбран вариант ответа)",
    inputMode: payload.inputMode,
    selectedOptionId: payload.selectedOptionId,
    createdAt: new Date().toISOString(),
  };

  const evaluation = evaluateLocally(
    session,
    session.currentStep,
    payload.answer,
    payload.selectedOptionId
  );

  const nextEvaluations = [...session.evaluations, evaluation];
  const isLastStep = session.currentStep >= session.totalSteps;
  const nextMessages = [...session.messages, userMessage];

  let nextStep = session.currentStep;
  let status: TrainingSessionData["status"] = session.status;
  let completedAt = session.completedAt;

  if (isLastStep) {
    status = "completed";
    completedAt = new Date().toISOString();
  } else {
    nextStep = session.currentStep + 1;
    const followUp = buildNextPrompt(session, nextStep, payload.answer);
    nextMessages.push({
      ...followUp,
      id: uid("msg"),
      createdAt: new Date().toISOString(),
    });
  }

  const avg =
    nextEvaluations.length > 0
      ? Math.round(
          nextEvaluations.reduce((acc, item) => acc + item.score, 0) /
            nextEvaluations.length
        )
      : null;

  const updated: TrainingSessionData = {
    ...session,
    status,
    currentStep: nextStep,
    messages: nextMessages,
    evaluations: nextEvaluations,
    averageScore: avg,
    completedAt,
  };

  savePreviewSession(updated);
  return updated;
}

export function requestPreviewHint(sessionId: string): TrainingSessionData | null {
  const session = getPreviewSession(sessionId);
  if (!session || session.status === "completed" || session.config.isExamMode) {
    return session;
  }

  let hintText =
    "Сформулируйте ответ в 3 тезисах: контекст проблемы, конкретный механизм с цифрой и проверочный шаг/вопрос.";

  if (session.config.track === "sales") {
    const methodology = getMethodologyByCode(session.config.methodology ?? "PAS");
    const step =
      methodology.steps[
        Math.min(session.currentStep - 1, methodology.steps.length - 1)
      ];
    hintText = `Подсказка по ${methodology.code} (фокус на ${step.title}): ${step.promptQuestion} Избегайте общих фраз — добавьте конкретную метрику.`;
  } else if (session.config.format === "bug_hunt") {
    hintText =
      "Подсказка: проверьте входную валидацию/SQL-параметризацию, N+1 запросы, зависимости useEffect, keys в списках и race condition.";
  }

  const updated: TrainingSessionData = {
    ...session,
    messages: [
      ...session.messages,
      {
        id: uid("hint"),
        stepNumber: session.currentStep,
        role: "hint",
        content: hintText,
        createdAt: new Date().toISOString(),
      },
    ],
  };
  savePreviewSession(updated);
  return updated;
}

export function advancePreviewStep(sessionId: string): TrainingSessionData | null {
  const session = getPreviewSession(sessionId);
  if (!session || session.status === "completed") return session;

  if (session.currentStep >= session.totalSteps) {
    return completePreviewSession(sessionId);
  }

  const nextStep = session.currentStep + 1;
  const nextPrompt = buildNextPrompt(session, nextStep, "");

  const updated: TrainingSessionData = {
    ...session,
    currentStep: nextStep,
    messages: [
      ...session.messages,
      {
        id: uid("msg"),
        ...nextPrompt,
        createdAt: new Date().toISOString(),
      },
    ],
  };

  savePreviewSession(updated);
  return updated;
}

export function completePreviewSession(sessionId: string): TrainingSessionData | null {
  const session = getPreviewSession(sessionId);
  if (!session) return null;

  const avg =
    session.evaluations.length > 0
      ? Math.round(
          session.evaluations.reduce((acc, item) => acc + item.score, 0) /
            session.evaluations.length
        )
      : null;

  const updated: TrainingSessionData = {
    ...session,
    status: "completed",
    averageScore: avg,
    completedAt: session.completedAt ?? new Date().toISOString(),
  };

  savePreviewSession(updated);
  return updated;
}
