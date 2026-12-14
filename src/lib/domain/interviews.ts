import type { DifficultyLevel, InterviewFormat } from "./training-types";

export interface InterviewDomainItem {
  id: string;
  title: string;
  specializations: string[];
}

export const INTERVIEW_DOMAINS: InterviewDomainItem[] = [
  {
    id: "frontend",
    title: "Frontend-разработка",
    specializations: [
      "React / TypeScript / Next.js",
      "Vue 3 / Nuxt",
      "JavaScript Core & Browser APIs",
      "Web Performance & Accessibility",
    ],
  },
  {
    id: "backend",
    title: "Backend-разработка",
    specializations: [
      "Node.js / TypeScript / PostgreSQL",
      "Python / FastAPI / Django",
      "Go / Микросервисы / gRPC",
      "Java / Spring Boot / Kafka",
    ],
  },
  {
    id: "fullstack",
    title: "Fullstack-разработка",
    specializations: [
      "Next.js / Node.js / PostgreSQL",
      "Python + React",
      "System Design & API Architecture",
    ],
  },
  {
    id: "qa",
    title: "QA и тестирование",
    specializations: [
      "Ручное тестирование (Web / API / Mobile)",
      "Автоматизация на Playwright / TypeScript",
      "Автоматизация на Python / Pytest",
    ],
  },
  {
    id: "devops",
    title: "DevOps и SRE",
    specializations: [
      "Docker / Kubernetes / CI-CD",
      "Linux / Сети / Мониторинг",
      "Terraform / Cloud Infrastructure",
    ],
  },
  {
    id: "data",
    title: "Data Science & Analytics",
    specializations: [
      "SQL / Продуктовая аналитика",
      "Python / ML & LLM-системы",
      "BI / Метрики и A/B-тесты",
    ],
  },
  {
    id: "product",
    title: "Product Management",
    specializations: [
      "B2C / Growth Product",
      "B2B SaaS Product",
      "Юнит-экономика и CustDev",
    ],
  },
  {
    id: "project",
    title: "Project Management",
    specializations: [
      "Agile / Scrum / Kanban",
      "Управление рисками и сроками IT-проектов",
    ],
  },
  {
    id: "design",
    title: "UI/UX Дизайн",
    specializations: [
      "Продуктовый дизайн и дизайн-системы",
      "UX-исследования и прототипирование",
    ],
  },
  {
    id: "analysis",
    title: "Системный и бизнес-анализ",
    specializations: [
      "REST API, SQL, интеграции и ТЗ",
      "BPMN / UML и требования бизнеса",
    ],
  },
  {
    id: "marketing",
    title: "Маркетинг и Growth",
    specializations: [
      "Performance и аналитика воронок",
      "B2B-маркетинг и контент-стратегия",
    ],
  },
  {
    id: "sales",
    title: "Продажи и развитие бизнеса",
    specializations: [
      "B2B Enterprise Sales",
      "Управление отделом продаж (РОП)",
      "Account Management / Customer Success",
    ],
  },
];

export const INTERVIEW_FORMATS: Array<{
  id: InterviewFormat;
  title: string;
  shortDesc: string;
  badge: string;
}> = [
  {
    id: "free_answer",
    title: "Свободный ответ",
    shortDesc:
      "Открытые технические и поведенческие вопросы с детальной 100-балльной оценкой и эталонным примером.",
    badge: "Развёрнуто",
  },
  {
    id: "quiz",
    title: "Тестирование с вариантами",
    shortDesc:
      "Вопросы с выбором варианта ответа и разбором, почему верный вариант правильный, а остальные ошибочны.",
    badge: "Квиз",
  },
  {
    id: "real_interview",
    title: "Симуляция реального собеседования",
    shortDesc:
      "Диалог с интервьюером: сохранение контекста, уточняющие вопросы по вашим ответам и итоговый вердикт.",
    badge: "Диалог + Follow-up",
  },
  {
    id: "case_study",
    title: "Решение практических кейсов",
    shortDesc:
      "Проектирование архитектуры, продуктовые и бизнес-кейсы с ограничениями, метриками и компромиссами.",
    badge: "Кейс",
  },
  {
    id: "bug_hunt",
    title: "Поиск и исправление ошибок",
    shortDesc:
      "Фрагмент кода, SQL-запроса или решения с заложенными дефектами — нужно найти баги и предложить фикс.",
    badge: "Дебаг",
  },
];

export const DIFFICULTY_OPTIONS: Array<{
  value: DifficultyLevel;
  label: string;
}> = [
  { value: "adaptive", label: "Адаптивная (под профиль)" },
  { value: "junior", label: "Junior" },
  { value: "middle", label: "Middle" },
  { value: "senior", label: "Senior" },
  { value: "lead", label: "Lead" },
];

export const SAMPLE_VACANCY_TEXT = `Вакансия: Middle Backend Developer (Node.js / TypeScript)
Компания: B2B SaaS платформа аналитики логистики

Требования:
- Уверенное владение TypeScript, Node.js (Next.js API или NestJS) от 2.5 лет
- Глубокое понимание PostgreSQL: индексы, транзакции, оптимизация медленных запросов
- Опыт проектирования REST API, валидации схем (Zod) и обработки ошибок
- Понимание Docker, CI/CD, базовых принципов System Design и кэширования (Redis)
- Умение писать понятные тесты (Vitest/Jest) и работать в команде с продуктовыми менеджерами

Задачи:
- Проектировать и развивать высоконагруженные API интеграций
- Оптимизировать SQL-отчёты и очереди фоновых задач
- Участвовать в code review и декомпозиции фич`;
