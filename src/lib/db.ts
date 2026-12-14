// Firestore access helpers: collection names, seed and reset
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  setDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { SEED_VERSION, expectedAnalyses, expectedRecommendations, seedCollections, type SeedCollectionName } from "@/data/seedData";

export const COL = {
  users: "users",
  meta: "meta",
  competencies: "competencies",
  positions: "positions",
  jobDescriptions: "jobDescriptions",
  careerPaths: "careerPaths",
  employees: "employees",
  projects: "projects",
  workItems: "workItems",
  aiAnalyses: "aiAnalyses",
  evidence: "evidence",
  recommendations: "recommendations",
  developmentPlans: "developmentPlans",
  auditLogs: "auditLogs",
} as const;

/** Collections ที่มีข้อมูลส่วนบุคคล — อ่านได้ตามสิทธิ์ (BR-012) */
export const SCOPED_COLLECTIONS = [
  COL.workItems,
  COL.aiAnalyses,
  COL.evidence,
  COL.recommendations,
  COL.developmentPlans,
  COL.auditLogs,
] as const;

/** Collections อ้างอิงที่ผู้ใช้ที่เข้าสู่ระบบอ่านได้ทุกคน */
export const REFERENCE_COLLECTIONS = [
  COL.competencies,
  COL.positions,
  COL.jobDescriptions,
  COL.careerPaths,
  COL.employees,
  COL.projects,
] as const;

const META_DOC = "seed";

/** none = ยังไม่เคย seed, outdated = seed รุ่นเก่า, current = เป็นรุ่นปัจจุบันแล้ว */
export async function seedState(db: Firestore): Promise<"none" | "outdated" | "current"> {
  const snap = await getDoc(doc(db, COL.meta, META_DOC));
  if (!snap.exists()) return "none";
  return snap.data()?.version === SEED_VERSION ? "current" : "outdated";
}

/**
 * เตรียมข้อมูลตั้งต้น: seed ครั้งแรก หรืออัปเกรดจากรุ่นเก่า
 * seed-v1 เคยเก็บผล AI สำเร็จรูปไว้ใน Firestore — ลบออกเพื่อให้ AI จริงวิเคราะห์ใหม่
 */
export async function ensureSeed(db: Firestore) {
  const state = await seedState(db);
  if (state === "current") return;
  if (state === "outdated") {
    await deleteDocs(db, COL.aiAnalyses, expectedAnalyses.map((a) => a.id));
    await deleteDocs(db, COL.recommendations, expectedRecommendations.map((r) => r.id));
  }
  // Audit Log แก้ไขไม่ได้ (append-only) จึงเขียน log ตั้งต้นเฉพาะการ seed ครั้งแรก
  await writeSeed(db, { includeAudit: state === "none" });
}

/** เขียน seed ทั้งหมดลง Firestore (ทับเอกสารเดิมที่มี id เดียวกัน) */
export async function writeSeed(db: Firestore, opts: { includeAudit: boolean }) {
  const ops: { col: string; id: string; data: object }[] = [];
  (Object.keys(seedCollections) as SeedCollectionName[]).forEach((name) => {
    if (name === "auditLogs" && !opts.includeAudit) return;
    (seedCollections[name] as readonly { id: string }[]).forEach((d) => ops.push({ col: name, id: d.id, data: d }));
  });
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db);
    ops.slice(i, i + 400).forEach((o) => batch.set(doc(db, o.col, o.id), o.data));
    await batch.commit();
  }
  await setDoc(doc(db, COL.meta, META_DOC), { version: SEED_VERSION, seededAt: new Date().toISOString() });
}

/** id ของเอกสาร seed ต่อ collection — ใช้ตอน Reset เพื่อลบเอกสารที่ผู้ใช้สร้างเพิ่ม */
export function seedIds(name: string): Set<string> {
  const list = (seedCollections as Record<string, readonly { id: string }[]>)[name] ?? [];
  return new Set(list.map((d) => d.id));
}

export async function deleteDocs(db: Firestore, col: string, ids: string[]) {
  for (let i = 0; i < ids.length; i += 400) {
    const batch = writeBatch(db);
    ids.slice(i, i + 400).forEach((id) => batch.delete(doc(db, col, id)));
    await batch.commit();
  }
}

const CLAIM_MS = 90 * 1000;

/**
 * จองงานที่จะส่งให้ AI วิเคราะห์ (กันหลายหน้าต่าง/หลายผู้ใช้เรียก AI ซ้ำงานเดียวกันพร้อมกัน)
 * คืนเฉพาะ id ที่จองสำเร็จ — การจองหมดอายุใน 90 วินาที (กรณีหน้าต่างถูกปิดกลางคัน)
 * force = ผู้ใช้กดวิเคราะห์ใหม่เอง: จองทับได้เสมอ
 */
export async function claimAiWork(db: Firestore, ids: string[], force = false): Promise<string[]> {
  if (!ids.length) return [];
  try {
    return await runTransaction(db, async (tx) => {
      const ref = doc(db, COL.meta, "aiClaims");
      const snap = await tx.get(ref);
      const now = Date.now();
      const claims = Object.fromEntries(
        Object.entries((snap.data()?.claims ?? {}) as Record<string, number>).filter(([, t]) => now - t < CLAIM_MS),
      );
      const mine = force ? ids : ids.filter((id) => !claims[id]);
      mine.forEach((id) => (claims[id] = now));
      tx.set(ref, { claims });
      return mine;
    });
  } catch {
    return ids; // จองไม่ได้ (เช่น เครือข่ายขัดข้อง) — ทำงานต่อได้ ผลลัพธ์ใช้ id เดิมจึงไม่ซ้ำซ้อน
  }
}

/** ปลดการจองเมื่อวิเคราะห์เสร็จ (สำเร็จหรือไม่ก็ตาม) */
export async function releaseAiWork(db: Firestore, ids: string[]) {
  if (!ids.length) return;
  try {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, COL.meta, "aiClaims");
      const snap = await tx.get(ref);
      const claims = { ...((snap.data()?.claims ?? {}) as Record<string, number>) };
      ids.forEach((id) => delete claims[id]);
      tx.set(ref, { claims });
    });
  } catch {
    /* หมดอายุเองใน 90 วินาที */
  }
}

export function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
}

export { collection, deleteDoc, doc };
