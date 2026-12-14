import { NextResponse } from "next/server";
import { verifyIdToken } from "@/lib/server/auth";
import { GEMINI_MODEL, GeminiError, SYSTEM_GUARDRAILS, generateJson, humanize, violatesPolicy } from "@/lib/server/gemini";
import { MAX_WORKS_PER_CALL, type AnalyzeWorkRequest, type AnalyzeWorkResponse, type AnalyzeWorkResult } from "@/lib/aiContract";

export const runtime = "nodejs";
export const maxDuration = 60;

const SCHEMA = {
  type: "OBJECT",
  properties: {
    results: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          workId: { type: "STRING" },
          currentJdAlignment: { type: "INTEGER", description: "ความสอดคล้องกับ JD ปัจจุบัน 0-100" },
          matchedResponsibilityIds: { type: "ARRAY", items: { type: "STRING" } },
          isOutOfJd: { type: "BOOLEAN" },
          relatedPositions: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { positionId: { type: "STRING" }, alignment: { type: "INTEGER" }, reason: { type: "STRING" } },
              required: ["positionId", "alignment", "reason"],
            },
          },
          competencies: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: { competencyId: { type: "STRING" }, level: { type: "INTEGER" }, confidence: { type: "INTEGER" } },
              required: ["competencyId", "level", "confidence"],
            },
          },
          found: { type: "STRING", description: "AI พบอะไร (1-2 ประโยค)" },
          reasoning: { type: "STRING", description: "เหตุผลที่จับคู่แบบนี้ อ้างอิงรหัสหน้าที่ใน JD" },
          confidence: { type: "INTEGER", description: "ความมั่นใจโดยรวม 0-100" },
          insufficientData: { type: "BOOLEAN" },
        },
        required: ["workId", "currentJdAlignment", "matchedResponsibilityIds", "isOutOfJd", "relatedPositions", "competencies", "found", "reasoning", "confidence", "insufficientData"],
      },
    },
  },
  required: ["results"],
};

const clamp = (n: unknown, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.round(Number(n) || 0)));

function jdText(title: string, positionId: string, jd: AnalyzeWorkRequest["currentJd"]) {
  return [
    `- ${positionId} ${title} (JD ${jd.id} v${jd.version}): ${jd.summary}`,
    ...jd.responsibilities.map((r) => `    • ${r.id}: ${r.text} [${r.competencyIds.join(", ")}]`),
    `    Competency ที่คาดหวัง: ${jd.competencies.map((c) => `${c.competencyId} ระดับ ${c.expectedLevel}`).join(", ")}`,
  ].join("\n");
}

export async function POST(req: Request) {
  const user = await verifyIdToken(req);
  if (!user) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });

  let body: AnalyzeWorkRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "ข้อมูลไม่ถูกต้อง" }, { status: 400 });
  }
  const { works, currentJd, otherJds, competencies, currentPositionTitle } = body;
  if (!currentJd?.id || !Array.isArray(works) || works.length === 0) return NextResponse.json({ error: "ข้อมูลไม่ครบ" }, { status: 400 });
  if (works.length > MAX_WORKS_PER_CALL) return NextResponse.json({ error: `ส่งได้ครั้งละไม่เกิน ${MAX_WORKS_PER_CALL} งาน` }, { status: 400 });

  const prompt = `วิเคราะห์งาน ${works.length} รายการของบุคลากรตำแหน่ง ${currentPositionTitle} แยกทีละงาน

## JD ปัจจุบัน
${jdText(currentPositionTitle, currentJd.positionId, currentJd)}

## JD ตำแหน่งอื่นในองค์กร
${otherJds.map((o) => jdText(o.positionTitle, o.positionId, o.jd)).join("\n")}

## Competency (ระดับ 1-5)
${competencies.map((c) => `- ${c.id} ${c.name}: ${c.levels.map((l, i) => `L${i + 1} ${l}`).join(" | ")}`).join("\n")}

## งานที่ต้องวิเคราะห์
${works
  .map(
    (w) => `### workId: ${w.workId}
ชื่องาน: ${w.title}
รายละเอียด: ${w.description || "-"}
ผลลัพธ์: ${w.outcome || "-"}
ประเภท: ${w.workType} · สถานะ: ${w.status} · ชั่วโมงจริง: ${w.actualHours} · Project: ${w.projectName ?? "-"}`,
  )
  .join("\n\n")}

## สิ่งที่ต้องทำ (ตอบ 1 ผลลัพธ์ต่อ 1 workId ครบทุกงาน)
1. matchedResponsibilityIds: หน้าที่ใน JD ปัจจุบันที่งานตรงกัน และ currentJdAlignment 0-100
2. isOutOfJd = true เมื่องานไม่ได้ระบุไว้ชัดเจนใน JD ปัจจุบัน หรือขอบเขต/ระดับความรับผิดชอบเกินกว่าที่ JD ปัจจุบันระบุอย่างมีนัยสำคัญ (เช่น JD ระบุ "สนับสนุน" แต่งานจริงเป็น "วางแผนและนำ" หรือ JD ระบุ "ระดับฝ่าย" แต่งานจริงเป็น "ข้ามหลายฝ่าย")
3. relatedPositions: ตำแหน่งอื่นที่งานสอดคล้อง (alignment >= 50 ไม่เกิน 3 ตำแหน่ง) พร้อมเหตุผลอ้างอิงรหัสหน้าที่
4. competencies: Competency ที่งานแสดงให้เห็น (ไม่เกิน 3) ระดับ 1-5 ตามนิยามระดับ และความมั่นใจ 0-100
5. งานที่ยังไม่เริ่ม (not_started) ให้ insufficientData = true เพราะยังไม่มีหลักฐาน
6. found และ reasoning ต้องอธิบายได้ว่าพบอะไรและทำไม`;

  try {
    const raw = await generateJson<{ results: AnalyzeWorkResult[] }>({ system: SYSTEM_GUARDRAILS, prompt, schema: SCHEMA, temperature: 0 });
    // ตรวจสอบผลลัพธ์ฝั่ง server: ใช้เฉพาะรหัสที่มีอยู่จริง (AI-007: ไม่สรุปเกินข้อมูล)
    const workIds = new Set(works.map((w) => w.workId));
    const respIds = new Set(currentJd.responsibilities.map((r) => r.id));
    const compIds = new Set(competencies.map((c) => c.id));
    const posIds = new Set(otherJds.map((o) => o.positionId));
    const dict: Record<string, string> = Object.fromEntries([
      ...competencies.map((c) => [c.id, c.name]),
      ...otherJds.map((o) => [o.positionId, o.positionTitle]),
      [currentJd.positionId, currentPositionTitle],
      [currentJd.id, `JD ${currentPositionTitle}`],
      ...otherJds.map((o) => [o.jd.id, `JD ${o.positionTitle}`]),
    ]);
    const h = (t: unknown) => humanize(String(t ?? ""), dict);
    const results: AnalyzeWorkResult[] = [];
    for (const r of raw.results ?? []) {
      if (!workIds.has(r.workId) || results.some((x) => x.workId === r.workId)) continue;
      const res: AnalyzeWorkResult = {
        workId: r.workId,
        currentJdAlignment: clamp(r.currentJdAlignment, 0, 100),
        matchedResponsibilityIds: (r.matchedResponsibilityIds ?? []).filter((id) => respIds.has(id)),
        isOutOfJd: !!r.isOutOfJd,
        relatedPositions: (r.relatedPositions ?? [])
          .filter((p) => posIds.has(p.positionId))
          .slice(0, 3)
          .map((p) => ({ positionId: p.positionId, alignment: clamp(p.alignment, 0, 100), reason: h(p.reason) })),
        competencies: (r.competencies ?? [])
          .filter((c) => compIds.has(c.competencyId))
          .slice(0, 3)
          .map((c) => ({ competencyId: c.competencyId, level: clamp(c.level, 1, 5), confidence: clamp(c.confidence, 0, 100) })),
        found: h(r.found),
        reasoning: h(r.reasoning),
        confidence: clamp(r.confidence, 0, 100),
        insufficientData: !!r.insufficientData,
      };
      if (res.competencies.length === 0) res.insufficientData = true;
      // ผลที่มีข้อความเชิงตัดสินการเลื่อนตำแหน่งจะไม่ถูกนำมาใช้ (ฝั่ง client จะใช้ตัววิเคราะห์เบื้องต้นแทน)
      if (violatesPolicy(`${res.found} ${res.reasoning} ${res.relatedPositions.map((p) => p.reason).join(" ")}`)) continue;
      results.push(res);
    }
    return NextResponse.json({ results, modelVersion: GEMINI_MODEL } satisfies AnalyzeWorkResponse);
  } catch (e) {
    const err = e as GeminiError;
    return NextResponse.json({ error: err.message }, { status: err.status ?? 502 });
  }
}
