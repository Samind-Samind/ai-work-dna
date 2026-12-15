import type { EvidenceStatus, PlanStatus, ProjectStatus, ReviewStatus, WorkStatus, WorkType } from "@/types";

const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** 2026-03-12 → 12 มี.ค. 69 */
export function thDate(iso: string | null | undefined): string {
  if (!iso) return "-";
  const d = new Date(iso.length === 10 ? iso + "T00:00:00" : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getDate()} ${TH_MONTHS[d.getMonth()]} ${String((d.getFullYear() + 543) % 100).padStart(2, "0")}`;
}

export function thDateTime(iso: string): string {
  const d = new Date(iso);
  return `${thDate(iso)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} น.`;
}

export const WORK_STATUS: Record<WorkStatus, string> = { done: "เสร็จแล้ว", in_progress: "กำลังดำเนินการ", not_started: "ยังไม่เริ่ม" };
export const PROJECT_STATUS: Record<ProjectStatus, string> = { planning: "วางแผน", in_progress: "กำลังดำเนินการ", completed: "เสร็จสิ้น" };
export const WORK_TYPE: Record<WorkType, string> = { planned: "งานตามแผน", urgent: "งานแทรก / งานด่วน", additional: "งานเพิ่มเติม" };
export const EVIDENCE_STATUS: Record<EvidenceStatus, string> = { draft: "ร่าง", pending: "รอรับรอง", approved: "รับรองแล้ว", rejected: "ไม่รับรอง" };
export const REVIEW_STATUS: Record<ReviewStatus, string> = { pending: "รอตรวจสอบ", accepted: "ยอมรับแล้ว", edited: "แก้ไขแล้ว", rejected: "ปฏิเสธแล้ว" };
export const PLAN_STATUS: Record<PlanStatus, string> = { draft: "ร่าง", submitted: "รอหัวหน้ารับรอง", approved: "หัวหน้ารับรองแล้ว", returned: "ส่งกลับให้แก้ไข" };

export const EVIDENCE_TYPES = [
  "Requirement",
  "Process Flow",
  "Wireframe",
  "Prototype",
  "Test Case",
  "UAT",
  "Report",
  "Meeting Minutes",
  "Project Plan",
  "Risk Register",
  "Training Material",
  "Source Code",
  "อื่น ๆ",
];

/** สีของกราฟ (ผ่าน validator: lightness, CVD, contrast) */
export const CHART = { planned: "#2563EB", urgent: "#D97706", additional: "#0D9488" };
