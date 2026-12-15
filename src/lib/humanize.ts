// แปลงรหัสภายในเป็นชื่อที่อ่านเข้าใจ — ใช้ทั้งฝั่ง server (ก่อนบันทึกผล AI) และฝั่ง browser (ตอนแสดงผลที่บันทึกไว้ก่อนหน้า)
import type { Competency, JobDescription, Position, Project } from "@/types";

/**
 * แทนรหัสภายใน (เช่น C-REQ, PRJ-03, P-SBA) ด้วยชื่อที่อ่านเข้าใจ ในข้อความที่ผู้ใช้อ่าน
 * รหัสหน้าที่ใน JD (เช่น BA-R5) ไม่อยู่ใน dict จึงคงไว้ตามเดิม
 */
export function humanize(text: string, dict: Record<string, string>): string {
  let out = text;
  for (const [code, name] of Object.entries(dict).sort((a, b) => b[0].length - a[0].length)) {
    if (!/^[A-Za-z0-9-]+$/.test(code)) continue;
    const c = code.replace(/-/g, "\\-"); // รหัสมีแต่ตัวอักษร ตัวเลข และ "-" จึงใช้ใน RegExp ได้ปลอดภัย
    out = out
      .split(`${code} ${name}`).join(name) // "C-REQ Requirement Analysis"
      .split(`${code}: ${name}`).join(name)
      .replace(new RegExp(`\\s*\\(\\s*${c}\\s*\\)`, "g"), "") // "โครงการ e-Document (PRJ-03)" — ข้อความหน้าวงเล็บระบุชื่ออยู่แล้ว
      .replace(new RegExp(`(?<![A-Za-z0-9-])${c}(?![A-Za-z0-9-])`, "g"), name);
  }
  return out.replace(/\bJD\s+JD\s+/g, "JD ");
}

/** พจนานุกรมรหัส → ชื่อ จากข้อมูลอ้างอิงใน Firestore */
export function codeDictionary(ds: { competencies: Competency[]; positions: Position[]; projects: Project[]; jobDescriptions: JobDescription[] }): Record<string, string> {
  const pos = (id: string) => ds.positions.find((p) => p.id === id)?.title ?? id;
  return Object.fromEntries([
    ...ds.competencies.map((c) => [c.id, c.name]),
    ...ds.positions.map((p) => [p.id, p.title]),
    ...ds.projects.map((p) => [p.id, p.name]),
    ...ds.jobDescriptions.map((j) => [j.id, `JD ${pos(j.positionId)}`]),
  ]);
}
