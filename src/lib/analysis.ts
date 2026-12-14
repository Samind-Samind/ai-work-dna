// =====================================================================
// Analysis engine — คำนวณตัวเลขสรุปแบบ deterministic จากข้อมูลใน Firestore
// (Work-first: ระดับความสามารถมาจากงานจริงที่มี Evidence ผ่านการรับรองเท่านั้น)
// =====================================================================
import { ANALYSIS_PERIOD } from "@/data/seedData";
import type {
  AuditLog,
  CareerPath,
  Competency,
  DevelopmentPlan,
  Employee,
  Evidence,
  JobDescription,
  Position,
  Project,
  Recommendation,
  WorkAnalysis,
  WorkItem,
} from "@/types";

export interface Dataset {
  competencies: Competency[];
  positions: Position[];
  jobDescriptions: JobDescription[];
  careerPaths: CareerPath[];
  employees: Employee[];
  projects: Project[];
  workItems: WorkItem[];
  aiAnalyses: WorkAnalysis[];
  evidence: Evidence[];
  recommendations: Recommendation[];
  developmentPlans: DevelopmentPlan[];
  auditLogs: AuditLog[];
}

export const pct = (n: number, d: number) => (d === 0 ? 0 : Math.round((n / d) * 100));

export function activeJd(ds: Dataset, positionId: string | null | undefined): JobDescription | undefined {
  if (!positionId) return undefined;
  return ds.jobDescriptions.find((j) => j.positionId === positionId && j.active);
}

export const byId = <T extends { id: string }>(list: T[], id: string | null | undefined) =>
  id ? list.find((x) => x.id === id) : undefined;

/** งานที่อยู่ในรอบ 12 เดือน และเกิดขึ้นจริงแล้ว (เสร็จ / กำลังทำ) */
export function inPeriod(w: WorkItem) {
  return w.status !== "not_started" && w.startDate >= ANALYSIS_PERIOD.start && w.startDate <= ANALYSIS_PERIOD.end;
}

export function analysisOf(ds: Dataset, workItemId: string): WorkAnalysis | undefined {
  return ds.aiAnalyses.find((a) => a.workItemId === workItemId);
}

/** ผลวิเคราะห์ที่นำไปใช้คำนวณได้ (ไม่ถูกปฏิเสธโดยคน — FR-024) */
export function usable(a: WorkAnalysis | undefined): a is WorkAnalysis {
  return !!a && a.reviewStatus !== "rejected";
}

export function evidenceOf(ds: Dataset, workItemId: string) {
  return ds.evidence.filter((e) => e.workItemId === workItemId);
}

export function worksOf(ds: Dataset, employeeId: string) {
  return ds.workItems.filter((w) => w.employeeId === employeeId);
}

// ----- Timeline category (FR-006) -----
export type Timeline = "past" | "current" | "future";
export function timelineOf(w: WorkItem): Timeline {
  if (w.status === "done") return "past";
  if (w.status === "in_progress") return "current";
  return "future";
}

// ---------------------------------------------------------------------
// Out-of-JD (FR-010)
// ---------------------------------------------------------------------
/** ความสอดคล้องเฉลี่ยขั้นต่ำที่จะนับเป็น Hidden Capability (ต่ำกว่านี้ถือว่าหลักฐานยังไม่ชัดพอ — AI-007) */
export const HIDDEN_MIN_ALIGNMENT = 70;

export interface HiddenGroup {
  positionId: string;
  works: WorkItem[];
  avgAlignment: number;
  competencyIds: string[];
  evidence: Evidence[];
}

export interface OutOfJdSummary {
  total: number;
  outCount: number;
  percent: number;
  outWorks: { work: WorkItem; analysis: WorkAnalysis; evidence: Evidence[] }[];
  hidden: HiddenGroup[];
  outHours: number;
  totalHours: number;
}

export function outOfJd(ds: Dataset, employeeId: string): OutOfJdSummary {
  const works = worksOf(ds, employeeId).filter(inPeriod);
  const analysed = works
    .map((w) => ({ work: w, analysis: analysisOf(ds, w.id) }))
    .filter((x): x is { work: WorkItem; analysis: WorkAnalysis } => usable(x.analysis));
  const outWorks = analysed
    .filter((x) => x.analysis.isOutOfJd)
    .map((x) => ({ ...x, evidence: evidenceOf(ds, x.work.id) }));

  const groups = new Map<string, HiddenGroup & { sum: number }>();
  outWorks.forEach(({ work, analysis, evidence }) => {
    analysis.relatedPositions.forEach((rp) => {
      const g = groups.get(rp.positionId) ?? { positionId: rp.positionId, works: [], avgAlignment: 0, competencyIds: [], evidence: [], sum: 0 };
      g.works.push(work);
      g.sum += rp.alignment;
      analysis.competencies.forEach((c) => !g.competencyIds.includes(c.competencyId) && g.competencyIds.push(c.competencyId));
      g.evidence.push(...evidence);
      groups.set(rp.positionId, g);
    });
  });
  const hidden = [...groups.values()]
    .map(({ sum, ...g }) => ({ ...g, avgAlignment: Math.round(sum / g.works.length) }))
    .filter((g) => g.avgAlignment >= HIDDEN_MIN_ALIGNMENT)
    .sort((a, b) => b.works.length - a.works.length || b.avgAlignment - a.avgAlignment);

  return {
    total: analysed.length,
    outCount: outWorks.length,
    percent: pct(outWorks.length, analysed.length),
    outWorks,
    hidden,
    outHours: outWorks.reduce((s, x) => s + x.work.actualHours, 0),
    totalHours: analysed.reduce((s, x) => s + x.work.actualHours, 0),
  };
}

// ---------------------------------------------------------------------
// Capability profile (FR-011, FR-013)
// ---------------------------------------------------------------------
export interface CapabilityItem {
  competencyId: string;
  level: number; // ระดับที่มี Evidence รับรองแล้ว
  potentialLevel: number; // ระดับถ้า Evidence ที่รอรับรองผ่าน
  approvedEvidence: Evidence[];
  pendingEvidence: Evidence[];
  works: WorkItem[]; // งานทั้งหมดที่ AI จับคู่
  supportingWorks: WorkItem[]; // งานที่มี Evidence รับรองแล้ว
  avgConfidence: number;
}

export function capabilityProfile(ds: Dataset, employeeId: string): CapabilityItem[] {
  const map = new Map<string, CapabilityItem & { confSum: number; confN: number }>();
  worksOf(ds, employeeId)
    .filter((w) => w.status !== "not_started")
    .forEach((w) => {
      const a = analysisOf(ds, w.id);
      if (!usable(a)) return;
      const evs = evidenceOf(ds, w.id);
      const approved = evs.filter((e) => e.status === "approved");
      const pending = evs.filter((e) => e.status === "pending");
      a.competencies.forEach((c) => {
        const it =
          map.get(c.competencyId) ??
          { competencyId: c.competencyId, level: 0, potentialLevel: 0, approvedEvidence: [], pendingEvidence: [], works: [], supportingWorks: [], avgConfidence: 0, confSum: 0, confN: 0 };
        it.works.push(w);
        it.confSum += c.confidence;
        it.confN += 1;
        if (approved.length) {
          it.level = Math.max(it.level, c.level);
          it.supportingWorks.push(w);
          approved.forEach((e) => !it.approvedEvidence.includes(e) && it.approvedEvidence.push(e));
        }
        if (pending.length) pending.forEach((e) => !it.pendingEvidence.includes(e) && it.pendingEvidence.push(e));
        if (approved.length || pending.length) it.potentialLevel = Math.max(it.potentialLevel, c.level);
        map.set(c.competencyId, it);
      });
    });
  return [...map.values()]
    .map(({ confSum, confN, ...it }) => ({ ...it, potentialLevel: Math.max(it.potentialLevel, it.level), avgConfidence: Math.round(confSum / Math.max(confN, 1)) }))
    .sort((a, b) => b.level - a.level);
}

export function levelOf(profile: CapabilityItem[], competencyId: string) {
  return profile.find((p) => p.competencyId === competencyId)?.level ?? 0;
}

// ---------------------------------------------------------------------
// Gap & Readiness (FR-014, FR-015) — ตัวช่วยวางแผน ไม่ใช่เกณฑ์เลื่อนตำแหน่ง (BR-009)
// ---------------------------------------------------------------------
export type GapStatus = "sufficient" | "developing" | "needs_development" | "insufficient_evidence";

export const GAP_LABEL: Record<GapStatus, string> = {
  sufficient: "มีเพียงพอแล้ว",
  developing: "กำลังพัฒนา",
  needs_development: "ควรพัฒนาเพิ่มเติม",
  insufficient_evidence: "ยังไม่มีหลักฐานเพียงพอ",
};

export function gapStatus(current: number, required: number): GapStatus {
  if (current >= required) return "sufficient";
  if (current === 0) return "insufficient_evidence";
  if (current === required - 1) return "developing";
  return "needs_development";
}

export interface ReadinessRow {
  competencyId: string;
  required: number;
  current: number;
  potential: number;
  status: GapStatus;
  cap: CapabilityItem | undefined;
}

export interface Readiness {
  positionId: string;
  jd: JobDescription | undefined;
  percent: number;
  rows: ReadinessRow[];
  strengths: ReadinessRow[];
  gaps: ReadinessRow[];
  supportingWorks: WorkItem[];
  supportingEvidence: Evidence[];
  confidence: number;
  summary: string;
}

export function readiness(ds: Dataset, employeeId: string, positionId: string): Readiness {
  const jd = activeJd(ds, positionId);
  const profile = capabilityProfile(ds, employeeId);
  const rows: ReadinessRow[] = (jd?.competencies ?? []).map((c) => {
    const cap = profile.find((p) => p.competencyId === c.competencyId);
    const current = cap?.level ?? 0;
    return { competencyId: c.competencyId, required: c.expectedLevel, current, potential: cap?.potentialLevel ?? 0, status: gapStatus(current, c.expectedLevel), cap };
  });
  const req = rows.reduce((s, r) => s + r.required, 0);
  const got = rows.reduce((s, r) => s + Math.min(r.current, r.required), 0);
  const supportingWorks: WorkItem[] = [];
  const supportingEvidence: Evidence[] = [];
  const confs: number[] = [];
  rows.forEach((r) => {
    r.cap?.supportingWorks.forEach((w) => !supportingWorks.includes(w) && supportingWorks.push(w));
    r.cap?.approvedEvidence.forEach((e) => !supportingEvidence.includes(e) && supportingEvidence.push(e));
    if (r.cap) confs.push(r.cap.avgConfidence);
  });
  const strengths = rows.filter((r) => r.status === "sufficient");
  const gaps = rows.filter((r) => r.status !== "sufficient");
  const posName = ds.positions.find((p) => p.id === positionId)?.title ?? positionId;
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;
  const noEvidence = gaps.filter((g) => g.status === "insufficient_evidence").map((g) => compName(g.competencyId));
  const toDevelop = gaps.filter((g) => g.status !== "insufficient_evidence").map((g) => compName(g.competencyId));
  let summary = `จากหลักฐานที่พบ งาน ${supportingWorks.length} รายการสอดคล้องกับ Competency ของ ${posName}`;
  if (noEvidence.length) summary += ` และยังขาดหลักฐานด้าน ${noEvidence.join(", ")}`;
  if (toDevelop.length) summary += `${noEvidence.length ? " ส่วน" : " และ"}ด้าน ${toDevelop.join(", ")} ยังต่ำกว่าระดับที่ JD คาดหวัง`;
  return {
    positionId,
    jd,
    percent: pct(got, req),
    rows,
    strengths,
    gaps,
    supportingWorks,
    supportingEvidence,
    confidence: confs.length ? Math.round(confs.reduce((a, b) => a + b, 0) / confs.length) : 0,
    summary,
  };
}

export function careerOptions(ds: Dataset, employee: Employee) {
  const ids = new Set<string>();
  ds.careerPaths.filter((p) => p.fromPositionId === employee.positionId).forEach((p) => ids.add(p.toPositionId));
  if (employee.targetPositionId) ids.add(employee.targetPositionId);
  return [...ids].map((pid) => ({
    path: ds.careerPaths.find((p) => p.fromPositionId === employee.positionId && p.toPositionId === pid),
    readiness: readiness(ds, employee.id, pid),
  }));
}

// ---------------------------------------------------------------------
// Workload (FR-019)
// ---------------------------------------------------------------------
export function workload(ds: Dataset, employeeId: string) {
  const works = worksOf(ds, employeeId).filter(inPeriod);
  const total = works.reduce((s, w) => s + w.actualHours, 0);
  const urgent = works.filter((w) => w.workType === "urgent").reduce((s, w) => s + w.actualHours, 0);
  const additional = works.filter((w) => w.workType === "additional").reduce((s, w) => s + w.actualHours, 0);
  const current = worksOf(ds, employeeId).filter((w) => w.status === "in_progress");
  const outOfPlanPct = pct(urgent + additional, total);
  return { total, urgent, additional, outOfPlanPct, currentCount: current.length, current, overloaded: outOfPlanPct >= 40 };
}

// ---------------------------------------------------------------------
// Team (FR-019, FR-020)
// ---------------------------------------------------------------------
export function teamMembers(ds: Dataset, teamId: string) {
  return ds.employees.filter((e) => e.teamId === teamId && e.role === "employee");
}

export function teamCapability(ds: Dataset, teamId: string) {
  const members = teamMembers(ds, teamId);
  const profiles = new Map(members.map((m) => [m.id, capabilityProfile(ds, m.id)]));
  const future = new Map<string, number>();
  ds.projects
    .filter((p) => p.teamId === teamId && p.status === "planning")
    .forEach((p) => p.requiredCompetencies.forEach((rc) => future.set(rc.competencyId, Math.max(future.get(rc.competencyId) ?? 0, rc.level))));
  const rows = ds.competencies.map((c) => {
    const levels = members.map((m) => ({ member: m, level: levelOf(profiles.get(m.id) ?? [], c.id) }));
    const strong = levels.filter((l) => l.level >= 3);
    const futureLevel = future.get(c.id) ?? 0;
    return {
      competency: c,
      levels,
      coverage: strong.length,
      coveragePct: pct(strong.length, members.length),
      maxLevel: Math.max(0, ...levels.map((l) => l.level)),
      futureLevel,
      futureGap: futureLevel > 0 && strong.filter((l) => l.level >= futureLevel).length === 0,
    };
  });
  return { members, profiles, rows };
}

// ---------------------------------------------------------------------
// AI Insight (FR-022) — ทุกข้อมีที่มา (BR-010)
// ---------------------------------------------------------------------
export interface Insight {
  kind: "out_of_jd" | "hidden" | "gap" | "overload" | "development" | "evidence";
  tone: "amber" | "emerald" | "rose" | "blue";
  title: string;
  found: string;
  reasoning: string;
  sourceWorks: WorkItem[];
  sourceEvidence: Evidence[];
  confidence: number;
  href: string;
}

export function insightsFor(ds: Dataset, employee: Employee): Insight[] {
  const out: Insight[] = [];
  const o = outOfJd(ds, employee.id);
  const posName = (id: string) => ds.positions.find((p) => p.id === id)?.title ?? id;
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;
  if (o.outCount > 0) {
    out.push({
      kind: "out_of_jd",
      tone: "amber",
      title: `${o.percent}% ของงานใน${ANALYSIS_PERIOD.label} อยู่นอก JD ปัจจุบัน`,
      found: `พบงาน ${o.outCount} จาก ${o.total} รายการที่ไม่ได้ระบุไว้ชัดเจนใน JD ${posName(employee.positionId)}`,
      reasoning: "AI เปรียบเทียบความหมายของงานกับหน้าที่ใน JD ปัจจุบัน งานนอก JD ไม่ได้แปลว่าเป็นงานที่ผิด แต่สะท้อนความรับผิดชอบหรือศักยภาพใหม่",
      sourceWorks: o.outWorks.map((x) => x.work),
      sourceEvidence: o.outWorks.flatMap((x) => x.evidence),
      confidence: Math.round(o.outWorks.reduce((s, x) => s + x.analysis.confidence, 0) / o.outCount),
      href: "/out-of-jd",
    });
  }
  if (o.hidden.length) {
    out.push({
      kind: "hidden",
      tone: "blue",
      title: `ศักยภาพที่ซ่อนอยู่: ${o.hidden.slice(0, 3).map((h) => posName(h.positionId)).join(", ")}`,
      found: o.hidden.slice(0, 3).map((h) => `${posName(h.positionId)} (${h.works.length} งาน, สอดคล้องเฉลี่ย ${h.avgAlignment}%)`).join(" · "),
      reasoning: "งานนอก JD เหล่านี้มีความหมายตรงกับหน้าที่ใน JD ของตำแหน่งอื่น และมี Evidence รองรับ",
      sourceWorks: o.hidden[0].works,
      sourceEvidence: o.hidden[0].evidence,
      confidence: o.hidden[0].avgAlignment,
      href: "/out-of-jd",
    });
  }
  if (employee.targetPositionId) {
    const r = readiness(ds, employee.id, employee.targetPositionId);
    if (r.gaps.length) {
      out.push({
        kind: "gap",
        tone: "rose",
        title: `Capability Gap สู่ ${posName(employee.targetPositionId)}: ${r.gaps.map((g) => compName(g.competencyId)).join(", ")}`,
        found: r.summary,
        reasoning: "เปรียบเทียบระดับความสามารถที่มี Evidence รับรองแล้วกับระดับที่ JD ตำแหน่งเป้าหมายคาดหวัง",
        sourceWorks: r.supportingWorks,
        sourceEvidence: r.supportingEvidence,
        confidence: r.confidence,
        href: "/career",
      });
    }
  }
  const wl = workload(ds, employee.id);
  if (wl.overloaded) {
    out.push({
      kind: "overload",
      tone: "amber",
      title: `งานนอกแผนสูง ${wl.outOfPlanPct}% ของชั่วโมงทำงาน`,
      found: `งานแทรก ${wl.urgent} ชม. และงานเพิ่มเติม ${wl.additional} ชม. จากทั้งหมด ${wl.total} ชม.`,
      reasoning: "สัดส่วนงานที่ไม่อยู่ในแผนเกิน 40% อาจกระทบงานหลัก ควรพิจารณาการกระจายงานร่วมกับหัวหน้า",
      sourceWorks: worksOf(ds, employee.id).filter((w) => inPeriod(w) && w.workType !== "planned"),
      sourceEvidence: [],
      confidence: 95,
      href: "/work",
    });
  }
  const pendingEv = ds.evidence.filter((e) => e.employeeId === employee.id && e.status === "pending");
  if (pendingEv.length) {
    out.push({
      kind: "evidence",
      tone: "blue",
      title: `Evidence ${pendingEv.length} รายการรอหัวหน้ารับรอง`,
      found: pendingEv.map((e) => e.title).join(", "),
      reasoning: "Evidence ที่ยังไม่ได้รับรองจะยังไม่ถูกนำไปคำนวณระดับความสามารถ (BR-008)",
      sourceWorks: pendingEv.map((e) => ds.workItems.find((w) => w.id === e.workItemId)).filter((w): w is WorkItem => !!w),
      sourceEvidence: pendingEv,
      confidence: 100,
      href: "/capability",
    });
  }
  const recs = ds.recommendations.filter((r) => r.employeeId === employee.id && r.status === "suggested");
  if (recs.length) {
    out.push({
      kind: "development",
      tone: "emerald",
      title: `AI พบงานจริง ${recs.length} รายการที่ช่วยปิด Gap ได้`,
      found: recs.slice(0, 3).map((r) => r.title).join(" · "),
      reasoning: "พิจารณาจาก Gap, ตำแหน่งเป้าหมาย และโครงการที่กำลังจะเกิดขึ้น",
      sourceWorks: [],
      sourceEvidence: [],
      confidence: Math.round(recs.reduce((s, r) => s + r.confidence, 0) / recs.length),
      href: "/development",
    });
  }
  return out;
}
