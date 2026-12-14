// =====================================================================
// AI Service — จุดเดียวที่ทุกหน้าจอเรียกใช้ "AI"
// MVP รอบแรก: ผลวิเคราะห์งานเดิมมาจาก seed data (modelVersion "seed-v1")
// งานที่ผู้ใช้เพิ่มใหม่: ใช้ตัววิเคราะห์เบื้องต้นแบบกฎ (modelVersion "seed-v1-rule")
// รอบถัดไป: เปลี่ยน analyzeWorkItem ให้เรียก API ฝั่ง server (Gemini / Anthropic) โดยคืนค่ารูปแบบเดิม
// =====================================================================
import type { CompetencyMapping, RelatedPosition, WorkAnalysis, WorkItem } from "@/types";
import { activeJd, type Dataset } from "./analysis";

export const RULE_MODEL_VERSION = "seed-v1-rule";

/** คำสำคัญเชิงความหมายต่อ Competency (ใช้เฉพาะตัววิเคราะห์เบื้องต้น) */
const HINTS: Record<string, string[]> = {
  "C-REQ": ["requirement", "ความต้องการ", "brd", "spec", "ข้อกำหนด", "user story", "workshop"],
  "C-PROC": ["กระบวนการ", "process", "ขั้นตอน", "flow", "to-be", "as-is", "ปรับปรุงการทำงาน"],
  "C-STAKE": ["ประชุม", "ประสาน", "ผู้ใช้", "stakeholder", "นำเสนอ", "สื่อสาร", "เจรจา"],
  "C-UX": ["wireframe", "prototype", "figma", "หน้าจอ", "ux", "ui", "ออกแบบหน้า", "usability"],
  "C-VIS": ["design system", "style guide", "visual", "ไอคอน", "กราฟิก"],
  "C-TEST": ["test", "ทดสอบ", "uat", "qa", "bug", "ข้อบกพร่อง"],
  "C-DATA": ["dashboard", "รายงาน", "report", "ข้อมูล", "สถิติ", "kpi", "วิเคราะห์ข้อมูล"],
  "C-PM": ["project plan", "แผนงาน", "timeline", "milestone", "ความเสี่ยง", "risk", "ติดตามงาน", "บริหารโครงการ"],
  "C-LEAD": ["สอนงาน", "mentor", "พี่เลี้ยง", "นำทีม", "อบรม", "coach", "onboarding"],
  "C-DEV": ["พัฒนา api", "โค้ด", "code", "deploy", "พัฒนาโมดูล", "พัฒนาระบบ", "database"],
};

export async function analyzeWorkItem(ds: Dataset, work: WorkItem): Promise<WorkAnalysis> {
  const employee = ds.employees.find((e) => e.id === work.employeeId);
  const jd = activeJd(ds, employee?.positionId);
  const text = `${work.title} ${work.description} ${work.outcome}`.toLowerCase();

  const comps: CompetencyMapping[] = Object.entries(HINTS)
    .map(([cid, words]) => ({ cid, hits: words.filter((w) => text.includes(w)).length }))
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 3)
    .map((x) => ({ competencyId: x.cid, level: 2, confidence: Math.min(45 + x.hits * 10, 65) }));

  const jdComps = new Set(jd?.competencies.map((c) => c.competencyId) ?? []);
  const matchedResp = (jd?.responsibilities ?? []).filter((r) => r.competencyIds.some((c) => comps.some((m) => m.competencyId === c)));
  const inJdComps = comps.filter((c) => jdComps.has(c.competencyId));
  const align = comps.length ? Math.round((inJdComps.length / comps.length) * 85) : 0;
  const isOut = comps.length > 0 && align < 50;

  const related: RelatedPosition[] = ds.jobDescriptions
    .filter((j) => j.active && j.positionId !== employee?.positionId)
    .map((j) => {
      const hit = comps.filter((c) => j.competencies.some((jc) => jc.competencyId === c.competencyId));
      return { j, score: comps.length ? Math.round((hit.length / comps.length) * 80) : 0 };
    })
    .filter((x) => x.score >= 50)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map((x) => ({
      positionId: x.j.positionId,
      alignment: x.score,
      reason: `เนื้องานเกี่ยวข้องกับ Competency ที่ JD ${ds.positions.find((p) => p.id === x.j.positionId)?.title ?? ""} คาดหวัง`,
    }));

  const compNames = comps.map((c) => ds.competencies.find((x) => x.id === c.competencyId)?.name ?? c.competencyId);
  const insufficient = comps.length === 0;

  return {
    id: `AN-${work.id}`,
    workItemId: work.id,
    employeeId: work.employeeId,
    teamId: work.teamId,
    modelVersion: RULE_MODEL_VERSION,
    createdAt: new Date().toISOString(),
    currentJdId: jd?.id ?? "",
    currentJdAlignment: align,
    matchedResponsibilityIds: matchedResp.map((r) => r.id),
    isOutOfJd: isOut,
    relatedPositions: related,
    competencies: comps,
    found: insufficient
      ? "รายละเอียดงานยังไม่เพียงพอสำหรับการวิเคราะห์"
      : `งานนี้เกี่ยวข้องกับ ${compNames.join(", ")}`,
    reasoning: insufficient
      ? "ข้อมูลไม่พอ: กรุณาเพิ่มรายละเอียดงานหรือผลลัพธ์ แล้วให้หัวหน้าหรือผู้ใช้ตรวจสอบการจับคู่ (AI-007)"
      : `ผลวิเคราะห์เบื้องต้นจากความหมายของชื่อและรายละเอียดงาน ${matchedResp.length ? `สอดคล้องกับหน้าที่ ${matchedResp.map((r) => r.id).join(", ")} ใน JD ปัจจุบัน` : "ไม่พบหน้าที่ที่ตรงกันชัดเจนใน JD ปัจจุบัน"} — ระดับความมั่นใจยังต่ำ ควรให้คนตรวจสอบ`,
    confidence: insufficient ? 0 : Math.round(comps.reduce((s, c) => s + c.confidence, 0) / comps.length),
    insufficientData: insufficient,
    reviewStatus: "pending",
    reviewNote: "",
    reviewedBy: null,
    reviewedAt: null,
  };
}
