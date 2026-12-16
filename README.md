# SkillForge AI

Веб-платформа и встроенный Telegram-бот для практической тренировки навыков **продаж и маркетинга** (12 методик) и **подготовки к собеседованиям** (12 направлений, 5 форматов, анализ реальных вакансий) с AI-оценкой по 100-балльной шкале, голосовым вводом, адаптивной сложностью, очередью работы над ошибками, персональным AI-планом обучения и открытым API для внешнего конструктора резюме.

---

## Возможности платформы

- **Тренажёр продаж и маркетинга (`/sales`):**
  - Все 12 методик: `PAS`, `AIDA`, `BAB`, `4P`, `4U`, `FAB`, `ACCA`, `PASTOR`, `QUEST`, `SLAP`, `STAR`, `HSO`.
  - 4 формата: симуляция общения с клиентом, отработка возражений, составление продающих текстов, презентация товаров и услуг.
  - 4 характера клиента: скептичный, агрессивный, сомневающийся, заинтересованный.
  - Поэлементная проверка каждого шага методики (`met / partial / missed`) и улучшенный вариант ответа в вашем контексте.
- **Подготовка к собеседованиям (`/interviews`):**
  - 12 направлений + произвольная специализация.
  - 5 форматов: свободный ответ, тестирование с вариантами, симуляция реального собеседования с follow-up вопросами, практические кейсы, поиск и исправление ошибок (`bug_hunt`).
  - Режим **«По конкретной вакансии»**: вставьте текст вакансии — AI извлечёт грейд, must-have навыки и соберёт индивидуальное интервью.
- **Универсальная комната тренировки (`/training/[id]`):**
  - Текстовый и голосовой ввод (`Web Speech API` `ru-RU` + серверный fallback через Groq Whisper `whisper-large-v3-turbo`).
  - Оценка `0–100` (4 критерия по 0–25), сильные/слабые стороны, рекомендации и улучшенный эталон.
  - **Режим экзамена:** таймер на вопрос, блокировка подсказок (`403`), скрытие оценок до завершения сессии.
- **Прогресс и развитие:**
  - `/dashboard` — KPI, серия дней, динамика баллов, радар навыков, статус адаптивной сложности (`≥ 82` повышение, `≤ 55` понижение по окну до 5 попыток).
  - `/mistakes` — автоочередь ошибок (`< 70` или пропущенный этап методики) с прицельной перетренировкой и автозакрытием при `≥ 80`.
  - `/learning-plan` — персональный AI-план обучения на 1–2 недели.
  - `/history`, `/knowledge`, `/scenarios` — история с полной стенограммой, база знаний с формулами и конструктор собственных сценариев.
- **Telegram-бот и Resume Bridge Open API (`/integrations`, `/r/[code]`):**
  - Полное управление ботом через Inline-кнопки (без ввода текстовых команд, кроме ответа или своей темы).
  - Поддержка текстовых и голосовых (`voice` → Whisper STT) ответов, глубоких ссылок `?start=rb_<shortCode>` и привязки к веб-профилю.
  - Открытый CORS-эндпоинт `POST /api/integrations/resume-bridge` для интеграции с внешним конструктором резюме.

---

## Технологический стек

- **Frontend / Backend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, `recharts`, `lucide-react`, `next-themes`
- **База данных:** Neon PostgreSQL (`@neondatabase/serverless`) + Drizzle ORM
- **Авторизация:** `bcryptjs` + `jose` (JWT в `HttpOnly` cookie `sf_session`)
- **AI и Speech-to-Text:** Groq (`llama-3.3-70b-versatile` + `whisper-large-v3-turbo`), Google Gemini (`gemini-4-hydrogen` с fallback), OpenRouter, OpenAI + строгая валидация через Zod
- **Telegram-бот:** `grammY` (webhook для Vercel + long-polling для локальной отладки)
- **Тестирование:** Vitest

---

## Пошаговая настройка бесплатных внешних сервисов

Для работы приложения понадобятся: база данных **Neon PostgreSQL**, хотя бы один бесплатный ключ AI-провайдера (**Groq** рекомендуется, так как он также даёт бесплатный Whisper для голоса) и токен **Telegram-бота** (если нужен бот).

### 1. Создание базы данных в Neon PostgreSQL (бесплатно)

1. Откройте [https://console.neon.tech](https://console.neon.tech) и нажмите **Sign Up** (можно войти через GitHub или Google).
2. После входа нажмите кнопку **Create a project** (или **New Project**).
3. Заполните поля:
   - **Project name:** `skillforge-ai`
   - **Postgres version:** оставьте `16` или `17` (по умолчанию)
   - **Cloud provider / Region:** выберите ближайший регион (например, `AWS Europe (Frankfurt)`).
4. Нажмите **Create project**.
5. На экране **Connection Details** (или в левом меню **Dashboard → Connect**) найдите строку подключения **Connection string**.
6. Скопируйте URL вида:
   `postgresql://neondb_owner:PASSWORD@ep-xxxx.eu-central-1.aws.neon.tech/neondb?sslmode=require`
7. Сохраните его для переменной `DATABASE_URL`.

### 2. Получение бесплатного API-ключа Groq (LLM + распознавание голоса Whisper)

1. Откройте [https://console.groq.com](https://console.groq.com) и войдите через Google или GitHub.
2. В левом боковом меню перейдите в раздел **API Keys**.
3. Нажмите кнопку **Create API Key**.
4. В поле **Display Name** введите `skillforge-ai` и нажмите **Submit**.
5. Скопируйте сгенерированный ключ (начинается с `gsk_...`) — после закрытия окна он больше не отобразится.
6. Сохраните его для переменной `GROQ_API_KEY`.

### 3. Получение запасного бесплатного API-ключа Google Gemini (опционально)

1. Откройте [https://aistudio.google.com](https://aistudio.google.com) и войдите под Google-аккаунтом.
2. В левом меню нажмите **Get API key**.
3. Нажмите **Create API key** → выберите существующий или новый проект Google Cloud → нажмите **Create API key in existing project**.
4. Скопируйте ключ (начинается с `AIza...`) и сохраните его для переменной `GEMINI_API_KEY`.

### 4. Создание Telegram-бота через `@BotFather` (для шага с ботом)

1. Откройте Telegram и найдите официального бота `@BotFather` (с синей галочкой верификации).
2. Нажмите **Start** (или отправьте `/start`).
3. Отправьте команду `/newbot`.
4. Введите отображаемое имя бота (например, `SkillForge AI Trainer`).
5. Введите username бота, обязательно оканчивающийся на `bot` (например, `my_skillforge_ai_bot`).
6. `@BotFather` пришлёт сообщение с токеном вида `1234567890:AAH...`.
   - Сохраните токен в `TELEGRAM_BOT_TOKEN`.
   - Сохраните username **без символа `@`** (например, `my_skillforge_ai_bot`) в `TELEGRAM_BOT_USERNAME`.
7. Придумайте любую случайную строку из 24–32 латинских букв и цифр (например, `sf_wh_9f8a2c7b1e4d6a3c9b0e5f12`) и сохраните в `TELEGRAM_WEBHOOK_SECRET`.

---

## Локальный запуск проекта

### Требования
- Node.js 20+ и npm 10+

### Шаги запуска

1. **Установите зависимости:**
   ```bash
   npm install
   ```

2. **Создайте файл `.env.local` в корне проекта** (на основе `.env.example`):
   ```env
   DATABASE_URL="postgresql://neondb_owner:...@ep-xxxx.aws.neon.tech/neondb?sslmode=require"
   JWT_SECRET="замените-на-длинную-случайную-строку-минимум-32-символа"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"

   AI_PROVIDER="groq"
   GROQ_API_KEY="gsk_..."
   GROQ_MODEL="llama-3.3-70b-versatile"
   GEMINI_API_KEY=""
   GEMINI_MODEL="gemini-4-hydrogen"

   TELEGRAM_BOT_TOKEN="1234567890:AAH..."
   TELEGRAM_BOT_USERNAME="my_skillforge_ai_bot"
   TELEGRAM_WEBHOOK_SECRET="случайная_строка_для_проверки_вебхука"
   ```

3. **Примените схему таблиц к Neon PostgreSQL:**
   ```bash
   npm run db:push
   ```

4. **Запустите веб-приложение:**
   ```bash
   npm run dev
   ```
   Откройте [http://localhost:3000](http://localhost:3000).

5. **Запустите Telegram-бота локально (в отдельном терминале, режим polling):**
   ```bash
   npm run bot:dev
   ```
   Локальный polling работает без публичного HTTPS и ngrok.

---

## Скрипты разработки и проверки

| Команда | Назначение |
| :--- | :--- |
| `npm run dev` | Запуск локального Next.js сервера разработки |
| `npm run build` | Production-сборка для Vercel |
| `npm run start` | Запуск собранного production-сервера |
| `npm test` | Запуск unit и integration тестов на Vitest |
| `npm run lint` | Проверка кода ESLint (`next/core-web-vitals` + `typescript`) |
| `npm run typecheck` | Проверка типов TypeScript (`tsc --noEmit`) |
| `npm run db:push` | Применение Drizzle-схемы к PostgreSQL |
| `npm run bot:dev` | Локальный запуск Telegram-бота (long-polling) |
| `npm run bot:webhook` | Регистрация Telegram Webhook на продакшн-URL |

---

## Пошаговый деплой на Vercel

1. Загрузите актуальную ветку репозитория на GitHub.
2. Откройте [https://vercel.com](https://vercel.com), войдите через GitHub и нажмите **Add New… → Project**.
3. Выберите ваш репозиторий `skillforge-ai19` и нажмите **Import**.
4. Перед нажатием **Deploy** раскройте секцию **Environment Variables** и поочерёдно добавьте переменные:
   - `DATABASE_URL` — строка подключения из Neon (`?sslmode=require`)
   - `JWT_SECRET` — случайная строка длиной от 32 символов
   - `AI_PROVIDER` — `groq` (или `gemini`)
   - `GROQ_API_KEY` — ваш ключ Groq
   - `GROQ_MODEL` — `llama-3.3-70b-versatile`
   - `GEMINI_API_KEY` — ваш ключ Gemini (если используете)
   - `GEMINI_MODEL` — `gemini-4-hydrogen`
   - `TELEGRAM_BOT_TOKEN` — токен от `@BotFather`
   - `TELEGRAM_BOT_USERNAME` — username бота без `@`
   - `TELEGRAM_WEBHOOK_SECRET` — секретная строка для заголовка `X-Telegram-Bot-Api-Secret-Token`
5. Нажмите **Deploy** и дождитесь завершения сборки.
6. Скопируйте выданный Vercel домен (например, `https://skillforge-ai19.vercel.app`), вернитесь в **Project Settings → Environment Variables**, добавьте переменную `NEXT_PUBLIC_APP_URL` со значением `https://skillforge-ai19.vercel.app` (без завершающего `/`) и нажмите **Redeploy** во вкладке **Deployments**.
7. Примените схему БД (если ещё не применяли локально к этой же базе):
   ```bash
   npm run db:push
   ```
8. Однократно зарегистрируйте Telegram Webhook для вашего Vercel-домена (подставьте свой URL):
   ```bash
   npm run bot:webhook -- https://skillforge-ai19.vercel.app
   ```
9. Проверьте состояние сервисов:
   - `GET https://skillforge-ai19.vercel.app/api/health`
   - `GET https://skillforge-ai19.vercel.app/api/telegram/webhook` — должен вернуть `{"ok":true,"configured":true,"webhookSecretConfigured":true}`.

---

## Открытое API конструктора резюме (`Resume Bridge`)

Внешний конструктор резюме может отправить выявленные пробелы кандидата с любого домена (включён `CORS: *` и `OPTIONS` preflight):

```bash
curl -X POST https://your-domain.vercel.app/api/integrations/resume-bridge \
  -H "Content-Type: application/json" \
  -d '{
    "position": "Middle Backend Developer (Node.js)",
    "matchPercent": 64,
    "missingSkills": ["PostgreSQL оптимизация", "System Design", "Docker"],
    "vacancyDescription": "Требуется Node.js разработчик с опытом PostgreSQL и Redis...",
    "candidateName": "Алексей",
    "externalUserId": "ext-123",
    "preferredMode": "auto"
  }'
```

Ответ `201 Created`:

```json
{
  "sessionId": "uuid",
  "shortCode": "k9m2p7x4",
  "webUrl": "https://your-domain.vercel.app/r/k9m2p7x4",
  "telegramUrl": "https://t.me/my_skillforge_ai_bot?start=rb_k9m2p7x4",
  "expiresAt": "2027-01-15T15:00:00.000Z",
  "suggestedTrack": "interview",
  "botConfigured": true
}
```
