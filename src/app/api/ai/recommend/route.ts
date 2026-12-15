import { NextResponse } from "next/server";
import { verifyIdToken } from "@/lib/server/auth";
import { GEMINI_MODEL, GeminiError, SYSTEM_GUARDRAILS, generateJson, humanize, violatesPolicy } from "@/lib/server/gemini";
import type { RecommendItem, RecommendRequest, RecommendResult } from "@/lib/aiContract";

export const runtime = "nodejs";
export const maxDuration = 60;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING", description: "ชื่องานจริงที่ควรรับผิดชอบ" },
          description: { type: "STRING" },
          competencyIds: { type: "ARRAY", items: { type: "STRING" } },
          projectId: { type: "STRING", nullable: true },
          difficulty: { type: "STRING", enum: ["ง่าย", "ปานกลาง", "ท้าทาย"] },
          expectedOutcome: { type: "STRING" },
          evidenceToCreate: { type: "ARRAY", items: { type: "STRING" } },
          found: { type: "STRING" },
          reasoning: { type: "STRING" },
          confidence: { type: "INTEGER" },
        },
        required: ["title", "description", "competencyIds", "difficulty", "expectedOutcome", "evidenceToCreate", "found", "reasoning", "confidence"],
      },
    },
  },
  required: ["items"],
};

export async function POST(req: Request) {
  const user = await verifyIdToken(req);
  if (!user) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });

  let b: RecommendRequest;
  try {
    b = await req.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }
  if (!b?.targetJd?.id || !Array.isArray(b.gaps)) return NextResponse.json({ error: "ข้อมูลไม่ครบ" }, { status: 400 });
  if (b.gaps.length === 0) return NextResponse.json({ items: [], modelVersion: GEMINI_MODEL } satisfies RecommendResult);

  const prompt = `ช่วยค้นหา "งานจริง" ที่ช่วยให้ ${b.employeeName} (ตำแหน่งปัจจุบัน ${b.currentPositionTitle}) สร้างหลักฐานความสามารถเพื่อปิดช่องว่างสู่ตำแหน่ง ${b.targetPositionTitle}

## Capability Gap (ระดับปัจจุบันนับจาก Evidence ที่รับรองแล้ว)
${b.gaps.map((g) => `- ${g.competencyId} ${g.name}: ระดับ ${g.current} → ต้องการ ${g.required} (${g.status}) · ตัวอย่างหลักฐาน: ${g.evidenceExamples.join(", ")}`).join("\n")}

## จุดแข็งที่มีอยู่
${b.strengths.join(", ") || "-"}

## หน้าที่ใน JD ${b.targetPositionTitle}
${b.targetJd.responsibilities.map((r) => `- ${r.id}: ${r.text} [${r.competencyIds.join(", ")}]`).join("\n")}

## Project ที่กำลังดำเนินการหรือกำลังจะเกิดขึ้นในทีม
${b.projects.map((p) => `- ${p.id} ${p.name} (${p.status}, เริ่ม ${p.startDate}): ${p.description} · ต้องการ ${p.requiredCompetencies.map((r) => `${r.competencyId} L${r.level}`).join(", ")}${p.issues.length ? ` · ประเด็น: ${p.issues.join("; ")}` : ""}`).join("\n")}

## คำแนะนำที่มีอยู่แล้ว (ห้ามซ้ำ)
${b.existingTitles.map((t) => `- ${t}`).join("\n") || "-"}

## สิ่งที่ต้องทำ
เสนองานจริง 2-3 รายการที่ไม่ซ้ำกับที่มีอยู่ แต่ละรายการต้อง:
- ผูกกับ Competency ใน Gap (competencyIds ใช้รหัสจากรายการ Gap เท่านั้น)
- ถ้าเหมาะกับ Project ใดให้ระบุ projectId จากรายการข้างต้น ไม่เช่นนั้นให้เป็น null
- ระบุ Evidence ที่ควรสร้าง ผลลัพธ์ที่คาด ความยาก และเหตุผลที่อ้างอิง Gap/Project จริง
- เป็นคำแนะนำ "งานที่ควรรับ" ไม่ใช่หลักสูตรอบรม และห้ามพูดถึงการเลื่อนตำแหน่ง`;

  try {
    const raw = await generateJson<{ items: RecommendItem[] }>({ system: SYSTEM_GUARDRAILS, prompt, schema: SCHEMA, temperature: 0.5 });
    const gapIds = new Set(b.gaps.map((g) => g.competencyId));
    const projIds = new Set(b.projects.map((p) => p.id));
    const existing = new Set(b.existingTitles.map((t) => t.trim()));
    const dict: Record<string, string> = Object.fromEntries([
      ...b.gaps.map((g) => [g.competencyId, g.name]),
      ...b.projects.map((p) => [p.id, p.name]),
      [b.targetPositionId, b.targetPositionTitle],
      [b.targetJd.id, `JD ${b.targetPositionTitle}`],
    ]);
    const h = (t: unknown) => humanize(String(t ?? ""), dict);
    const items = (raw.items ?? [])
      .map((it) => ({
        ...it,
        title: h(it.title),
        description: h(it.description),
        expectedOutcome: h(it.expectedOutcome),
        found: h(it.found),
        reasoning: h(it.reasoning),
        competencyIds: (it.competencyIds ?? []).filter((c) => gapIds.has(c)),
        projectId: it.projectId && projIds.has(it.projectId) ? it.projectId : null,
        difficulty: (["ง่าย", "ปานกลาง", "ท้าทาย"] as const).includes(it.difficulty) ? it.difficulty : "ปานกลาง",
        evidenceToCreate: (it.evidenceToCreate ?? []).slice(0, 4),
        confidence: Math.max(0, Math.min(100, Math.round(Number(it.confidence) || 0))),
      }))
      .filter((it) => it.title && it.competencyIds.length > 0 && !existing.has(it.title.trim()))
      .filter((it) => !violatesPolicy(`${it.title} ${it.description} ${it.found} ${it.reasoning} ${it.expectedOutcome}`))
      .slice(0, 3);
    return NextResponse.json({ items, modelVersion: GEMINI_MODEL } satisfies RecommendResult);
  } catch (e) {
    const err = e as GeminiError;
    return NextResponse.json({ error: err.message }, { status: err.status ?? 502 });
  }
}
