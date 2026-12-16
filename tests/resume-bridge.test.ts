import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildTrainingConfigFromBridge,
  generateShortCode,
  inferBridgeTrack,
  ResumeBridgeExpiredError,
  ResumeBridgeInputSchema,
  ResumeBridgeNotFoundError,
} from "@/lib/domain/resume-bridge";

const mockCreateBridge = vi.fn();
const mockGetBridgeByCode = vi.fn();

vi.mock("@/lib/domain/resume-bridge", async () => {
  const actual = await vi.importActual<
    typeof import("@/lib/domain/resume-bridge")
  >("@/lib/domain/resume-bridge");
  return {
    ...actual,
    createResumeBridgeSession: (...args: unknown[]) =>
      mockCreateBridge(...args),
    getResumeBridgeByCode: (...args: unknown[]) => mockGetBridgeByCode(...args),
  };
});

describe("Resume Bridge domain helpers", () => {
  it("generates unambiguous 8-character short codes", () => {
    const code = generateShortCode(8);
    expect(code).toMatch(/^[a-z2-9]{8}$/);
    expect(generateShortCode(10)).toHaveLength(10);
  });

  it("infers sales vs interview track automatically and respects overrides", () => {
    expect(
      inferBridgeTrack("B2B Sales Manager", ["Холодные звонки", "PAS"], "auto")
    ).toBe("sales");
    expect(
      inferBridgeTrack(
        "Middle Backend Developer",
        ["PostgreSQL", "Docker"],
        "auto"
      )
    ).toBe("interview");
    expect(
      inferBridgeTrack("Middle Backend Developer", ["Docker"], "sales")
    ).toBe("sales");
  });

  it("validates payload with ResumeBridgeInputSchema", () => {
    const ok = ResumeBridgeInputSchema.safeParse({
      position: "Middle Node.js Developer",
      matchPercent: 64,
      missingSkills: ["PostgreSQL", "Docker"],
      vacancyDescription: "Требуется опыт работы с Node.js и PostgreSQL от 2 лет.",
      candidateName: "Алексей",
    });
    expect(ok.success).toBe(true);

    const bad = ResumeBridgeInputSchema.safeParse({
      position: "Dev",
      matchPercent: 140,
      missingSkills: [],
      vacancyDescription: "short",
    });
    expect(bad.success).toBe(false);
  });

  it("builds training config from bridge payload for both tracks", () => {
    const interviewCfg = buildTrainingConfigFromBridge({
      id: "bridge-1",
      shortCode: "k9m2p7x4",
      position: "Senior Backend Engineer",
      matchPercent: 62,
      missingSkills: ["System Design", "Kafka"],
      vacancyDescription: "Высоконагруженные микросервисы...",
      candidateName: "Алексей",
      externalUserId: null,
      preferredMode: "auto",
      suggestedTrack: "interview",
      expiresAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });

    expect(interviewCfg.track).toBe("interview");
    expect(interviewCfg.vacancyAnalysis?.grade).toBe("senior");
    expect(interviewCfg.vacancyAnalysis?.mustHaveSkills).toEqual([
      "System Design",
      "Kafka",
    ]);

    const salesCfg = buildTrainingConfigFromBridge({
      id: "bridge-2",
      shortCode: "s8a3k2m9",
      position: "Enterprise B2B Sales",
      matchPercent: 58,
      missingSkills: ["Отработка возражений", "PAS"],
      vacancyDescription: "Продажи B2B SaaS корпоративным клиентам...",
      candidateName: null,
      externalUserId: null,
      preferredMode: "sales",
      suggestedTrack: "sales",
      expiresAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    });

    expect(salesCfg.track).toBe("sales");
    expect(salesCfg.methodology).toBe("PAS");
    expect(salesCfg.customTopic).toContain("58%");
  });
});

describe("Resume Bridge HTTP API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("handles OPTIONS preflight with CORS headers", async () => {
    const { OPTIONS } = await import(
      "@/app/api/integrations/resume-bridge/route"
    );
    const res = await OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("returns 400 on invalid JSON or validation errors and 201 on valid POST", async () => {
    const { POST } = await import(
      "@/app/api/integrations/resume-bridge/route"
    );

    const badJsonReq = new Request(
      "https://skillforge.test/api/integrations/resume-bridge",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{broken",
      }
    );
    const badJsonRes = await POST(badJsonReq);
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.headers.get("Access-Control-Allow-Origin")).toBe("*");

    const invalidPayloadReq = new Request(
      "https://skillforge.test/api/integrations/resume-bridge",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          position: "Dev",
          matchPercent: 50,
          missingSkills: [],
          vacancyDescription: "short",
        }),
      }
    );
    const invalidRes = await POST(invalidPayloadReq);
    expect(invalidRes.status).toBe(400);

    mockCreateBridge.mockResolvedValue({
      sessionId: "uuid-1",
      shortCode: "k9m2p7x4",
      webUrl: "https://skillforge.test/r/k9m2p7x4",
      telegramUrl: "https://t.me/SkillForgeAIBot?start=rb_k9m2p7x4",
      expiresAt: "2027-01-13T19:00:00.000Z",
      suggestedTrack: "interview",
      botConfigured: true,
    });

    const validReq = new Request(
      "https://skillforge.test/api/integrations/resume-bridge",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          position: "Middle Backend Developer (Node.js)",
          matchPercent: 64,
          missingSkills: ["PostgreSQL оптимизация", "System Design"],
          vacancyDescription:
            "Требуется Node.js разработчик с опытом PostgreSQL и Redis от 2 лет.",
          candidateName: "Алексей",
        }),
      }
    );
    const validRes = await POST(validReq);
    expect(validRes.status).toBe(201);
    expect(validRes.headers.get("Access-Control-Allow-Origin")).toBe("*");
    const body = (await validRes.json()) as {
      shortCode: string;
      webUrl: string;
      telegramUrl: string;
    };
    expect(body.shortCode).toBe("k9m2p7x4");
    expect(body.webUrl).toContain("/r/k9m2p7x4");
    expect(body.telegramUrl).toContain("start=rb_k9m2p7x4");
  });

  it("handles GET /api/integrations/resume-bridge/[code] for 200, 404, and 410", async () => {
    const { GET } = await import(
      "@/app/api/integrations/resume-bridge/[code]/route"
    );

    mockGetBridgeByCode.mockResolvedValueOnce({
      id: "uuid-1",
      shortCode: "k9m2p7x4",
      position: "Middle Backend Developer",
      matchPercent: 64,
      missingSkills: ["PostgreSQL"],
      vacancyDescription: "Вакансия...",
      candidateName: "Алексей",
      externalUserId: null,
      preferredMode: "auto",
      suggestedTrack: "interview",
      expiresAt: "2027-01-13T19:00:00.000Z",
      createdAt: "2026-12-16T10:00:00.000Z",
    });

    const okRes = await GET(
      new Request("https://skillforge.test/api/integrations/resume-bridge/k9m2p7x4"),
      { params: Promise.resolve({ code: "k9m2p7x4" }) }
    );
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get("Access-Control-Allow-Origin")).toBe("*");

    mockGetBridgeByCode.mockRejectedValueOnce(new ResumeBridgeNotFoundError());
    const notFoundRes = await GET(
      new Request("https://skillforge.test/api/integrations/resume-bridge/missing"),
      { params: Promise.resolve({ code: "missing" }) }
    );
    expect(notFoundRes.status).toBe(404);

    mockGetBridgeByCode.mockRejectedValueOnce(new ResumeBridgeExpiredError());
    const expiredRes = await GET(
      new Request("https://skillforge.test/api/integrations/resume-bridge/old"),
      { params: Promise.resolve({ code: "old" }) }
    );
    expect(expiredRes.status).toBe(410);
  });
});
