import { NextResponse } from "next/server";
import { INTERVIEW_DOMAINS, INTERVIEW_FORMATS } from "@/lib/domain/interviews";
import { INTERVIEW_KNOWLEDGE_GUIDES } from "@/lib/domain/knowledge-guides";
import {
  CLIENT_PERSONAS,
  SALES_FORMATS,
  SALES_METHODOLOGIES,
} from "@/lib/domain/methodologies";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q")?.trim().toLowerCase() || "";

  const methodologies = query
    ? SALES_METHODOLOGIES.filter(
        (m) =>
          m.code.toLowerCase().includes(query) ||
          m.name.toLowerCase().includes(query) ||
          m.tagline.toLowerCase().includes(query) ||
          m.description.toLowerCase().includes(query)
      )
    : SALES_METHODOLOGIES;

  const interviewGuides = query
    ? INTERVIEW_KNOWLEDGE_GUIDES.filter(
        (g) =>
          g.title.toLowerCase().includes(query) ||
          g.tagline.toLowerCase().includes(query)
      )
    : INTERVIEW_KNOWLEDGE_GUIDES;

  return NextResponse.json({
    methodologies,
    interviewGuides,
    interviewDomains: INTERVIEW_DOMAINS,
    salesFormats: SALES_FORMATS,
    interviewFormats: INTERVIEW_FORMATS,
    clientPersonas: CLIENT_PERSONAS,
  });
}
