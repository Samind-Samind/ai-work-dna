// Firestore access helpers: collection names, seed and reset
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  setDoc,
  writeBatch,
  type Firestore,
} from "firebase/firestore";
import { SEED_VERSION, seedCollections, type SeedCollectionName } from "@/data/seedData";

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

export async function isSeeded(db: Firestore): Promise<boolean> {
  const snap = await getDoc(doc(db, COL.meta, META_DOC));
  return snap.exists() && snap.data()?.version === SEED_VERSION;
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

export function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
}

export { collection, deleteDoc, doc };
