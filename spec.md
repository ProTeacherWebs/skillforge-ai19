# Техническая спецификация (Technical Specification) — SkillForge AI

## 1. Технологический стек (Free-tier & Vercel-ready)

| Слой | Технология | Обоснование выбора |
| :--- | :--- | :--- |
| Фреймворк | **Next.js 15 (App Router)** + **React 19** + **TypeScript** | Единый fullstack-проект (SSR/RSC + API Routes), нативный деплой на Vercel без доработок. |
| Стили и UI | **Tailwind CSS v4**, `next-themes`, `lucide-react`, `recharts` | Быстрая адаптивная вёрстка, светлая/тёмная тема, графики прогресса, кастомная дизайн-система без шаблонных библиотек. |
| База данных | **PostgreSQL (Neon Serverless)** + `@neondatabase/serverless` | Бесплатный облачный Postgres для Vercel (HTTP/WebSocket драйвер без исчерпания пула соединений) и совместимость с локальным Postgres. |
| ORM и миграции | **Drizzle ORM** (`drizzle-orm`, `drizzle-kit`) | Строгая типизация схемы на TypeScript, минимальный cold-start в serverless, лёгкие миграции. |
| Аутентификация | `bcryptjs` + `jose` (JWT в `HttpOnly` cookie) | Автономная бесплатная авторизация без привязки к платным Auth-сервисам. |
| AI-движок | **Универсальный LLM-клиент** (`Groq` / `Google Gemini` / `OpenRouter` / `OpenAI`) + `zod` | Бесплатные API-тарифы (Groq `llama-3.3-70b-versatile`, Gemini `4-hydrogen` с fallback на 3.x) с fallback между провайдерами и строгой JSON-валидацией через Zod. |
| Распознавание речи | **Web Speech API** (клиент) + **Groq Whisper** (`whisper-large-v3-turbo`) через `/api/speech/transcribe` | Мгновенный ввод в поддерживаемых браузерах + надёжный серверный fallback для аудиофайлов и голосовых сообщений Telegram. |
| Telegram-бот | **grammY** (`grammy`) | Нативная поддержка serverless webhook (`webhookCallback` для Next.js Route Handler на Vercel) и long-polling для локального запуска. |
| Тестирование | **Vitest** | Быстрые unit/integration тесты доменной логики, валидаторов AI и алгоритмов адаптивности. |

---

## 2. Архитектура системы

```mermaid
flowchart TB
    UserWeb["Веб-клиент (Next.js App Router + Web Speech API)"]
    UserTG["Пользователь Telegram (Inline-кнопки + Голос/Текст)"]
    ExtResume["Внешний конструктор резюме"]

    subgraph Vercel["Vercel Serverless / Local Node.js"]
        NextPages["App Router Pages & SSR"]
        ApiTraining["API: /api/trainings/*, /api/interviews/*"]
        ApiAnalytics["API: /api/dashboard, /api/mistakes, /api/learning-plan"]
        ApiBridge["Open API: /api/integrations/resume-bridge"]
        ApiSpeech["API: /api/speech/transcribe"]
        ApiWebhook["API: /api/telegram/webhook"]
        Domain["Domain Services (Scoring, Adaptive, Mistakes, Methodologies)"]
        AiClient["AI Client (Groq / Gemini / OpenRouter + Zod)"]
        BotCore["grammY Bot Handlers & Inline FSM"]
    end

    DB[("Neon PostgreSQL (Drizzle ORM)")]
    LLM["LLM Provider API (Groq / Gemini)"]
    Whisper["Speech-to-Text API (Groq Whisper)"]
    TGPlatform["Telegram Bot API"]

    UserWeb --> NextPages
    UserWeb --> ApiTraining
    UserWeb --> ApiAnalytics
    UserWeb --> ApiSpeech
    ExtResume -->|"POST JSON (gap data)"| ApiBridge
    ApiBridge -->|"shortCode, webUrl, telegramUrl"| ExtResume
    UserTG <-->|"Webhook / Polling"| TGPlatform
    TGPlatform <--> ApiWebhook
    ApiWebhook --> BotCore
    BotCore --> Domain
    ApiTraining --> Domain
    ApiAnalytics --> Domain
    ApiBridge --> Domain
    Domain --> AiClient
    AiClient --> LLM
    ApiSpeech --> Whisper
    BotCore --> Whisper
    Domain --> DB
    BotCore --> DB
```

### Ключевые архитектурные принципы
1. **Серверное хранение секретов:** ни один ключ (`AI_API_KEY`, `GROQ_API_KEY`, `GEMINI_API_KEY`, `TELEGRAM_BOT_TOKEN`, `JWT_SECRET`, `DATABASE_URL`) не имеет префикса `NEXT_PUBLIC_` и не попадает в клиент.
2. **Stateless Serverless + Stateful DB:** контекст тренировок, состояние Telegram-диалога и шаги сценариев хранятся в PostgreSQL, а не в памяти процесса — это гарантирует стабильную работу на Vercel между разными serverless-вызовами.
3. **Единое доменное ядро:** веб-тренажёр и Telegram-бот используют одни и те же функции из `src/lib/domain/*` и `src/lib/ai/*`, поэтому качество генерации, подсчёт баллов, очередь ошибок и адаптивность полностью идентичны в обоих каналах.

---

## 3. Структура проекта

```text
skillforge-ai/
├── prd.md
├── spec.md
├── tasks.md
├── package.json
├── next.config.ts
├── drizzle.config.ts
├── tsconfig.json
├── .env.example
├── src/
│   ├── app/
│   │   ├── layout.tsx                   # Шрифты, ThemeProvider, AuthProvider
│   │   ├── globals.css                  # Дизайн-токены светлой и тёмной тем
│   │   ├── page.tsx                     # Главная / быстрый вход в тренажёры
│   │   ├── login/page.tsx               # Вход и регистрация
│   │   ├── dashboard/page.tsx           # Дашборд, графики, радар навыков
│   │   ├── sales/page.tsx               # Тренажёр продаж и маркетинга
│   │   ├── interviews/page.tsx          # Подготовка к собеседованиям + по вакансии
│   │   ├── training/[id]/page.tsx       # Универсальная комната тренировки / экзамена
│   │   ├── mistakes/page.tsx            # Работа над ошибками
│   │   ├── learning-plan/page.tsx       # Персональный AI-план обучения
│   │   ├── history/page.tsx             # История тренировок + детальный просмотр
│   │   ├── scenarios/page.tsx           # Конструктор собственных сценариев
│   │   ├── knowledge/page.tsx           # База знаний (12 методик + интервью)
│   │   ├── integrations/page.tsx        # Документация Open API и тест конструктора резюме
│   │   ├── profile/page.tsx             # Личный кабинет и привязка Telegram
│   │   ├── r/[code]/page.tsx            # Короткая ссылка из конструктора резюме
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── auth/{register,login,logout,me}/route.ts
│   │       ├── trainings/route.ts
│   │       ├── trainings/[id]/route.ts
│   │       ├── trainings/[id]/{respond,hint,next,complete}/route.ts
│   │       ├── interviews/parse-vacancy/route.ts
│   │       ├── speech/transcribe/route.ts
│   │       ├── scenarios/route.ts
│   │       ├── scenarios/[id]/route.ts
│   │       ├── dashboard/route.ts
│   │       ├── mistakes/route.ts
│   │       ├── mistakes/[id]/retry/route.ts
│   │       ├── learning-plan/route.ts
│   │       ├── knowledge/route.ts
│   │       ├── integrations/resume-bridge/route.ts
│   │       ├── integrations/resume-bridge/[code]/route.ts
│   │       └── telegram/{webhook,link}/route.ts
│   ├── components/
│   │   ├── layout/                      # AppShell, Sidebar, ThemeToggle, UserMenu
│   │   ├── training/                    # ChatRoom, VoiceRecorder, ScoreCard, MethodologyChecklist, ExamTimer
│   │   ├── dashboard/                   # ProgressCharts, SkillRadar, KpiStrip
│   │   ├── forms/                       # SalesSetup, InterviewSetup, VacancyAnalyzer, ScenarioBuilder
│   │   └── ui/                          # Базовые компоненты (Button, Card, Badge, Modal, Tabs, Input)
│   ├── lib/
│   │   ├── env.ts                       # Валидация переменных окружения
│   │   ├── auth/                        # JWT, cookies, хеширование паролей, getCurrentUser
│   │   ├── db/
│   │   │   ├── index.ts                 # Подключение Neon / pg + Drizzle
│   │   │   └── schema.ts                # Все таблицы PostgreSQL
│   │   ├── domain/
│   │   │   ├── methodologies.ts         # Каталог 12 методик продаж (шаги, формулы, примеры)
│   │   │   ├── interviews.ts            # Направления, специализации, форматы, гайды
│   │   │   ├── adaptive.ts              # Расчёт адаптивной сложности
│   │   │   ├── mistakes.ts              # Очередь ошибок и закрытие пробелов
│   │   │   └── training-engine.ts       # Оркестрация создания/шага/оценки/завершения сессии
│   │   ├── ai/
│   │   │   ├── client.ts                # Провайдер-агностичный вызов LLM + retry + JSON repair
│   │   │   ├── schemas.ts               # Zod-схемы ответов AI
│   │   │   └── prompts.ts               # Системные промпты для продаж, интервью, планов и разбора
│   │   ├── speech/
│   │   │   └── transcribe.ts            # Groq Whisper клиент для webm/ogg/mp3
│   │   └── telegram/
│   │       ├── bot.ts                   # Инициализация grammY и регистрация обработчиков
│   │       ├── keyboards.ts             # Генераторы Inline-клавиатур
│   │       └── handlers.ts              # FSM переходов по callback_data и обработка текста/голоса
└── scripts/
    ├── bot-dev.ts                       # Локальный запуск Telegram-бота в режиме polling
    └── set-webhook.ts                   # Утилита регистрации webhook на Vercel
```

---

## 4. Схема базы данных PostgreSQL (Drizzle ORM)

### 4.1. `users`
- `id`: `uuid` PK
- `email`: `text` unique not null
- `passwordHash`: `text` not null
- `name`: `text` not null
- `targetRole`: `text` nullable
- `preferredTheme`: `text` default `'system'`
- `createdAt`, `updatedAt`: `timestamp`

### 4.2. `telegram_users`
- `id`: `uuid` PK
- `telegramId`: `bigint` unique not null
- `username`: `text` nullable
- `firstName`: `text` nullable
- `userId`: `uuid` FK → `users.id` nullable (привязка к веб-аккаунту)
- `linkCode`: `text` nullable (одноразовый код привязки из профиля)
- `createdAt`, `updatedAt`: `timestamp`

### 4.3. `custom_scenarios`
- `id`: `uuid` PK
- `userId`: `uuid` FK → `users.id` nullable (null для системных/шаблонных, uuid для пользовательских)
- `track`: `text` not null (`'sales' | 'interview'`)
- `title`: `text` not null
- `businessSphere`: `text` nullable
- `productDescription`: `text` nullable
- `targetAudience`: `text` nullable
- `methodology`: `text` nullable
- `clientPersona`: `text` nullable (`'skeptical' | 'aggressive' | 'doubting' | 'interested'`)
- `interviewDomain`: `text` nullable
- `interviewSpecialization`: `text` nullable
- `difficulty`: `text` not null (`'junior' | 'middle' | 'senior' | 'lead' | 'adaptive'`)
- `format`: `text` not null
- `promptContext`: `text` not null
- `createdAt`: `timestamp`

### 4.4. `resume_bridge_sessions`
- `id`: `uuid` PK
- `shortCode`: `varchar(12)` unique not null
- `position`: `text` not null
- `matchPercent`: `integer` not null (`0–100`)
- `missingSkills`: `jsonb` (`string[]`) not null
- `vacancyDescription`: `text` not null
- `candidateName`: `text` nullable
- `externalUserId`: `text` nullable
- `aiBriefing`: `jsonb` nullable (подготовленный AI фокус-план по пробелам)
- `claimedByUserId`: `uuid` FK → `users.id` nullable
- `expiresAt`: `timestamp` not null
- `createdAt`: `timestamp`

### 4.5. `training_sessions`
- `id`: `uuid` PK
- `userId`: `uuid` FK → `users.id` nullable (nullable для гостевого запуска по resume-bridge или бота)
- `telegramUserId`: `uuid` FK → `telegram_users.id` nullable
- `resumeBridgeId`: `uuid` FK → `resume_bridge_sessions.id` nullable
- `customScenarioId`: `uuid` FK → `custom_scenarios.id` nullable
- `track`: `text` not null (`'sales' | 'interview'`)
- `format`: `text` not null (`'client_simulation' | 'objection_handling' | 'sales_copy' | 'product_pitch' | 'free_answer' | 'quiz' | 'real_interview' | 'case_study' | 'bug_hunt'`)
- `status`: `text` not null (`'active' | 'completed'`)
- `isExamMode`: `boolean` default `false` not null
- `examTimeLimitSec`: `integer` nullable
- `difficultyRequested`: `text` not null
- `difficultyEffective`: `text` not null
- `topic`: `text` not null (краткое название темы/вакансии/методики)
- `config`: `jsonb` not null (методика, сфера, характер клиента, домен, специализация, текст вакансии, недостающие навыки, текущий план вопросов)
- `currentStep`: `integer` default `1` not null
- `totalSteps`: `integer` default `5` not null
- `averageScore`: `integer` nullable
- `summary`: `jsonb` nullable (итоговые сильные/слабые стороны, рекомендации, вердикт)
- `sourceChannel`: `text` not null (`'web' | 'telegram' | 'resume_bridge'`)
- `startedAt`: `timestamp` not null
- `completedAt`: `timestamp` nullable

### 4.6. `training_messages`
- `id`: `uuid` PK
- `sessionId`: `uuid` FK → `training_sessions.id` on delete cascade
- `stepNumber`: `integer` not null
- `role`: `text` not null (`'assistant' | 'user' | 'hint' | 'system'`)
- `content`: `text` not null
- `metadata`: `jsonb` nullable (варианты теста, код/кейс с ошибками, транскрибация голоса, таймер)
- `createdAt`: `timestamp` not null

### 4.7. `evaluations`
- `id`: `uuid` PK
- `sessionId`: `uuid` FK → `training_sessions.id` on delete cascade
- `messageId`: `uuid` FK → `training_messages.id` on delete cascade
- `userId`: `uuid` FK → `users.id` nullable
- `skillTag`: `text` not null (например `'PAS'`, `'objection_handling'`, `'React'`, `'System Design'`)
- `score`: `integer` not null (`0–100`)
- `criteria`: `jsonb` not null (`[{ name, score, maxScore, comment }]`)
- `methodologyChecks`: `jsonb` nullable (`[{ step, status: 'met' | 'partial' | 'missed', feedback }]`)
- `strengths`: `jsonb` (`string[]`) not null
- `weaknesses`: `jsonb` (`string[]`) not null
- `recommendations`: `jsonb` (`string[]`) not null
- `improvedAnswer`: `text` not null
- `reasoning`: `text` not null
- `createdAt`: `timestamp` not null

### 4.8. `skill_profiles`
- `id`: `uuid` PK
- `userId`: `uuid` FK → `users.id` not null
- `track`: `text` not null
- `skillTag`: `text` not null
- `currentDifficulty`: `text` not null
- `attemptsCount`: `integer` default `0` not null
- `avgScore`: `integer` default `0` not null
- `lastScores`: `jsonb` (`number[]`) default `[]` not null
- `updatedAt`: `timestamp` not null
- Уникальный индекс `(userId, track, skillTag)`

### 4.9. `mistake_items`
- `id`: `uuid` PK
- `userId`: `uuid` FK → `users.id` nullable
- `telegramUserId`: `uuid` FK → `telegram_users.id` nullable
- `sessionId`: `uuid` FK → `training_sessions.id` on delete cascade
- `evaluationId`: `uuid` FK → `evaluations.id` on delete cascade
- `track`: `text` not null
- `skillTag`: `text` not null
- `questionPrompt`: `text` not null
- `userAnswer`: `text` not null
- `weaknesses`: `jsonb` (`string[]`) not null
- `targetGuidance`: `text` not null
- `lastScore`: `integer` not null
- `retryCount`: `integer` default `0` not null
- `status`: `text` not null (`'open' | 'resolved'`)
- `resolvedAt`: `timestamp` nullable
- `createdAt`: `timestamp` not null

### 4.10. `learning_plans` и `learning_plan_items`
- `learning_plans`: `id`, `userId`, `title`, `goal`, `summary`, `createdAt`, `isActive`.
- `learning_plan_items`: `id`, `planId` FK, `orderIndex`, `track`, `skillTag`, `title`, `description`, `recommendedFormat`, `recommendedDifficulty`, `targetScore`, `status` (`'pending' | 'in_progress' | 'completed'`), `completedAt`.

### 4.11. `telegram_bot_states`
- `telegramId`: `bigint` PK
- `state`: `text` not null (`'menu' | 'awaiting_custom_topic' | 'awaiting_skill_pick' | 'in_training'`)
- `draftConfig`: `jsonb` not null (временный выбор направления/методики/сложности/формата/характера перед стартом)
- `activeSessionId`: `uuid` FK → `training_sessions.id` nullable
- `updatedAt`: `timestamp` not null

---

## 5. Контракты API (REST)

### 5.1. Аутентификация
- `POST /api/auth/register` — `{ name, email, password, targetRole? }` → `201` + Set-Cookie `sf_session`.
- `POST /api/auth/login` — `{ email, password }` → `200` + Set-Cookie `sf_session`.
- `POST /api/auth/logout` — очистка cookie.
- `GET /api/auth/me` — текущий пользователь (или `null`).

### 5.2. Тренажёр (общий для продаж и собеседований)
- `GET /api/trainings` — список сессий пользователя (фильтры `track`, `status`, `limit`, `offset`).
- `POST /api/trainings` — запуск новой сессии:
  - общие поля: `track`, `format`, `difficulty`, `isExamMode`, `examTimeLimitSec?`, `customScenarioId?`, `resumeBridgeCode?`, `mistakeItemId?`
  - для продаж: `methodology`, `businessSphere`, `clientPersona`, `customProduct?`, `customAudience?`
  - для интервью: `interviewDomain`, `interviewSpecialization`, `vacancyText?`, `vacancyAnalysis?`, `customTopic?`
  - возвращает `{ session, initialMessage }`.
- `GET /api/trainings/[id]` — полная сессия, сообщения, оценки и текущий таймер/статус.
- `POST /api/trainings/[id]/respond` — `{ answer, inputMode: 'text' | 'voice', selectedOptions?: string[] }` → сохраняет ответ, вызывает AI-оценку (в режиме экзамена оценка скрывается в ответе API до завершения и возвращается нейтральное подтверждение + следующий вопрос; в обычном режиме сразу возвращается `evaluation` + реакция клиента/уточняющий вопрос интервьюера или флаг завершения).
- `POST /api/trainings/[id]/hint` — заблокирован в режиме экзамена (`403`); в обычном режиме генерирует контекстную подсказку без раскрытия готового ответа.
- `POST /api/trainings/[id]/next` — принудительный переход к следующему вопросу/этапу.
- `POST /api/trainings/[id]/complete` — завершает сессию, рассчитывает итоговый средний балл, обновляет `skill_profiles`, генерирует итоговый `summary` (в режиме экзамена раскрывает все отложенные `evaluations`).

### 5.3. Анализ вакансии и речь
- `POST /api/interviews/parse-vacancy` — `{ vacancyText }` → возвращает `{ role, grade, mustHaveSkills, niceToHaveSkills, softSkills, focusAreas, interviewPlan }`.
- `POST /api/speech/transcribe` — `multipart/form-data` (`audio`, `language?: 'ru'`) → `{ text, provider }`.

### 5.4. Сценарии, дашборд, ошибки, план обучения, база знаний
- `GET / POST /api/scenarios` и `PATCH / DELETE /api/scenarios/[id]`.
- `GET /api/dashboard` — KPI, динамика по дням, разбивка по навыкам/методикам, недавние сессии.
- `GET /api/mistakes` и `POST /api/mistakes/[id]/retry` (создаёт целевую тренировку по ошибке).
- `GET / POST / PATCH /api/learning-plan` (генерация AI-плана по истории пользователя и обновление статусов шагов).
- `GET /api/knowledge` — каталог 12 методик и справочника интервью.

### 5.5. Открытое API для внешнего конструктора резюме
- `POST /api/integrations/resume-bridge` (поддерживает `OPTIONS` preflight и CORS `*`):
  - Запрос:
    ```json
    {
      "position": "Middle Backend Developer (Node.js)",
      "matchPercent": 64,
      "missingSkills": ["PostgreSQL оптимизация", "System Design", "Docker"],
      "vacancyDescription": "Полный текст вакансии...",
      "candidateName": "Алексей",
      "externalUserId": "ext-123",
      "preferredMode": "auto"
    }
    ```
  - Ответ `201`:
    ```json
    {
      "sessionId": "uuid",
      "shortCode": "k9m2p7x4",
      "webUrl": "https://skillforge.example.com/r/k9m2p7x4",
      "telegramUrl": "https://t.me/SkillForgeAIBot?start=rb_k9m2p7x4",
      "expiresAt": "2027-01-13T19:00:00.000Z"
    }
    ```
- `GET /api/integrations/resume-bridge/[code]` — данные карточки пробелов для страницы `/r/[code]`.

### 5.6. Telegram Webhook и привязка
- `POST /api/telegram/webhook` — проверяет заголовок `X-Telegram-Bot-Api-Secret-Token` относительно `TELEGRAM_WEBHOOK_SECRET`, передаёт update в `grammY`.
- `POST /api/telegram/link` — генерирует одноразовый код в личном кабинете или проверяет статус привязки.

---

## 6. Алгоритмы ключевых подсистем

### 6.1. Оценка ответов по 100-балльной шкале
AI возвращает строгий JSON, валидируемый Zod-схемой `EvaluationSchema`:
- `criteria`: массив из 4 критериев по 25 баллов (сумма строго `0–100`, пересчитывается на сервере как `sum(criteria.score)` во избежание арифметических расхождений LLM):
  - Для продаж: `Структура и методика (0–25)`, `Работа с потребностью/возражением (0–25)`, `Ценность и аргументация (0–25)`, `Тон и ведение к следующему шагу (0–25)`.
  - Для собеседований: `Техническая/предметная точность (0–25)`, `Глубина и детализация (0–25)`, `Структура и ясность изложения (0–25)`, `Практичность и примеры (0–25)`.
- `methodologyChecks` (для продаж): каждый этап выбранной методики (`P`, `A`, `S` и т.д.) со статусом `met | partial | missed` и комментарием.
- `strengths`, `weaknesses`, `recommendations`, `improvedAnswer`, `reasoning`.

### 6.2. Адаптивная сложность
Порядок уровней: `['junior', 'middle', 'senior', 'lead']` (для продаж максимум `senior`).
При `difficultyRequested === 'adaptive'`:
- Из `skill_profiles` берутся последние `N <= 5` оценок для `(userId, track, skillTag)`.
- Среднее `avg >= 82` минимум по 2 недавним попыткам → повышение на 1 уровень.
- Среднее `avg <= 55` минимум по 2 попыткам → понижение на 1 уровень.
- Иначе сохраняется текущий уровень (по умолчанию для нового навыка — `middle`).

### 6.3. Очередь «Работа над ошибками»
- При создании `evaluation`: если `score < 70` ИЛИ в `methodologyChecks` есть элементы со статусом `missed` — автоматически создаётся запись в `mistake_items` со статусом `'open'`.
- При повторной тренировке из `mistake_items` (`mistakeItemId` передан в сессию): если новая оценка `>= 80` и нет пропущенных этапов — запись переводится в `'resolved'` с фиксацией `resolvedAt`; иначе обновляются `lastScore` и `retryCount`.

### 6.4. Конечный автомат Telegram-бота (только Inline-кнопки)
- Формат `callback_data` (до 64 байт): `nav:menu`, `tr:sales`, `tr:interview`, `tr:custom`, `tr:mistakes`, `cfg:m:<code_or_idx>`, `cfg:p:<persona>`, `cfg:f:<format>`, `cfg:d:<diff>`, `cfg:go`, `act:hint`, `act:next`, `act:skill`, `act:finish`, `sk:<tag>`.
- Единственный момент ввода текста без ответа на вопрос — состояние `awaiting_custom_topic` после нажатия кнопки `✍️ Своя тема / Вакансия`, где бот сразу подсказывает отправить тему сообщением и показывает кнопку `⬅️ Назад в меню`.
- В состоянии `in_training` текстовые и голосовые сообщения пользователя трактуются как ответ на текущий шаг; бот транскрибирует голос (если `voice`), вызывает `trainingEngine.submitAnswer(...)`, присылает карточку разбора + следующий вопрос с кнопками `Подсказка`, `Следующий вопрос`, `Сменить навык`, `Завершить тренировку`.

---

## 7. Переменные окружения и деплой на Vercel

```env
# Database (Neon PostgreSQL)
DATABASE_URL="postgresql://user:password@ep-xxx.region.aws.neon.tech/skillforge?sslmode=require"

# Auth
JWT_SECRET="long-random-secret-at-least-32-chars"

# App URL (на Vercel можно также автоматически определять через VERCEL_URL)
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# AI Providers (достаточно настроить хотя бы один бесплатный ключ)
AI_PROVIDER="groq"                  # groq | gemini | openrouter | openai
GROQ_API_KEY=""                     # Бесплатный ключ console.groq.com (LLM + Whisper STT)
GROQ_MODEL="llama-3.3-70b-versatile"
GEMINI_API_KEY=""                   # Бесплатный ключ aistudio.google.com
GEMINI_MODEL="gemini-4-hydrogen"
OPENROUTER_API_KEY=""
OPENROUTER_MODEL="meta-llama/llama-3.3-70b-instruct:free"
OPENAI_API_KEY=""

# Telegram Bot
TELEGRAM_BOT_TOKEN=""
TELEGRAM_BOT_USERNAME=""            # без @, для формирования https://t.me/<username>?start=rb_<code>
TELEGRAM_WEBHOOK_SECRET=""          # случайная строка для проверки webhook от Telegram
```

### Схема деплоя на Vercel
1. Подключить GitHub-репозиторий в Vercel, добавить переменные окружения из списка выше.
2. Применить Drizzle-схему к Neon PostgreSQL (`npx drizzle-kit push`).
3. После деплоя выполнить однократно регистрацию webhook: `npm run bot:webhook` (или `POST https://api.telegram.org/bot<TOKEN>/setWebhook` с `url=https://<app>.vercel.app/api/telegram/webhook` и `secret_token=<TELEGRAM_WEBHOOK_SECRET>`).
4. Локально веб-приложение запускается через `npm run dev`, а бот — в параллельном терминале через `npm run bot:dev` (polling) без необходимости настраивать ngrok.
