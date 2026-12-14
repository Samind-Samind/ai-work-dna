"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { collection, doc, onSnapshot, query, setDoc, updateDoc, where, writeBatch } from "firebase/firestore";
import { firestore } from "@/lib/firebase";
import { COL, REFERENCE_COLLECTIONS, SCOPED_COLLECTIONS, deleteDocs, newId, seedIds, writeSeed } from "@/lib/db";
import { analyzeWorkItem } from "@/lib/aiService";
import type { Dataset } from "@/lib/analysis";
import { useAuth } from "./AuthContext";
import type {
  AuditLog,
  DevelopmentPlan,
  Employee,
  Evidence,
  PlanItem,
  Recommendation,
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
}

const DataCtx = createContext<DataValue | null>(null);
const SUBJECT_KEY = "workdna.subject";

export function DataProvider({ children }: { children: ReactNode }) {
  const { account, user } = useAuth();
  const [ds, setDs] = useState<Dataset>(EMPTY);
  const [loaded, setLoaded] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [subjectId, setSubjectIdState] = useState<string | null>(null);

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
      await setDoc(doc(db, COL.workItems, id), work);
      const analysis = await analyzeWorkItem(ds, work);
      await setDoc(doc(db, COL.aiAnalyses, analysis.id), analysis);
      await audit({ action: "เพิ่มงาน", target: work.title, detail: "บันทึกงานใหม่", result: "info", employeeId: subject.id });
      await audit({ action: "AI วิเคราะห์งาน", target: work.title, detail: analysis.found, result: "info", employeeId: subject.id, modelVersion: analysis.modelVersion });
      return id;
    },
    [account, subject, ds, audit],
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
      if (typeof outOfJd === "boolean") patch.isOutOfJd = outOfJd;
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

  const resetDemo = useCallback(async () => {
    const db = firestore();
    // ลบเอกสารที่ผู้ใช้สร้างเพิ่ม (ที่มองเห็นตามสิทธิ์) ยกเว้น Audit Log ซึ่งเก็บถาวร
    for (const name of SCOPED_COLLECTIONS) {
      if (name === COL.auditLogs) continue;
      const ids = (ds[name] as { id: string }[]).map((d) => d.id);
      const keep = seedIds(name);
      await deleteDocs(db, name, ids.filter((id) => !keep.has(id)));
    }
    await writeSeed(db, { includeAudit: false });
    await audit({ action: "Reset Demo", target: "ข้อมูลทั้งหมด", detail: `คืนค่าข้อมูลตั้งต้นโดย ${user?.email ?? ""}`, result: "info", employeeId: null });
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
    }),
    [ds, loading, error, me, subject, setSubjectId, isManager, addWorkItem, updateWorkStatus, addEvidence, submitEvidence, reviewEvidence, reviewAnalysis, setTargetPosition, decideRecommendation, savePlan, submitPlan, reviewPlan, resetDemo],
  );

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

export function useData() {
  const v = useContext(DataCtx);
  if (!v) throw new Error("useData must be used within DataProvider");
  return v;
}
