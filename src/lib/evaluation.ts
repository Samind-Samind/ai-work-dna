// =====================================================================
// AI Evaluation — เทียบผลวิเคราะห์ของ AI กับ "ผลที่คาดหวัง" (expectedAnalyses ใน seed)
// ใช้ผลเดิมของ AI ก่อนคนแก้ไข (aiOriginal / aiIsOutOfJd) เพื่อวัดความแม่นยำของ AI จริง ๆ
// =====================================================================
import { expectedAnalyses } from "@/data/seedData";
import type { WorkAnalysis, WorkItem } from "@/types";
import { isRealAi, FALLBACK_MODEL_VERSION, MANUAL_MODEL_VERSION } from "./aiService";
import type { Dataset } from "./analysis";

export interface WorkEval {
  work: WorkItem;
  expected: WorkAnalysis;
  ai: WorkAnalysis;
  outMatch: boolean;
  aiOut: boolean;
  expectedOut: boolean;
  /** Competency ที่ AI และผลที่คาดหวังตรงกัน / AI เกิน / AI ขาด */
  compHit: string[];
  compExtra: string[];
  compMissed: string[];
  levelDiffs: { competencyId: string; ai: number; expected: number }[];
  relatedHit: boolean | null; // null = ผลที่คาดหวังไม่มีตำแหน่งที่เกี่ยวข้อง
  respHit: number;
  respAi: number;
  respExpected: number;
}

export interface EvalSummary {
  evaluated: WorkEval[];
  coverage: { total: number; realAi: number; fallback: number; manualOnly: number; missing: number; model: string | null };
  outOfJd: { accuracy: number; precision: number; recall: number; f1: number; tp: number; fp: number; fn: number; tn: number };
  competency: { precision: number; recall: number; f1: number; hit: number; extra: number; missed: number };
  level: { pairs: number; exact: number; within1: number; mae: number };
  related: { hitRate: number; n: number };
  duty: { precision: number; recall: number; f1: number };
  review: { accepted: number; edited: number; rejected: number; pending: number; acceptanceRate: number };
}

const ratio = (a: number, b: number) => (b === 0 ? 0 : a / b);
const f1 = (p: number, r: number) => (p + r === 0 ? 0 : (2 * p * r) / (p + r));

/** ผลของ AI ก่อนคนแก้ไข */
function aiView(a: WorkAnalysis): WorkAnalysis | null {
  if (a.modelVersion === MANUAL_MODEL_VERSION) {
    if (!a.aiOriginal || !isRealAi(a.aiOriginal.modelVersion)) return null;
    return { ...a, ...a.aiOriginal } as WorkAnalysis;
  }
  return isRealAi(a.modelVersion) ? a : null;
}

export function evaluateAi(ds: Dataset, employeeIds?: string[]): EvalSummary {
  const expected = expectedAnalyses.filter((e) => !employeeIds || employeeIds.includes(e.employeeId));
  const evaluated: WorkEval[] = [];
  const cov = { total: 0, realAi: 0, fallback: 0, manualOnly: 0, missing: 0, model: null as string | null };
  const review = { accepted: 0, edited: 0, rejected: 0, pending: 0 };

  for (const exp of expected) {
    const work = ds.workItems.find((w) => w.id === exp.workItemId);
    if (!work) continue; // บุคลากรมองไม่เห็นงานของคนอื่น (BR-012)
    cov.total++;
    const stored = ds.aiAnalyses.find((a) => a.workItemId === exp.workItemId);
    if (!stored) {
      cov.missing++;
      continue;
    }
    const ai = aiView(stored);
    if (!ai) {
      if (stored.modelVersion === FALLBACK_MODEL_VERSION) cov.fallback++;
      else cov.manualOnly++;
      continue;
    }
    cov.realAi++;
    cov.model = ai.modelVersion;
    review[stored.reviewStatus]++;

    const aiOut = stored.aiIsOutOfJd ?? ai.isOutOfJd;
    const aiComps = new Map(ai.competencies.map((c) => [c.competencyId, c.level]));
    const expComps = new Map(exp.competencies.map((c) => [c.competencyId, c.level]));
    const compHit = Array.from(aiComps.keys()).filter((c) => expComps.has(c));
    const expRelated = new Set(exp.relatedPositions.map((p) => p.positionId));
    const sameJd = ai.currentJdId === exp.currentJdId;
    const aiResp = sameJd ? ai.matchedResponsibilityIds : [];
    evaluated.push({
      work,
      expected: exp,
      ai,
      aiOut,
      expectedOut: exp.isOutOfJd,
      outMatch: aiOut === exp.isOutOfJd,
      compHit,
      compExtra: Array.from(aiComps.keys()).filter((c) => !expComps.has(c)),
      compMissed: Array.from(expComps.keys()).filter((c) => !aiComps.has(c)),
      levelDiffs: compHit.map((c) => ({ competencyId: c, ai: aiComps.get(c)!, expected: expComps.get(c)! })),
      relatedHit: expRelated.size ? ai.relatedPositions.some((p) => expRelated.has(p.positionId)) : null,
      respHit: aiResp.filter((r) => exp.matchedResponsibilityIds.includes(r)).length,
      respAi: aiResp.length,
      respExpected: sameJd ? exp.matchedResponsibilityIds.length : 0,
    });
  }

  const tp = evaluated.filter((e) => e.aiOut && e.expectedOut).length;
  const fp = evaluated.filter((e) => e.aiOut && !e.expectedOut).length;
  const fn = evaluated.filter((e) => !e.aiOut && e.expectedOut).length;
  const tn = evaluated.filter((e) => !e.aiOut && !e.expectedOut).length;
  const oP = ratio(tp, tp + fp);
  const oR = ratio(tp, tp + fn);

  const hit = evaluated.reduce((s, e) => s + e.compHit.length, 0);
  const extra = evaluated.reduce((s, e) => s + e.compExtra.length, 0);
  const missed = evaluated.reduce((s, e) => s + e.compMissed.length, 0);
  const cP = ratio(hit, hit + extra);
  const cR = ratio(hit, hit + missed);

  const diffs = evaluated.flatMap((e) => e.levelDiffs.map((d) => Math.abs(d.ai - d.expected)));
  const relatedN = evaluated.filter((e) => e.relatedHit !== null);

  const rHit = evaluated.reduce((s, e) => s + e.respHit, 0);
  const dP = ratio(rHit, evaluated.reduce((s, e) => s + e.respAi, 0));
  const dR = ratio(rHit, evaluated.reduce((s, e) => s + e.respExpected, 0));

  const reviewed = review.accepted + review.edited + review.rejected;
  return {
    evaluated,
    coverage: cov,
    outOfJd: { accuracy: ratio(tp + tn, evaluated.length), precision: oP, recall: oR, f1: f1(oP, oR), tp, fp, fn, tn },
    competency: { precision: cP, recall: cR, f1: f1(cP, cR), hit, extra, missed },
    level: {
      pairs: diffs.length,
      exact: ratio(diffs.filter((d) => d === 0).length, diffs.length),
      within1: ratio(diffs.filter((d) => d <= 1).length, diffs.length),
      mae: ratio(diffs.reduce((s, d) => s + d, 0), diffs.length),
    },
    related: { hitRate: ratio(relatedN.filter((e) => e.relatedHit).length, relatedN.length), n: relatedN.length },
    duty: { precision: dP, recall: dR, f1: f1(dP, dR) },
    review: { ...review, acceptanceRate: ratio(review.accepted, reviewed) },
  };
}
