"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { collection, doc, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { firestore } from "@/lib/firebase";
import { COL, REFERENCE_COLLECTIONS, SCOPED_COLLECTIONS, claimAiWork, deleteDocs, releaseAiWork, newId, seedIds, writeSeed } from "@/lib/db";
import { FALLBACK_MODEL_VERSION, MANUAL_MODEL_VERSION, analyzeWorks, fetchAiStatus, recommendWork, ruleRecommend, type AiStatus } from "@/lib/aiService";
import { activeJd } from "@/lib/analysis";
import type { Dataset } from "@/lib/analysis";
import { useAuth } from "./AuthContext";
import type {
  AuditLog,
  DevelopmentPlan,
  Employee,
  Evidence,
  JobDescription,
  PlanItem,
  Project,
  Recommendation,
  RelatedPosition,
  CompetencyMapping,
  WorkAnalysis,
  ReviewStatus,
  WorkItem,
} from "@/types";

const EMPTY: Dataset = {
  competencies: [],
  positions: [],
  jobDescriptions: [],
  careerPaths: [],
  employees: [],
  projects: [],
  workItems: [],
  aiAnalyses: [],
  evidence: [],
  recommendations: [],
  developmentPlans: [],
  auditLogs: [],
};

type NewWork = Pick<WorkItem, "title" | "description" | "projectId" | "startDate" | "endDate" | "plannedHours" | "actualHours" | "workType" | "status" | "outcome" | "note"> & { link?: string };
type NewEvidence = Pick<Evidence, "workItemId" | "type" | "title" | "description" | "link" | "date"> & { submit: boolean };

export interface AiJob {
  kind: "analyze" | "recommend";
  running: boolean;
  done: number;
  total: number;
  /** ข้อความผลลัพธ์/ข้อผิดพลาดล่าสุด */
  message: string | null;
  failed: boolean;
}

interface DataValue {
  ds: Dataset;
  loading: boolean;
  error: string | null;
  me: Employee | undefined;
  /** บุคลากรที่กำลังดู: บุคลากรดูตัวเอง / หัวหน้าเลือกสมาชิกทีม */
  subject: Employee | undefined;
  setSubjectId: (id: string) => void;
  isManager: boolean;
  isOwnView: boolean;
  addWorkItem: (input: NewWork) => Promise<string>;
  updateWorkStatus: (workId: string, status: WorkItem["status"]) => Promise<void>;
  addEvidence: (input: NewEvidence) => Promise<void>;
  submitEvidence: (evidenceId: string) => Promise<void>;
  reviewEvidence: (evidenceId: string, approve: boolean, note: string) => Promise<void>;
  reviewAnalysis: (analysisId: string, status: ReviewStatus, note: string, outOfJd?: boolean) => Promise<void>;
  setTargetPosition: (positionId: string) => Promise<void>;
  decideRecommendation: (recId: string, accept: boolean) => Promise<void>;
  savePlan: (plan: Partial<DevelopmentPlan> & { items: PlanItem[] }) => Promise<void>;
  submitPlan: (planId: string) => Promise<void>;
  reviewPlan: (planId: string, approve: boolean, note: string) => Promise<void>;
  resetDemo: () => Promise<void>;
  /** บันทึก JD (สร้าง Version ใหม่ / แก้ไข Version ที่ยังไม่เปิดใช้) — activate = เปิดใช้ Version นี้แทนฉบับเดิม */
  saveJd: (jd: JobDescription, opts?: { activate?: boolean; isNew?: boolean }) => Promise<void>;
  activateJd: (jdId: string) => Promise<void>;
  saveProject: (project: Project, isNew: boolean) => Promise<void>;
  /** คนกำหนดการจับคู่งานกับ JD / Competency เอง (ใช้แทน AI หรือแก้ผล AI) */
  saveManualMapping: (
    workId: string,
    m: { isOutOfJd: boolean; matchedResponsibilityIds: string[]; competencies: CompetencyMapping[]; relatedPositions: RelatedPosition[]; note: string },
  ) => Promise<void>;
  /** คำแนะนำงานพัฒนาตามกฎ (ไม่ใช้ AI) */
  addRuleRecommendations: (employeeId: string, targetPositionId: string) => Promise<number>;
  aiStatus: AiStatus | null;
  aiJob: AiJob | null;
  dismissAiJob: () => void;
  /** วิเคราะห์งานใหม่ด้วย AI (เช่น หลังแก้รายละเอียดงาน หรือเพิ่งตั้งค่า Gemini) */
  reanalyzeWorks: (workIds: string[]) => Promise<void>;
  /** replace = ลบคำแนะนำที่ยังไม่มีคนตัดสินใจ แล้วให้ AI แนะนำใหม่ตาม Gap ล่าสุด */
  generateRecommendations: (employeeId: string, targetPositionId: string, opts?: { replace?: boolean }) => Promise<number>;
}

const DataCtx = createContext<DataValue | null>(null);
const SUBJECT_KEY = "workdna.subject";

export function DataProvider({ children }: { children: ReactNode }) {
  const { account, user } = useAuth();
  const [ds, setDs] = useState<Dataset>(EMPTY);
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [subjectId, setSubjectIdState] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const [aiJob, setAiJob] = useState<AiJob | null>(null);
  const aiRunning = useRef(false);
  /** งานที่ส่งให้ AI วิเคราะห์แล้วในรอบการใช้งานนี้ — กันการเรียกซ้ำ */
  const aiAttempted = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (account) fetchAiStatus().then(setAiStatus);
    else setAiStatus(null);
  }, [account]);

  // ----- Subscriptions -----
  useEffect(() => {
    if (!account) {
      setDs(EMPTY);
      setLoaded(new Set());
      return;
    }
    const db = firestore();
    const unsubs: (() => void)[] = [];
    const mark = (name: string) => setLoaded((s) => (s.has(name) ? s : new Set(s).add(name)));
    const onErr = (e: Error) => setError(e.message.includes("permission") ? "Firestore ปฏิเสธการเข้าถึง กรุณาตรวจสอบ Security Rules" : e.message);

    REFERENCE_COLLECTIONS.forEach((name) => {
      unsubs.push(
        onSnapshot(collection(db, name), (snap) => {
          setDs((d) => ({ ...d, [name]: snap.docs.map((x) => x.data()) }));
          mark(name);
        }, onErr),
      );
    });
    // BR-012: บุคลากรเห็นเฉพาะข้อมูลตนเอง หัวหน้าเห็นทั้งทีม
    SCOPED_COLLECTIONS.forEach((name) => {
      const q =
        account.role === "manager"
          ? query(collection(db, name), where("teamId", "==", account.teamId))
          : query(collection(db, name), where("employeeId", "==", account.employeeId));
      unsubs.push(
        onSnapshot(q, (snap) => {
          setDs((d) => ({ ...d, [name]: snap.docs.map((x) => x.data()) }));
          mark(name);
        }, onErr),
      );
    });
    return () => unsubs.forEach((u) => u());
  }, [account]);

  useEffect(() => {
    if (!account) return;
    const saved = typeof window !== "undefined" ? window.localStorage.getItem(SUBJECT_KEY) : null;
    setSubjectIdState(account.role === "manager" ? saved ?? "E001" : account.employeeId);
  }, [account]);

  const setSubjectId = useCallback((id: string) => {
    setSubjectIdState(id);
    window.localStorage.setItem(SUBJECT_KEY, id);
  }, []);

  const me = ds.employees.find((e) => e.id === account?.employeeId);
  const isManager = account?.role === "manager";
  const subject = ds.employees.find((e) => e.id === (isManager ? subjectId : account?.employeeId));
  const loading = !!account && loaded.size < REFERENCE_COLLECTIONS.length + SCOPED_COLLECTIONS.length;

  // ----- Audit (FR-025) -----
  const audit = useCallback(
    async (p: Pick<AuditLog, "action" | "target" | "detail" | "result" | "employeeId"> & { modelVersion?: string | null }) => {
      if (!account) return;
      const id = newId("LOG");
      const log: AuditLog = {
        id,
        teamId: account.teamId,
        actorUid: account.uid,
        actorName: me?.name ?? account.displayName,
        modelVersion: p.modelVersion ?? null,
        at: new Date().toISOString(),
        ...p,
      };
      await setDoc(doc(firestore(), COL.auditLogs, id), log);
    },
    [account, me],
  );

  // ----- AI (Gemini ผ่าน API ฝั่ง server) -----
  const runAnalysis = useCallback(
    async (candidates: WorkItem[], force = false) => {
      if (!candidates.length || aiRunning.current) return;
      aiRunning.current = true;
      const claimed = new Set(await claimAiWork(firestore(), candidates.map((w) => w.id), force));
      const works = candidates.filter((w) => claimed.has(w.id));
      if (!works.length) {
        aiRunning.current = false;
        return;
      }
      setAiJob({ kind: "analyze", running: true, done: 0, total: works.length, message: null, failed: false });
      try {
        const status = aiStatus ?? (await fetchAiStatus());
        const res = await analyzeWorks(ds, works, {
          useGemini: status.configured,
          onProgress: (done, total) => setAiJob((j) => (j ? { ...j, done, total } : j)),
        });
        const db = firestore();
        for (let i = 0; i < res.analyses.length; i += 400) {
          const batch = writeBatch(db);
          res.analyses.slice(i, i + 400).forEach((a) => batch.set(doc(db, COL.aiAnalyses, a.id), a));
          await batch.commit();
        }
        const emps = Array.from(new Set(works.map((w) => w.employeeId)));
        for (const empId of emps) {
          const n = res.analyses.filter((a) => a.employeeId === empId).length;
          const name = ds.employees.find((e) => e.id === empId)?.name ?? empId;
          const one = n === 1 ? works.find((w) => w.employeeId === empId) : undefined;
          await audit({
            action: "AI วิเคราะห์งาน",
            target: one ? one.title : `งานของ${name} ${n} รายการ`,
            detail: res.geminiCount ? `วิเคราะห์ด้วย ${res.modelVersion}${res.fallbackCount ? ` · ใช้ตัววิเคราะห์สำรอง ${res.fallbackCount} รายการ` : ""}` : "ใช้ตัววิเคราะห์สำรองแบบกฎ (เรียก Gemini ไม่ได้)",
            result: "info",
            employeeId: empId,
            modelVersion: res.geminiCount ? res.modelVersion : FALLBACK_MODEL_VERSION,
          });
        }
        const failed = res.fallbackCount > 0 && status.configured;
        setAiJob({
          kind: "analyze",
          running: false,
          done: works.length,
          total: works.length,
          failed,
          message: failed
            ? `Gemini วิเคราะห์ไม่สำเร็จ ${res.fallbackCount} รายการ จึงใช้ตัววิเคราะห์สำรองแทน${res.errors[0] ? ` (${res.errors[0]})` : ""}`
            : res.geminiCount
              ? `AI วิเคราะห์งานเสร็จแล้ว ${res.geminiCount} รายการ`
              : null,
        });
      } catch (e) {
        setAiJob({ kind: "analyze", running: false, done: 0, total: works.length, failed: true, message: (e as Error).message });
      } finally {
        aiRunning.current = false;
        await releaseAiWork(firestore(), works.map((w) => w.id));
      }
    },
    [ds, aiStatus, audit],
  );

  // วิเคราะห์อัตโนมัติ: งานที่ยังไม่มีผล AI และผลสำรองที่ยังไม่มีคนตรวจ (เมื่อ Gemini พร้อมใช้งาน)
  useEffect(() => {
    if (!account || !aiStatus || loaded.size < REFERENCE_COLLECTIONS.length + SCOPED_COLLECTIONS.length) return;
    const byWork = new Map(ds.aiAnalyses.map((a) => [a.workItemId, a]));
    const todo = ds.workItems.filter((w) => {
      if (aiAttempted.current.has(w.id)) return false;
      const a = byWork.get(w.id);
      if (!a) return true;
      return aiStatus.configured && a.modelVersion === FALLBACK_MODEL_VERSION && a.reviewStatus === "pending";
    });
    if (!todo.length || aiRunning.current) return;
    todo.forEach((w) => aiAttempted.current.add(w.id));
    runAnalysis(todo);
  }, [account, aiStatus, loaded, ds.workItems, ds.aiAnalyses, runAnalysis]);

  const reanalyzeWorks = useCallback(
    async (workIds: string[]) => {
      const works = ds.workItems.filter((w) => workIds.includes(w.id));
      works.forEach((w) => aiAttempted.current.add(w.id));
      await runAnalysis(works, true);
    },
    [ds.workItems, runAnalysis],
  );

  const generateRecommendations = useCallback(
    async (employeeId: string, targetPositionId: string, opts?: { replace?: boolean }) => {
      const emp = ds.employees.find((e) => e.id === employeeId);
      const stale = opts?.replace
        ? ds.recommendations.filter((r) => r.employeeId === employeeId && r.targetPositionId === targetPositionId && r.status === "suggested")
        : [];
      if (!emp || aiRunning.current) return 0;
      aiRunning.current = true;
      setAiJob({ kind: "recommend", running: true, done: 0, total: 1, message: null, failed: false });
      try {
        const staleIds = new Set(stale.map((r) => r.id));
        const recs = await recommendWork({ ...ds, recommendations: ds.recommendations.filter((r) => !staleIds.has(r.id)) }, emp, targetPositionId);
        const db = firestore();
        const batch = writeBatch(db);
        stale.forEach((r) => batch.delete(doc(db, COL.recommendations, r.id)));
        recs.forEach((r) => batch.set(doc(db, COL.recommendations, r.id), r));
        await batch.commit();
        const pos = ds.positions.find((p) => p.id === targetPositionId)?.title ?? targetPositionId;
        await audit({ action: "AI แนะนำงานพัฒนา", target: `สู่ตำแหน่ง ${pos}`, detail: `${recs.length} รายการ${stale.length ? ` (แทนคำแนะนำเดิมที่ยังไม่ได้ตัดสินใจ ${stale.length} รายการ)` : ""}`, result: "info", employeeId, modelVersion: recs[0]?.modelVersion ?? null });
        setAiJob({ kind: "recommend", running: false, done: 1, total: 1, failed: false, message: recs.length ? `AI แนะนำงานพัฒนา ${recs.length} รายการ` : "AI ไม่พบงานที่เหมาะสมเพิ่มเติม" });
        return recs.length;
      } catch (e) {
        setAiJob({ kind: "recommend", running: false, done: 0, total: 1, failed: true, message: `ขอคำแนะนำจาก AI ไม่สำเร็จ: ${(e as Error).message}` });
        return 0;
      } finally {
        aiRunning.current = false;
      }
    },
    [ds, audit],
  );

  const dismissAiJob = useCallback(() => setAiJob(null), []);

  const saveManualMapping = useCallback(
    async (
      workId: string,
      m: { isOutOfJd: boolean; matchedResponsibilityIds: string[]; competencies: CompetencyMapping[]; relatedPositions: RelatedPosition[]; note: string },
    ) => {
      const w = ds.workItems.find((x) => x.id === workId);
      if (!w || !account) return;
      const emp = ds.employees.find((e) => e.id === w.employeeId);
      const jd = activeJd(ds, emp?.positionId);
      const prev = ds.aiAnalyses.find((a) => a.workItemId === workId);
      // เก็บผลเดิมของ AI ไว้ 1 ครั้ง เพื่อคืนค่าตอน Reset
      let aiOriginal: WorkAnalysis["aiOriginal"] = prev?.aiOriginal;
      if (!aiOriginal && prev && prev.modelVersion !== MANUAL_MODEL_VERSION) {
        const { aiOriginal: _a, reviewStatus: _r, reviewNote: _n, reviewedBy: _b, reviewedAt: _t, ...core } = prev;
        aiOriginal = core;
      }
      const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;
      const posName = (id: string) => ds.positions.find((p) => p.id === id)?.title ?? id;
      const who = me?.name ?? account.displayName;
      const a: WorkAnalysis = {
        id: `AN-${w.id}`,
        workItemId: w.id,
        employeeId: w.employeeId,
        teamId: w.teamId,
        modelVersion: MANUAL_MODEL_VERSION,
        createdAt: new Date().toISOString(),
        currentJdId: jd?.id ?? "",
        currentJdAlignment: m.isOutOfJd ? (m.matchedResponsibilityIds.length ? 50 : 0) : m.matchedResponsibilityIds.length ? 90 : 70,
        matchedResponsibilityIds: m.matchedResponsibilityIds,
        isOutOfJd: m.isOutOfJd,
        aiIsOutOfJd: prev?.aiIsOutOfJd ?? prev?.isOutOfJd ?? m.isOutOfJd,
        relatedPositions: m.relatedPositions,
        competencies: m.competencies.map((c) => ({ ...c, confidence: 100 })),
        found: m.competencies.length
          ? `${who} ระบุว่างานนี้แสดง ${m.competencies.map((c) => `${compName(c.competencyId)} ระดับ ${c.level}`).join(", ")}`
          : `${who} ระบุว่างานนี้ยังไม่แสดง Competency ที่ชัดเจน`,
        reasoning: [
          m.isOutOfJd ? "จัดเป็นงานนอก JD ปัจจุบัน" : "จัดเป็นงานตาม JD ปัจจุบัน",
          m.matchedResponsibilityIds.length ? `ตรงกับหน้าที่ ${m.matchedResponsibilityIds.join(", ")}` : "",
          m.relatedPositions.length ? `สอดคล้องกับตำแหน่ง ${m.relatedPositions.map((p) => posName(p.positionId)).join(", ")}` : "",
          m.note ? `หมายเหตุ: ${m.note}` : "",
          "(กำหนดโดยคน ไม่ใช้ AI)",
        ].filter(Boolean).join(" · "),
        confidence: 100,
        insufficientData: m.competencies.length === 0,
        reviewStatus: "edited",
        reviewNote: m.note,
        reviewedBy: account.employeeId,
        reviewedAt: new Date().toISOString(),
        ...(aiOriginal ? { aiOriginal } : {}),
      };
      aiAttempted.current.add(w.id);
      await setDoc(doc(firestore(), COL.aiAnalyses, a.id), a);
      await audit({ action: "กำหนดการจับคู่งานเอง (แทน AI)", target: w.title, detail: a.found, result: "edited", employeeId: w.employeeId, modelVersion: MANUAL_MODEL_VERSION });
    },
    [ds, account, me, audit],
  );

  const addRuleRecommendations = useCallback(
    async (employeeId: string, targetPositionId: string) => {
      const emp = ds.employees.find((e) => e.id === employeeId);
      if (!emp) return 0;
      const recs = ruleRecommend(ds, emp, targetPositionId);
      const db = firestore();
      const batch = writeBatch(db);
      recs.forEach((r) => batch.set(doc(db, COL.recommendations, r.id), r));
      await batch.commit();
      const pos = ds.positions.find((p) => p.id === targetPositionId)?.title ?? targetPositionId;
      await audit({ action: "แนะนำงานพัฒนาตามกฎ (ไม่ใช้ AI)", target: `สู่ตำแหน่ง ${pos}`, detail: `${recs.length} รายการ`, result: "info", employeeId, modelVersion: FALLBACK_MODEL_VERSION });
      setAiJob({ kind: "recommend", running: false, done: 1, total: 1, failed: false, message: recs.length ? `เพิ่มคำแนะนำตามกฎ ${recs.length} รายการ (ไม่ใช้ AI)` : "ไม่พบคำแนะนำเพิ่มเติม" });
      return recs.length;
    },
    [ds, audit],
  );

  // ----- Actions -----
  const addWorkItem = useCallback(
    async (input: NewWork) => {
      if (!account || !subject) throw new Error("ไม่พบข้อมูลผู้ใช้");
      const db = firestore();
      const id = newId("W");
      const { link, ...rest } = input;
      const work: WorkItem = {
        id,
        employeeId: subject.id,
        teamId: subject.teamId,
        links: link ? [link] : [],
        createdAt: new Date().toISOString(),
        createdBy: account.uid,
        ...rest,
      };
      aiAttempted.current.add(id);
      await setDoc(doc(db, COL.workItems, id), work);
      await audit({ action: "เพิ่มงาน", target: work.title, detail: "บันทึกงานใหม่", result: "info", employeeId: subject.id });
      await runAnalysis([work]);
      return id;
    },
    [account, subject, audit, runAnalysis],
  );

  const updateWorkStatus = useCallback(
    async (workId: string, status: WorkItem["status"]) => {
      const w = ds.workItems.find((x) => x.id === workId);
      await updateDoc(doc(firestore(), COL.workItems, workId), { status });
      await audit({ action: "อัปเดตสถานะงาน", target: w?.title ?? workId, detail: `สถานะใหม่: ${status}`, result: "info", employeeId: w?.employeeId ?? null });
    },
    [ds.workItems, audit],
  );

  const addEvidence = useCallback(
    async (input: NewEvidence) => {
      const w = ds.workItems.find((x) => x.id === input.workItemId);
      if (!w) throw new Error("ไม่พบงานที่เชื่อมโยง");
      const id = newId("EV");
      const { submit, ...rest } = input;
      const ev: Evidence = {
        id,
        employeeId: w.employeeId,
        teamId: w.teamId,
        projectId: w.projectId,
        status: submit ? "pending" : "draft",
        reviewerId: null,
        reviewedAt: null,
        reviewNote: "",
        createdAt: new Date().toISOString(),
        ...rest,
      };
      await setDoc(doc(firestore(), COL.evidence, id), ev);
      await audit({ action: submit ? "แนบ Evidence และส่งขอรับรอง" : "แนบ Evidence", target: ev.title, detail: `เชื่อมกับงาน: ${w.title}`, result: "info", employeeId: w.employeeId });
    },
    [ds.workItems, audit],
  );

  const submitEvidence = useCallback(
    async (evidenceId: string) => {
      const ev = ds.evidence.find((e) => e.id === evidenceId);
      await updateDoc(doc(firestore(), COL.evidence, evidenceId), { status: "pending" });
      await audit({ action: "ส่ง Evidence ขอรับรอง", target: ev?.title ?? evidenceId, detail: "สถานะ: ร่าง → รอรับรอง", result: "info", employeeId: ev?.employeeId ?? null });
    },
    [ds.evidence, audit],
  );

  const reviewEvidence = useCallback(
    async (evidenceId: string, approve: boolean, note: string) => {
      const ev = ds.evidence.find((e) => e.id === evidenceId);
      await updateDoc(doc(firestore(), COL.evidence, evidenceId), {
        status: approve ? "approved" : "rejected",
        reviewerId: account?.employeeId ?? null,
        reviewedAt: new Date().toISOString(),
        reviewNote: note,
      });
      await audit({ action: approve ? "รับรอง Evidence" : "ไม่รับรอง Evidence", target: ev?.title ?? evidenceId, detail: `สถานะ: รอรับรอง → ${approve ? "รับรองแล้ว" : "ไม่รับรอง"}${note ? ` · หมายเหตุ: ${note}` : ""}`, result: approve ? "approved" : "rejected", employeeId: ev?.employeeId ?? null });
    },
    [ds.evidence, account, audit],
  );

  const reviewAnalysis = useCallback(
    async (analysisId: string, status: ReviewStatus, note: string, outOfJd?: boolean) => {
      const a = ds.aiAnalyses.find((x) => x.id === analysisId);
      const w = ds.workItems.find((x) => x.id === a?.workItemId);
      const patch: Record<string, unknown> = { reviewStatus: status, reviewNote: note, reviewedBy: account?.employeeId ?? null, reviewedAt: new Date().toISOString() };
      if (typeof outOfJd === "boolean") {
        patch.isOutOfJd = outOfJd;
        if (a && a.aiIsOutOfJd === undefined) patch.aiIsOutOfJd = a.isOutOfJd;
      }
      await updateDoc(doc(firestore(), COL.aiAnalyses, analysisId), patch);
      const label = status === "accepted" ? "ยอมรับผล AI" : status === "rejected" ? "ปฏิเสธผล AI" : "แก้ไขผล AI";
      await audit({
        action: label,
        target: w?.title ?? analysisId,
        detail: `${typeof outOfJd === "boolean" ? `จัดเป็น${outOfJd ? "งานนอก JD" : "งานตาม JD"} · ` : ""}${note || "-"}`,
        result: status === "accepted" ? "approved" : status === "rejected" ? "rejected" : "edited",
        employeeId: a?.employeeId ?? null,
        modelVersion: a?.modelVersion ?? null,
      });
    },
    [ds.aiAnalyses, ds.workItems, account, audit],
  );

  const setTargetPosition = useCallback(
    async (positionId: string) => {
      if (!subject) return;
      await updateDoc(doc(firestore(), COL.employees, subject.id), { targetPositionId: positionId });
      const p = ds.positions.find((x) => x.id === positionId);
      await audit({ action: "เลือกตำแหน่งเป้าหมาย", target: p?.title ?? positionId, detail: `บุคลากร: ${subject.name}`, result: "info", employeeId: subject.id });
    },
    [subject, ds.positions, audit],
  );

  const planFor = useCallback(
    (employeeId: string, positionId: string) =>
      ds.developmentPlans.find((p) => p.employeeId === employeeId && p.targetPositionId === positionId),
    [ds.developmentPlans],
  );

  const decideRecommendation = useCallback(
    async (recId: string, accept: boolean) => {
      const r = ds.recommendations.find((x) => x.id === recId) as Recommendation | undefined;
      if (!r) return;
      const db = firestore();
      const batch = writeBatch(db);
      batch.update(doc(db, COL.recommendations, recId), { status: accept ? "accepted" : "rejected", decidedAt: new Date().toISOString() });
      if (accept) {
        const existing = planFor(r.employeeId, r.targetPositionId);
        const item: PlanItem = { recommendationId: r.id, title: r.title, competencyId: r.competencyIds[0], targetLevel: r.competencyIds[0] === "C-LEAD" ? 2 : 3, dueDate: "2027-06-30", progress: 0 };
        if (existing) {
          if (!existing.items.some((i) => i.recommendationId === r.id))
            batch.update(doc(db, COL.developmentPlans, existing.id), { items: [...existing.items, item], status: existing.status === "approved" ? "draft" : existing.status, updatedAt: new Date().toISOString() });
        } else {
          const pos = ds.positions.find((p) => p.id === r.targetPositionId);
          const id = newId("PLAN");
          const plan: DevelopmentPlan = { id, employeeId: r.employeeId, teamId: r.teamId, targetPositionId: r.targetPositionId, goal: `พัฒนาความพร้อมสู่ตำแหน่ง ${pos?.title ?? ""} ด้วยงานจริง`, items: [item], targetDate: "2027-06-30", status: "draft", managerNote: "", approvedBy: null, updatedAt: new Date().toISOString() };
          batch.set(doc(db, COL.developmentPlans, id), plan);
        }
      }
      await batch.commit();
      await audit({ action: accept ? "ยอมรับคำแนะนำงานพัฒนา" : "ปฏิเสธคำแนะนำงานพัฒนา", target: r.title, detail: accept ? "เพิ่มเข้าแผนพัฒนา (ร่าง)" : "ไม่นำเข้าแผนพัฒนา", result: accept ? "approved" : "rejected", employeeId: r.employeeId, modelVersion: r.modelVersion });
    },
    [ds.recommendations, ds.positions, planFor, audit],
  );

  const savePlan = useCallback(
    async (plan: Partial<DevelopmentPlan> & { items: PlanItem[] }) => {
      if (!subject) return;
      const db = firestore();
      const id = plan.id ?? newId("PLAN");
      const base = ds.developmentPlans.find((p) => p.id === id);
      const next: DevelopmentPlan = {
        id,
        employeeId: subject.id,
        teamId: subject.teamId,
        targetPositionId: plan.targetPositionId ?? base?.targetPositionId ?? subject.targetPositionId ?? "",
        goal: plan.goal ?? base?.goal ?? "",
        items: plan.items,
        targetDate: plan.targetDate ?? base?.targetDate ?? "2027-06-30",
        status: base?.status === "approved" ? "draft" : base?.status ?? "draft",
        managerNote: base?.managerNote ?? "",
        approvedBy: base?.approvedBy ?? null,
        updatedAt: new Date().toISOString(),
      };
      await setDoc(doc(db, COL.developmentPlans, id), next);
      await audit({ action: "แก้ไขแผนพัฒนา", target: next.goal, detail: `${next.items.length} รายการ`, result: "edited", employeeId: subject.id });
    },
    [subject, ds.developmentPlans, audit],
  );

  const submitPlan = useCallback(
    async (planId: string) => {
      const p = ds.developmentPlans.find((x) => x.id === planId);
      await updateDoc(doc(firestore(), COL.developmentPlans, planId), { status: "submitted", updatedAt: new Date().toISOString() });
      await audit({ action: "ส่งแผนพัฒนาให้หัวหน้ารับรอง", target: p?.goal ?? planId, detail: "สถานะ: ร่าง → รอรับรอง", result: "info", employeeId: p?.employeeId ?? null });
    },
    [ds.developmentPlans, audit],
  );

  const reviewPlan = useCallback(
    async (planId: string, approve: boolean, note: string) => {
      const p = ds.developmentPlans.find((x) => x.id === planId);
      await updateDoc(doc(firestore(), COL.developmentPlans, planId), { status: approve ? "approved" : "returned", managerNote: note, approvedBy: approve ? account?.employeeId ?? null : null, updatedAt: new Date().toISOString() });
      await audit({ action: approve ? "รับรองแผนพัฒนา" : "ส่งแผนพัฒนากลับให้แก้ไข", target: p?.goal ?? planId, detail: note || "-", result: approve ? "approved" : "rejected", employeeId: p?.employeeId ?? null });
    },
    [ds.developmentPlans, account, audit],
  );

  // ----- JD (FR-002) และ Project (FR-007): หัวหน้างานเป็นผู้แก้ไข -----
  const activateJd = useCallback(
    async (jdId: string) => {
      const jd = ds.jobDescriptions.find((j) => j.id === jdId);
      if (!jd) return;
      const db = firestore();
      const batch = writeBatch(db);
      // BR-001: ตำแหน่งหนึ่งใช้ JD ได้ครั้งละ 1 Version
      ds.jobDescriptions
        .filter((j) => j.positionId === jd.positionId)
        .forEach((j) => batch.update(doc(db, COL.jobDescriptions, j.id), { active: j.id === jdId }));
      await batch.commit();
      const pos = ds.positions.find((p) => p.id === jd.positionId)?.title ?? jd.positionId;
      await audit({ action: "เปิดใช้ JD Version ใหม่", target: `JD ${pos} v${jd.version}`, detail: "AI จะใช้ Version นี้ในการวิเคราะห์งานครั้งถัดไป", result: "edited", employeeId: null });
    },
    [ds.jobDescriptions, ds.positions, audit],
  );

  const saveJd = useCallback(
    async (jd: JobDescription, opts?: { activate?: boolean; isNew?: boolean }) => {
      if (!isManager) throw new Error("เฉพาะหัวหน้างานเท่านั้นที่แก้ไข JD ได้");
      await setDoc(doc(firestore(), COL.jobDescriptions, jd.id), { ...jd, active: false });
      const pos = ds.positions.find((p) => p.id === jd.positionId)?.title ?? jd.positionId;
      await audit({
        action: opts?.isNew ? "สร้าง JD Version ใหม่" : "แก้ไข JD",
        target: `JD ${pos} v${jd.version}`,
        detail: `หน้าที่ ${jd.responsibilities.length} ข้อ · Competency ${jd.competencies.length} รายการ`,
        result: "edited",
        employeeId: null,
      });
      if (opts?.activate) {
        const db = firestore();
        const batch = writeBatch(db);
        ds.jobDescriptions
          .filter((j) => j.positionId === jd.positionId && j.id !== jd.id)
          .forEach((j) => batch.update(doc(db, COL.jobDescriptions, j.id), { active: false }));
        batch.update(doc(db, COL.jobDescriptions, jd.id), { active: true });
        await batch.commit();
        await audit({ action: "เปิดใช้ JD Version ใหม่", target: `JD ${pos} v${jd.version}`, detail: "AI จะใช้ Version นี้ในการวิเคราะห์งานครั้งถัดไป", result: "edited", employeeId: null });
      }
    },
    [isManager, ds.jobDescriptions, ds.positions, audit],
  );

  const saveProject = useCallback(
    async (project: Project, isNew: boolean) => {
      if (!isManager) throw new Error("เฉพาะหัวหน้างานเท่านั้นที่แก้ไข Project ได้");
      await setDoc(doc(firestore(), COL.projects, project.id), project);
      await audit({
        action: isNew ? "สร้าง Project" : "แก้ไข Project",
        target: project.name,
        detail: `สถานะ: ${project.status} · ความคืบหน้า ${project.progress}% · Milestone ${project.milestones.length} รายการ`,
        result: isNew ? "info" : "edited",
        employeeId: null,
      });
    },
    [isManager, audit],
  );

  const resetDemo = useCallback(async () => {
    const db = firestore();
    // ลบเอกสารที่ผู้ใช้สร้างเพิ่ม (ที่มองเห็นตามสิทธิ์) ยกเว้น Audit Log ซึ่งเก็บถาวร
    // ผลวิเคราะห์ AI ของงานตั้งต้นเก็บไว้ (ไม่ต้องเรียก AI ซ้ำ) แต่คืนสถานะการตรวจสอบเป็น "รอตรวจ"
    for (const name of SCOPED_COLLECTIONS) {
      if (name === COL.auditLogs || name === COL.aiAnalyses || name === COL.recommendations) continue;
      const ids = (ds[name] as { id: string }[]).map((d) => d.id);
      const keep = seedIds(name);
      await deleteDocs(db, name, ids.filter((id) => !keep.has(id)));
    }
    const seedWorks = seedIds(COL.workItems);
    await deleteDocs(db, COL.aiAnalyses, ds.aiAnalyses.filter((a) => !seedWorks.has(a.workItemId)).map((a) => a.id));
    const restore = writeBatch(db);
    ds.aiAnalyses
      .filter((a) => seedWorks.has(a.workItemId) && (a.reviewStatus !== "pending" || !!a.aiOriginal || (a.aiIsOutOfJd !== undefined && a.aiIsOutOfJd !== a.isOutOfJd)))
      .forEach((a) =>
        a.aiOriginal
          ? // ผลที่คนกำหนดเองแทน AI → คืนผลเดิมของ AI ทั้งชุด
            restore.set(doc(db, COL.aiAnalyses, a.id), { ...a.aiOriginal, reviewStatus: "pending", reviewNote: "", reviewedBy: null, reviewedAt: null })
          : restore.update(doc(db, COL.aiAnalyses, a.id), { reviewStatus: "pending", reviewNote: "", reviewedBy: null, reviewedAt: null, isOutOfJd: a.aiIsOutOfJd ?? a.isOutOfJd }),
      );
    // คำแนะนำของ AI เก็บไว้เช่นกัน (Demo ได้ผลเดิมทุกครั้ง) แต่คืนสถานะเป็น "แนะนำ"
    ds.recommendations
      .filter((r) => r.modelVersion !== FALLBACK_MODEL_VERSION && r.status !== "suggested")
      .forEach((r) => restore.update(doc(db, COL.recommendations, r.id), { status: "suggested", decidedAt: null }));
    // คำแนะนำตามกฎ (ไม่ใช้ AI) ที่เพิ่มระหว่างใช้งาน — ลบทิ้ง สร้างใหม่ได้ทุกเมื่อ
    ds.recommendations.filter((r) => r.modelVersion === FALLBACK_MODEL_VERSION).forEach((r) => restore.delete(doc(db, COL.recommendations, r.id)));
    await restore.commit();
    // JD Version และ Project ที่สร้างเพิ่มระหว่าง Demo
    for (const name of [COL.jobDescriptions, COL.projects] as const) {
      const keep = seedIds(name);
      await deleteDocs(db, name, (ds[name] as { id: string }[]).map((d) => d.id).filter((id) => !keep.has(id)));
    }
    await writeSeed(db, { includeAudit: false });
    await audit({ action: "Reset ข้อมูลตั้งต้น", target: "ข้อมูลทั้งหมด", detail: `คืนค่าข้อมูลตั้งต้นโดย ${user?.email ?? ""}`, result: "info", employeeId: null });
  }, [ds, audit, user]);

  const value = useMemo<DataValue>(
    () => ({
      ds,
      loading,
      error,
      me,
      subject,
      setSubjectId,
      isManager,
      isOwnView: !!subject && subject.id === me?.id,
      addWorkItem,
      updateWorkStatus,
      addEvidence,
      submitEvidence,
      reviewEvidence,
      reviewAnalysis,
      setTargetPosition,
      decideRecommendation,
      savePlan,
      submitPlan,
      reviewPlan,
      resetDemo,
      saveJd,
      activateJd,
      saveProject,
      saveManualMapping,
      addRuleRecommendations,
      aiStatus,
      aiJob,
      dismissAiJob,
      reanalyzeWorks,
      generateRecommendations,
    }),
    [ds, loading, error, me, subject, setSubjectId, isManager, addWorkItem, updateWorkStatus, addEvidence, submitEvidence, reviewEvidence, reviewAnalysis, setTargetPosition, decideRecommendation, savePlan, submitPlan, reviewPlan, resetDemo, saveJd, activateJd, saveProject, saveManualMapping, addRuleRecommendations, aiStatus, aiJob, dismissAiJob, reanalyzeWorks, generateRecommendations],
  );

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData() {
  const v = useContext(DataCtx);
  if (!v) throw new Error("useData must be used within DataProvider");
  return v;
}
