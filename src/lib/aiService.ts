// =====================================================================
// AI Service — จุดเดียวที่ทุกหน้าจอเรียกใช้ "AI"
// เรียก Gemini ผ่าน API route ฝั่ง server (/api/ai/*) — API key ไม่ถูกส่งมาที่ browser
// ถ้าเรียก Gemini ไม่ได้ จะใช้ตัววิเคราะห์สำรองแบบกฎ (modelVersion "rule-fallback") และแจ้งผู้ใช้
// =====================================================================
import type { CompetencyMapping, Employee, Recommendation, RelatedPosition, WorkAnalysis, WorkItem } from "@/types";
import { activeJd, readiness, capabilityProfile, type Dataset } from "./analysis";
import { firebaseAuth } from "./firebase";
import {
  MAX_WORKS_PER_CALL,
  type AnalyzeWorkRequest,
  type AnalyzeWorkResponse,
  type RecommendRequest,
  type RecommendResult,
} from "./aiContract";

export const FALLBACK_MODEL_VERSION = "rule-fallback";
/** ผลที่คนกำหนดเองแทน AI */
export const MANUAL_MODEL_VERSION = "manual";

/** ผลที่มาจากโมเดล AI จริง (ไม่ใช่ตัวสำรอง) */
export const isRealAi = (modelVersion: string | null | undefined) => !!modelVersion && modelVersion.startsWith("gemini");

export interface AiStatus {
  configured: boolean;
  model: string;
  provider?: string;
}

export async function fetchAiStatus(): Promise<AiStatus> {
  try {
    const r = await fetch("/api/ai/status", { cache: "no-store" });
    return (await r.json()) as AiStatus;
  } catch {
    return { configured: false, model: "-" };
  }
}

async function callApi<T>(path: string, body: unknown): Promise<T> {
  const token = await firebaseAuth().currentUser?.getIdToken();
  if (!token) throw new Error("กรุณาเข้าสู่ระบบ");
  const r = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error ?? `HTTP ${r.status}`);
  return j as T;
}

const blankReview = { reviewStatus: "pending" as const, reviewNote: "", reviewedBy: null, reviewedAt: null };

export interface AnalyzeOutcome {
  analyses: WorkAnalysis[];
  geminiCount: number;
  fallbackCount: number;
  errors: string[];
  modelVersion: string | null;
}

/**
 * วิเคราะห์งานหลายรายการ (จัดกลุ่มตามบุคลากร ครั้งละไม่เกิน MAX_WORKS_PER_CALL งาน)
 * งานที่ Gemini ไม่ส่งผลกลับ จะใช้ตัววิเคราะห์สำรองแทน เพื่อให้ทุกงานมีผลวิเคราะห์ที่ให้คนตรวจสอบได้
 */
export async function analyzeWorks(
  ds: Dataset,
  works: WorkItem[],
  opts: { useGemini: boolean; onProgress?: (done: number, total: number) => void },
): Promise<AnalyzeOutcome> {
  const out: AnalyzeOutcome = { analyses: [], geminiCount: 0, fallbackCount: 0, errors: [], modelVersion: null };
  const byEmp = new Map<string, WorkItem[]>();
  works.forEach((w) => byEmp.set(w.employeeId, [...(byEmp.get(w.employeeId) ?? []), w]));
  let done = 0;
  opts.onProgress?.(0, works.length);

  for (const [employeeId, list] of Array.from(byEmp)) {
    const emp = ds.employees.find((e) => e.id === employeeId);
    const jd = activeJd(ds, emp?.positionId);
    for (let i = 0; i < list.length; i += MAX_WORKS_PER_CALL) {
      const chunk = list.slice(i, i + MAX_WORKS_PER_CALL);
      const got = new Map<string, WorkAnalysis>();
      if (opts.useGemini && emp && jd) {
        try {
          const req: AnalyzeWorkRequest = {
            currentPositionTitle: ds.positions.find((p) => p.id === emp.positionId)?.title ?? emp.positionId,
            currentJd: jd,
            otherJds: ds.jobDescriptions
              .filter((j) => j.active && j.positionId !== emp.positionId)
              .map((j) => ({ positionId: j.positionId, positionTitle: ds.positions.find((p) => p.id === j.positionId)?.title ?? j.positionId, jd: j })),
            competencies: ds.competencies.map((c) => ({ id: c.id, name: c.name, levels: c.levels })),
            works: chunk.map((w) => ({
              workId: w.id,
              title: w.title,
              description: w.description,
              outcome: w.outcome,
              workType: w.workType,
              status: w.status,
              actualHours: w.actualHours,
              projectName: ds.projects.find((p) => p.id === w.projectId)?.name ?? null,
            })),
          };
          const res = await callApi<AnalyzeWorkResponse>("/api/ai/analyze-work", req);
          out.modelVersion = res.modelVersion;
          const now = new Date().toISOString();
          res.results.forEach((r) => {
            const w = chunk.find((x) => x.id === r.workId)!;
            const { workId: _ignored, ...rest } = r;
            got.set(r.workId, {
              id: `AN-${w.id}`,
              workItemId: w.id,
              employeeId: w.employeeId,
              teamId: w.teamId,
              modelVersion: res.modelVersion,
              createdAt: now,
              currentJdId: jd.id,
              aiIsOutOfJd: r.isOutOfJd,
              ...rest,
              ...blankReview,
            });
          });
        } catch (e) {
          out.errors.push((e as Error).message);
        }
      }
      chunk.forEach((w) => {
        const a = got.get(w.id);
        if (a) {
          out.analyses.push(a);
          out.geminiCount++;
        } else {
          out.analyses.push(ruleAnalyze(ds, w));
          out.fallbackCount++;
        }
      });
      done += chunk.length;
      opts.onProgress?.(done, works.length);
    }
  }
  return out;
}

/** ขอคำแนะนำงานพัฒนาจาก Gemini ตาม Capability Gap ของตำแหน่งเป้าหมาย */
export async function recommendWork(ds: Dataset, employee: Employee, targetPositionId: string): Promise<Recommendation[]> {
  const jd = activeJd(ds, targetPositionId);
  if (!jd) throw new Error("ไม่พบ JD ของตำแหน่งเป้าหมาย");
  const rd = readiness(ds, employee.id, targetPositionId);
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;
  const profile = capabilityProfile(ds, employee.id);
  const existing = ds.recommendations.filter((r) => r.employeeId === employee.id && r.targetPositionId === targetPositionId);
  const req: RecommendRequest = {
    employeeName: employee.name,
    currentPositionTitle: ds.positions.find((p) => p.id === employee.positionId)?.title ?? employee.positionId,
    targetPositionId,
    targetPositionTitle: ds.positions.find((p) => p.id === targetPositionId)?.title ?? targetPositionId,
    targetJd: jd,
    gaps: rd.gaps.map((g) => ({
      competencyId: g.competencyId,
      name: compName(g.competencyId),
      current: g.current,
      required: g.required,
      status: g.status,
      evidenceExamples: ds.competencies.find((c) => c.id === g.competencyId)?.evidenceExamples ?? [],
    })),
    strengths: profile.filter((p) => p.level >= 3).map((p) => `${compName(p.competencyId)} ระดับ ${p.level}`),
    projects: ds.projects
      .filter((p) => p.status !== "completed")
      .map((p) => ({ id: p.id, name: p.name, description: p.description, status: p.status, startDate: p.startDate, requiredCompetencies: p.requiredCompetencies, issues: p.issues ?? [] })),
    existingTitles: existing.map((r) => r.title),
  };
  const res = await callApi<RecommendResult>("/api/ai/recommend", req);
  const now = Date.now().toString(36).toUpperCase();
  return res.items.map((it, i) => ({
    id: `REC-${employee.id}-${now}${i}`,
    employeeId: employee.id,
    teamId: employee.teamId,
    targetPositionId,
    competencyIds: it.competencyIds,
    projectId: it.projectId,
    title: it.title,
    description: it.description,
    difficulty: it.difficulty,
    expectedOutcome: it.expectedOutcome,
    evidenceToCreate: it.evidenceToCreate,
    found: it.found,
    reasoning: it.reasoning,
    confidence: it.confidence,
    modelVersion: res.modelVersion,
    status: "suggested",
    decidedAt: null,
  }));
}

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

/** ตัววิเคราะห์สำรองแบบกฎ — ใช้เมื่อเรียก Gemini ไม่ได้ (ความมั่นใจต่ำ ต้องให้คนตรวจสอบ) */
export function ruleAnalyze(ds: Dataset, work: WorkItem): WorkAnalysis {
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
    modelVersion: FALLBACK_MODEL_VERSION,
    createdAt: new Date().toISOString(),
    currentJdId: jd?.id ?? "",
    currentJdAlignment: align,
    matchedResponsibilityIds: matchedResp.map((r) => r.id),
    isOutOfJd: isOut,
    aiIsOutOfJd: isOut,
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

/**
 * คำแนะนำงานพัฒนาแบบไม่ใช้ AI — ใช้เมื่อ AI ใช้งานไม่ได้
 * กฎ: ต่อ 1 Gap เลือก Project ที่ยังไม่เสร็จและต้องการ Competency นั้น (ระดับต้องการสูงสุดก่อน)
 * ถ้าไม่มี Project ที่เกี่ยวข้อง แนะนำให้สร้างหลักฐานตามตัวอย่างของ Competency
 */
export function ruleRecommend(ds: Dataset, employee: Employee, targetPositionId: string): Recommendation[] {
  const rd = readiness(ds, employee.id, targetPositionId);
  const existing = new Set(ds.recommendations.filter((r) => r.employeeId === employee.id && r.targetPositionId === targetPositionId).map((r) => r.title));
  const now = Date.now().toString(36).toUpperCase();
  const out: Recommendation[] = [];
  rd.gaps.slice(0, 4).forEach((g, i) => {
    const comp = ds.competencies.find((c) => c.id === g.competencyId);
    if (!comp) return;
    const proj = ds.projects
      .filter((p) => p.status !== "completed")
      .map((p) => ({ p, need: p.requiredCompetencies.find((r) => r.competencyId === g.competencyId)?.level ?? 0 }))
      .filter((x) => x.need > 0)
      .sort((a, b) => b.need - a.need || a.p.startDate.localeCompare(b.p.startDate))[0]?.p;
    const evidence = comp.evidenceExamples.slice(0, 2);
    const title = proj ? `รับผิดชอบงานด้าน ${comp.name} ในโครงการ ${proj.name}` : `สร้างหลักฐานด้าน ${comp.name} จากงานประจำ`;
    if (existing.has(title)) return;
    out.push({
      id: `REC-${employee.id}-R${now}${i}`,
      employeeId: employee.id,
      teamId: employee.teamId,
      targetPositionId,
      competencyIds: [g.competencyId],
      projectId: proj?.id ?? null,
      title,
      description: proj
        ? `โครงการนี้ต้องการ ${comp.name} — มอบหมายงานที่ได้สร้าง ${evidence.join(" หรือ ")} ภายใต้โครงการ`
        : `มอบหมายงานที่ได้สร้าง ${evidence.join(" หรือ ")} เพื่อยืนยันระดับ ${comp.name}`,
      difficulty: g.required - g.current >= 2 ? "ท้าทาย" : "ปานกลาง",
      expectedOutcome: `มีหลักฐานด้าน ${comp.name} ระดับ ${g.required} ที่หัวหน้ารับรองได้`,
      evidenceToCreate: evidence,
      found: `${comp.name} อยู่ระดับ ${g.current} จากหลักฐานที่รับรองแล้ว แต่ตำแหน่งเป้าหมายคาดหวังระดับ ${g.required}`,
      reasoning: proj
        ? `คำแนะนำตามกฎ (ไม่ใช้ AI): โครงการ ${proj.name} ต้องการ ${comp.name} จึงเป็นโอกาสสร้างหลักฐานจากงานจริง — ควรให้หัวหน้าพิจารณาความเหมาะสม`
        : `คำแนะนำตามกฎ (ไม่ใช้ AI): ยังไม่มีโครงการที่ต้องการ ${comp.name} จึงแนะนำตามตัวอย่างหลักฐานของ Competency — ควรให้หัวหน้าพิจารณาความเหมาะสม`,
      confidence: proj ? 60 : 45,
      modelVersion: FALLBACK_MODEL_VERSION,
      status: "suggested",
      decidedAt: null,
    });
  });
  return out;
}
