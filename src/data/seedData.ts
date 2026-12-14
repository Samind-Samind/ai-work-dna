// =====================================================================
// AI WorkDNA — Seed data สำหรับ Demo (AI Innovation Challenge 2026)
// ผลวิเคราะห์ AI ทั้งหมดในไฟล์นี้เป็นผลที่เตรียมไว้ล่วงหน้า (modelVersion: "seed-v1")
// ตัวเลขสรุป (% งานนอก JD, Career Readiness, Gap) คำนวณจากข้อมูลเหล่านี้ใน src/lib/analysis.ts
// =====================================================================
import type {
  AuditLog,
  CareerPath,
  Competency,
  CompetencyMapping,
  DevelopmentPlan,
  Employee,
  Evidence,
  JobDescription,
  Position,
  Project,
  Recommendation,
  RelatedPosition,
  WorkAnalysis,
  WorkItem,
} from "@/types";

export const SEED_VERSION = "seed-v2";
/** รุ่นของ "ผลที่คาดหวัง" ที่ผู้ออกแบบ Demo เตรียมไว้ — ใช้ประเมินความแม่นยำของ AI เท่านั้น ไม่ได้บันทึกลง Firestore */
export const EXPECTED_VERSION = "expected-v1";
export const DEMO_TEAM_ID = "T-IT01";

/** ช่วงเวลาวิเคราะห์ "รอบ 12 เดือน" — กำหนดตายตัวเพื่อให้ Demo ได้ผลเหมือนเดิมทุกครั้ง */
export const ANALYSIS_PERIOD = {
  start: "2026-01-01",
  end: "2026-12-31",
  label: "รอบ 12 เดือน (ม.ค. – ธ.ค. 2569)",
};

// ---------------------------------------------------------------------
// Competencies (FR-003)
// ---------------------------------------------------------------------
const LV = (a: string, b: string, c: string, d: string, e: string) => [a, b, c, d, e];

export const competencies: Competency[] = [
  {
    id: "C-REQ",
    name: "Requirement Analysis",
    nameTh: "การวิเคราะห์ความต้องการ",
    description: "รวบรวม วิเคราะห์ และจัดทำเอกสารความต้องการทางธุรกิจและระบบ",
    levels: LV("เข้าใจและจดบันทึกความต้องการได้", "จัดทำเอกสาร Requirement ได้ภายใต้คำแนะนำ", "วิเคราะห์และจัดทำ Requirement ได้ด้วยตนเอง", "จัดทำ BRD ระดับโครงการและจัดการ Requirement ที่ซับซ้อน", "กำหนดแนวทางการวิเคราะห์ระดับองค์กร"),
    indicators: ["มีเอกสาร Requirement / BRD", "Requirement ผ่านการยืนยันจากผู้ใช้"],
    evidenceExamples: ["Requirement", "BRD", "Functional Spec"],
  },
  {
    id: "C-PROC",
    name: "Process Analysis & Improvement",
    nameTh: "การวิเคราะห์และปรับปรุงกระบวนการ",
    description: "วิเคราะห์กระบวนการทำงานปัจจุบัน (As-Is) และออกแบบกระบวนการใหม่ (To-Be)",
    levels: LV("อ่านและเข้าใจ Process Flow", "เขียน Process Flow ตามที่ได้รับมอบหมาย", "วิเคราะห์และปรับปรุงกระบวนการระดับฝ่าย", "ออกแบบกระบวนการ To-Be ข้ามหลายฝ่าย", "วางกรอบการปรับปรุงกระบวนการระดับองค์กร"),
    indicators: ["มี Process Flow As-Is / To-Be", "กระบวนการใหม่ถูกนำไปใช้จริง"],
    evidenceExamples: ["Process Flow", "As-Is / To-Be Diagram"],
  },
  {
    id: "C-STAKE",
    name: "Stakeholder Communication",
    nameTh: "การสื่อสารและประสานงานผู้มีส่วนได้ส่วนเสีย",
    description: "สื่อสาร ประสานงาน และบริหารความคาดหวังของผู้ใช้และทีมงาน",
    levels: LV("สื่อสารข้อมูลพื้นฐานได้", "ประสานงานภายในทีม", "จัดประชุมและสรุปผลกับผู้ใช้ได้", "ประสานงานข้ามหลายฝ่ายและบริหารความคาดหวังได้", "เป็นตัวแทนองค์กรในการเจรจาระดับสูง"),
    indicators: ["มีบันทึกการประชุม", "ได้รับการยืนยันจากผู้ใช้หลายฝ่าย"],
    evidenceExamples: ["Meeting Minutes", "Sign-off"],
  },
  {
    id: "C-UX",
    name: "UX/UI Design",
    nameTh: "การออกแบบประสบการณ์และส่วนติดต่อผู้ใช้",
    description: "ออกแบบหน้าจอ Wireframe และ Prototype ที่ตอบโจทย์ผู้ใช้",
    levels: LV("เข้าใจหลักการ UX เบื้องต้น", "ร่าง Wireframe อย่างง่าย", "ออกแบบ Wireframe / Prototype ที่ใช้งานได้จริง", "ออกแบบประสบการณ์ผู้ใช้ทั้งระบบและทดสอบกับผู้ใช้", "กำหนดแนวทาง UX ขององค์กร"),
    indicators: ["มี Wireframe / Prototype", "ผู้ใช้ทดสอบและให้ Feedback"],
    evidenceExamples: ["Wireframe", "Figma Prototype"],
  },
  {
    id: "C-VIS",
    name: "Visual Design & Design System",
    nameTh: "การออกแบบ Visual และ Design System",
    description: "ออกแบบ Visual, Style Guide และ Design System",
    levels: LV("ใช้ Style Guide ที่มีอยู่", "ปรับแต่ง Visual ตาม Guideline", "ออกแบบ Visual ใหม่ได้", "สร้างและดูแล Design System", "กำหนดทิศทาง Brand Experience"),
    indicators: ["มี Style Guide / Component Library"],
    evidenceExamples: ["Design System", "Style Guide"],
  },
  {
    id: "C-TEST",
    name: "Testing & UAT",
    nameTh: "การทดสอบและ UAT",
    description: "วางแผนและดำเนินการทดสอบระบบ รวมถึงการทดสอบโดยผู้ใช้ (UAT)",
    levels: LV("ทดสอบตามขั้นตอนที่กำหนด", "เขียน Test Case ได้", "วางแผนและดำเนิน UAT ได้", "บริหารการทดสอบทั้งโครงการและกำหนดเกณฑ์คุณภาพ", "กำหนดมาตรฐานการทดสอบขององค์กร"),
    indicators: ["มี Test Case / UAT Report", "ผู้ใช้ Sign-off ผล UAT"],
    evidenceExamples: ["Test Case", "UAT Report"],
  },
  {
    id: "C-DATA",
    name: "Data Analysis & Reporting",
    nameTh: "การวิเคราะห์ข้อมูลและจัดทำรายงาน",
    description: "วิเคราะห์ข้อมูลและสื่อสารผลด้วยรายงานหรือ Dashboard",
    levels: LV("รวบรวมข้อมูลได้", "จัดทำรายงานสรุปได้", "สร้าง Dashboard และวิเคราะห์เชิงลึก", "ใช้ข้อมูลกำหนดข้อเสนอเชิงกลยุทธ์", "กำหนดแนวทางการใช้ข้อมูลขององค์กร"),
    indicators: ["มีรายงาน / Dashboard ที่ถูกใช้งาน"],
    evidenceExamples: ["Report", "Dashboard"],
  },
  {
    id: "C-PM",
    name: "Project Management",
    nameTh: "การบริหารโครงการ",
    description: "วางแผน ติดตาม และควบคุมโครงการให้บรรลุเป้าหมาย",
    levels: LV("ช่วยจัดทำแผนงานบางส่วน", "ติดตามงานตามแผน", "วางแผนและบริหารโครงการขนาดเล็ก", "บริหารโครงการขนาดกลาง ความเสี่ยง และทรัพยากร", "บริหาร Portfolio โครงการ"),
    indicators: ["มี Project Plan", "มี Risk Register", "มีการประชุมติดตามสม่ำเสมอ"],
    evidenceExamples: ["Project Plan", "Risk Register", "Weekly Report"],
  },
  {
    id: "C-LEAD",
    name: "Leadership & Coaching",
    nameTh: "ภาวะผู้นำและการสอนงาน",
    description: "นำทีม สอนงาน และพัฒนาผู้อื่น",
    levels: LV("ช่วยเหลือเพื่อนร่วมงาน", "สอนงานเฉพาะเรื่อง", "เป็นพี่เลี้ยงและนำงานย่อยของทีม", "นำทีมและพัฒนาสมาชิกอย่างเป็นระบบ", "สร้างผู้นำรุ่นถัดไป"),
    indicators: ["มีบันทึกการสอนงาน / Mentoring", "นำประชุมทีม"],
    evidenceExamples: ["Training Material", "Mentoring Log"],
  },
  {
    id: "C-DEV",
    name: "Software Development",
    nameTh: "การพัฒนาซอฟต์แวร์",
    description: "พัฒนา ทดสอบ และดูแลระบบซอฟต์แวร์",
    levels: LV("แก้ไขโค้ดเล็กน้อย", "พัฒนาฟีเจอร์ตาม Spec", "พัฒนาโมดูลได้ด้วยตนเอง", "ออกแบบสถาปัตยกรรมระดับโมดูลและรีวิวโค้ด", "กำหนดสถาปัตยกรรมระบบ"),
    indicators: ["มี Pull Request / Code Review", "ระบบขึ้นใช้งานจริง"],
    evidenceExamples: ["Source Code", "Release Note"],
  },
];

// ---------------------------------------------------------------------
// Positions
// ---------------------------------------------------------------------
export const positions: Position[] = [
  { id: "P-BA", title: "Business Analyst", titleTh: "นักวิเคราะห์ธุรกิจ", level: "P2", department: "ฝ่ายเทคโนโลยีสารสนเทศ" },
  { id: "P-SBA", title: "Senior Business Analyst", titleTh: "นักวิเคราะห์ธุรกิจอาวุโส", level: "P3", department: "ฝ่ายเทคโนโลยีสารสนเทศ" },
  { id: "P-UX", title: "UX/UI Designer", titleTh: "นักออกแบบ UX/UI", level: "P2", department: "ฝ่ายเทคโนโลยีสารสนเทศ" },
  { id: "P-PM", title: "Project Manager", titleTh: "ผู้จัดการโครงการ", level: "P3", department: "ฝ่ายเทคโนโลยีสารสนเทศ" },
  { id: "P-DEV", title: "Software Developer", titleTh: "นักพัฒนาซอฟต์แวร์", level: "P2", department: "ฝ่ายเทคโนโลยีสารสนเทศ" },
  { id: "P-SDEV", title: "Senior Software Developer", titleTh: "นักพัฒนาซอฟต์แวร์อาวุโส", level: "P3", department: "ฝ่ายเทคโนโลยีสารสนเทศ" },
  { id: "P-QA", title: "QA Engineer", titleTh: "วิศวกรทดสอบระบบ", level: "P2", department: "ฝ่ายเทคโนโลยีสารสนเทศ" },
  { id: "P-ITM", title: "IT Manager", titleTh: "ผู้จัดการฝ่ายเทคโนโลยีสารสนเทศ", level: "M1", department: "ฝ่ายเทคโนโลยีสารสนเทศ" },
];

// ---------------------------------------------------------------------
// Job Descriptions (FR-002) — ใช้ Version ที่ active (BR-001)
// ---------------------------------------------------------------------
const C = (competencyId: string, expectedLevel: number) => ({ competencyId, expectedLevel });

export const jobDescriptions: JobDescription[] = [
  {
    id: "JD-BA-v1",
    positionId: "P-BA",
    version: "1.0",
    effectiveDate: "2023-01-01",
    active: false,
    summary: "รวบรวมความต้องการของผู้ใช้และจัดทำเอกสาร Requirement",
    responsibilities: [
      { id: "BA1-R1", text: "รวบรวมความต้องการจากผู้ใช้งาน", competencyIds: ["C-REQ"] },
      { id: "BA1-R2", text: "จัดทำเอกสาร Requirement", competencyIds: ["C-REQ"] },
    ],
    competencies: [C("C-REQ", 2), C("C-STAKE", 2)],
  },
  {
    id: "JD-BA-v2",
    positionId: "P-BA",
    version: "2.0",
    effectiveDate: "2025-01-01",
    active: true,
    summary: "วิเคราะห์ความต้องการทางธุรกิจ กระบวนการ และสนับสนุนการพัฒนาระบบสารสนเทศระดับฝ่าย",
    responsibilities: [
      { id: "BA-R1", text: "รวบรวมและวิเคราะห์ความต้องการของผู้ใช้งาน", competencyIds: ["C-REQ", "C-STAKE"] },
      { id: "BA-R2", text: "จัดทำเอกสาร BRD / Functional Specification", competencyIds: ["C-REQ"] },
      { id: "BA-R3", text: "วิเคราะห์และปรับปรุงกระบวนการทำงานระดับฝ่าย", competencyIds: ["C-PROC"] },
      { id: "BA-R4", text: "ประสานงานระหว่างผู้ใช้งานและทีมพัฒนา", competencyIds: ["C-STAKE"] },
      { id: "BA-R5", text: "เขียน Test Case และสนับสนุนการทดสอบระบบ", competencyIds: ["C-TEST"] },
      { id: "BA-R6", text: "จัดทำรายงานและข้อมูลประกอบการตัดสินใจ", competencyIds: ["C-DATA"] },
    ],
    competencies: [C("C-REQ", 3), C("C-PROC", 3), C("C-STAKE", 3), C("C-TEST", 2), C("C-DATA", 2)],
  },
  {
    id: "JD-SBA-v1",
    positionId: "P-SBA",
    version: "1.0",
    effectiveDate: "2025-01-01",
    active: true,
    summary: "นำการวิเคราะห์ธุรกิจระดับโครงการ ออกแบบกระบวนการข้ามฝ่าย และพัฒนาทีม BA",
    responsibilities: [
      { id: "SBA-R1", text: "นำการวิเคราะห์ความต้องการระดับโครงการ / BRD ที่ซับซ้อน", competencyIds: ["C-REQ"] },
      { id: "SBA-R2", text: "ออกแบบกระบวนการ To-Be ข้ามหลายฝ่าย", competencyIds: ["C-PROC"] },
      { id: "SBA-R3", text: "บริหารความคาดหวังของผู้มีส่วนได้ส่วนเสียหลายฝ่าย", competencyIds: ["C-STAKE"] },
      { id: "SBA-R4", text: "ออกแบบ Wireframe / Prototype เพื่อยืนยันความต้องการ", competencyIds: ["C-UX"] },
      { id: "SBA-R5", text: "วางแผนและนำการทดสอบ UAT", competencyIds: ["C-TEST"] },
      { id: "SBA-R6", text: "วิเคราะห์ข้อมูลและจัดทำ Dashboard ประกอบการตัดสินใจ", competencyIds: ["C-DATA"] },
      { id: "SBA-R7", text: "วางแผนงานวิเคราะห์และติดตามความเสี่ยงของโครงการ", competencyIds: ["C-PM"] },
      { id: "SBA-R8", text: "สอนงานและเป็นพี่เลี้ยงให้ BA ในทีม", competencyIds: ["C-LEAD"] },
    ],
    competencies: [C("C-REQ", 4), C("C-PROC", 4), C("C-STAKE", 4), C("C-UX", 3), C("C-TEST", 3), C("C-DATA", 3), C("C-PM", 3), C("C-LEAD", 3)],
  },
  {
    id: "JD-UX-v1",
    positionId: "P-UX",
    version: "1.0",
    effectiveDate: "2025-01-01",
    active: true,
    summary: "ออกแบบประสบการณ์ผู้ใช้และส่วนติดต่อผู้ใช้ของระบบสารสนเทศ",
    responsibilities: [
      { id: "UX-R1", text: "ออกแบบ Wireframe และ Prototype", competencyIds: ["C-UX"] },
      { id: "UX-R2", text: "ทำความเข้าใจความต้องการและพฤติกรรมผู้ใช้", competencyIds: ["C-REQ", "C-STAKE"] },
      { id: "UX-R3", text: "ออกแบบ Visual และดูแล Design System", competencyIds: ["C-VIS"] },
      { id: "UX-R4", text: "ทดสอบการใช้งานกับผู้ใช้ (Usability Test)", competencyIds: ["C-TEST"] },
    ],
    competencies: [C("C-UX", 4), C("C-REQ", 3), C("C-STAKE", 3), C("C-TEST", 2), C("C-VIS", 3)],
  },
  {
    id: "JD-PM-v1",
    positionId: "P-PM",
    version: "1.0",
    effectiveDate: "2025-01-01",
    active: true,
    summary: "บริหารโครงการสารสนเทศให้สำเร็จตามขอบเขต เวลา และงบประมาณ",
    responsibilities: [
      { id: "PM-R1", text: "จัดทำ Project Plan และ Timeline", competencyIds: ["C-PM"] },
      { id: "PM-R2", text: "บริหารความเสี่ยงและปัญหาของโครงการ", competencyIds: ["C-PM"] },
      { id: "PM-R3", text: "นำทีมและประสานงานรายสัปดาห์", competencyIds: ["C-LEAD", "C-STAKE"] },
      { id: "PM-R4", text: "รายงานความคืบหน้าต่อผู้บริหาร", competencyIds: ["C-DATA", "C-STAKE"] },
      { id: "PM-R5", text: "ปรับปรุงกระบวนการบริหารโครงการ", competencyIds: ["C-PROC"] },
    ],
    competencies: [C("C-PM", 4), C("C-LEAD", 4), C("C-STAKE", 4), C("C-DATA", 2), C("C-PROC", 3)],
  },
  {
    id: "JD-DEV-v1",
    positionId: "P-DEV",
    version: "1.0",
    effectiveDate: "2025-01-01",
    active: true,
    summary: "พัฒนาและดูแลระบบซอฟต์แวร์ตาม Specification",
    responsibilities: [
      { id: "DEV-R1", text: "พัฒนาฟีเจอร์และโมดูลตาม Specification", competencyIds: ["C-DEV"] },
      { id: "DEV-R2", text: "ทดสอบโค้ดและแก้ไขข้อบกพร่อง", competencyIds: ["C-DEV", "C-TEST"] },
      { id: "DEV-R3", text: "ทำความเข้าใจ Requirement ร่วมกับ BA", competencyIds: ["C-REQ"] },
    ],
    competencies: [C("C-DEV", 3), C("C-TEST", 2), C("C-REQ", 2)],
  },
  {
    id: "JD-SDEV-v1",
    positionId: "P-SDEV",
    version: "1.0",
    effectiveDate: "2025-01-01",
    active: true,
    summary: "ออกแบบสถาปัตยกรรมระดับโมดูล รีวิวโค้ด และสอนงานนักพัฒนา",
    responsibilities: [
      { id: "SDEV-R1", text: "ออกแบบสถาปัตยกรรมและรีวิวโค้ด", competencyIds: ["C-DEV"] },
      { id: "SDEV-R2", text: "สอนงานนักพัฒนาในทีม", competencyIds: ["C-LEAD"] },
      { id: "SDEV-R3", text: "วางแผนงานพัฒนาและประเมินงาน", competencyIds: ["C-PM"] },
    ],
    competencies: [C("C-DEV", 4), C("C-TEST", 3), C("C-LEAD", 3), C("C-PM", 2)],
  },
  {
    id: "JD-QA-v1",
    positionId: "P-QA",
    version: "1.0",
    effectiveDate: "2025-01-01",
    active: true,
    summary: "วางแผนและดำเนินการทดสอบเพื่อรับรองคุณภาพของระบบ",
    responsibilities: [
      { id: "QA-R1", text: "วางแผนและเขียน Test Case", competencyIds: ["C-TEST"] },
      { id: "QA-R2", text: "ทดสอบระบบและรายงานข้อบกพร่อง", competencyIds: ["C-TEST"] },
      { id: "QA-R3", text: "สรุปผลคุณภาพของระบบ", competencyIds: ["C-DATA"] },
    ],
    competencies: [C("C-TEST", 3), C("C-DATA", 2), C("C-STAKE", 2)],
  },
  {
    id: "JD-ITM-v1",
    positionId: "P-ITM",
    version: "1.0",
    effectiveDate: "2025-01-01",
    active: true,
    summary: "บริหารทีมเทคโนโลยีสารสนเทศและพัฒนาบุคลากร",
    responsibilities: [
      { id: "ITM-R1", text: "บริหารทีมและมอบหมายงาน", competencyIds: ["C-LEAD", "C-PM"] },
      { id: "ITM-R2", text: "พัฒนาบุคลากรในทีม", competencyIds: ["C-LEAD"] },
    ],
    competencies: [C("C-LEAD", 4), C("C-PM", 4), C("C-STAKE", 4)],
  },
];

// ---------------------------------------------------------------------
// Career Paths
// ---------------------------------------------------------------------
export const careerPaths: CareerPath[] = [
  { id: "CP-1", fromPositionId: "P-BA", toPositionId: "P-SBA", pathType: "vertical", note: "เส้นทางเติบโตในสายงานวิเคราะห์ธุรกิจ" },
  { id: "CP-2", fromPositionId: "P-BA", toPositionId: "P-UX", pathType: "lateral", note: "เส้นทางข้ามสายงานด้านการออกแบบประสบการณ์ผู้ใช้" },
  { id: "CP-3", fromPositionId: "P-BA", toPositionId: "P-PM", pathType: "lateral", note: "เส้นทางข้ามสายงานด้านการบริหารโครงการ" },
  { id: "CP-4", fromPositionId: "P-DEV", toPositionId: "P-SDEV", pathType: "vertical", note: "เส้นทางเติบโตในสายงานพัฒนาซอฟต์แวร์" },
  { id: "CP-5", fromPositionId: "P-DEV", toPositionId: "P-BA", pathType: "lateral", note: "เส้นทางข้ามสายงานด้านการวิเคราะห์ธุรกิจ" },
  { id: "CP-6", fromPositionId: "P-QA", toPositionId: "P-BA", pathType: "lateral", note: "เส้นทางข้ามสายงานด้านการวิเคราะห์ธุรกิจ" },
  { id: "CP-7", fromPositionId: "P-SDEV", toPositionId: "P-PM", pathType: "lateral", note: "เส้นทางข้ามสายงานด้านการบริหารโครงการ" },
];

// ---------------------------------------------------------------------
// Employees (FR-004)
// หมายเหตุ: อีเมลเป็นอีเมลตัวอย่าง เปลี่ยนเป็น Gmail จริงเพื่อผูกบัญชีอัตโนมัติ
// ---------------------------------------------------------------------
export const employees: Employee[] = [
  { id: "E001", code: "IT-2021-014", name: "ณัฐธิดา สมมุติ", nickname: "ณัฐธิดา", email: "nattida@workdna.demo", department: "ฝ่ายเทคโนโลยีสารสนเทศ", teamId: DEMO_TEAM_ID, positionId: "P-BA", level: "P2", managerId: "E002", targetPositionId: "P-SBA", role: "employee" },
  { id: "E002", code: "IT-2015-002", name: "ธนากร สมมุติ", nickname: "ธนากร", email: "thanakorn@workdna.demo", department: "ฝ่ายเทคโนโลยีสารสนเทศ", teamId: DEMO_TEAM_ID, positionId: "P-ITM", level: "M1", managerId: null, targetPositionId: null, role: "manager" },
  { id: "E003", code: "IT-2022-031", name: "กิตติพงษ์ สมมุติ", nickname: "กิตติพงษ์", email: "kittipong@workdna.demo", department: "ฝ่ายเทคโนโลยีสารสนเทศ", teamId: DEMO_TEAM_ID, positionId: "P-DEV", level: "P2", managerId: "E002", targetPositionId: "P-SDEV", role: "employee" },
  { id: "E004", code: "IT-2023-008", name: "พิมพ์ชนก สมมุติ", nickname: "พิมพ์ชนก", email: "pimchanok@workdna.demo", department: "ฝ่ายเทคโนโลยีสารสนเทศ", teamId: DEMO_TEAM_ID, positionId: "P-QA", level: "P2", managerId: "E002", targetPositionId: "P-BA", role: "employee" },
  { id: "E005", code: "IT-2019-021", name: "อนุชา สมมุติ", nickname: "อนุชา", email: "anucha@workdna.demo", department: "ฝ่ายเทคโนโลยีสารสนเทศ", teamId: DEMO_TEAM_ID, positionId: "P-SDEV", level: "P3", managerId: "E002", targetPositionId: "P-PM", role: "employee" },
];

// ---------------------------------------------------------------------
// Projects (FR-007)
// ---------------------------------------------------------------------
export const projects: Project[] = [
  {
    id: "PRJ-01", code: "SMR", name: "ระบบจองห้องประชุมอัจฉริยะ", description: "ระบบจองและบริหารการใช้ห้องประชุมทั้งองค์กร พร้อม Dashboard การใช้งาน",
    startDate: "2026-01-05", endDate: "2026-06-30", status: "completed", ownerId: "E002", teamId: DEMO_TEAM_ID, memberIds: ["E001", "E003", "E004"],
    features: 14, plannedHours: 1200, actualHours: 1310, progress: 100,
    milestones: [
      { name: "สรุป Requirement", plannedDate: "2026-02-15", actualDate: "2026-02-20", done: true },
      { name: "ออกแบบหน้าจอ", plannedDate: "2026-03-15", actualDate: "2026-03-12", done: true },
      { name: "UAT", plannedDate: "2026-05-30", actualDate: "2026-06-10", done: true },
      { name: "ขึ้นระบบจริง", plannedDate: "2026-06-30", actualDate: "2026-06-30", done: true },
    ],
    issues: ["UAT ล่าช้า 10 วันจากการปรับ Requirement ด่วน"],
    requiredCompetencies: [{ competencyId: "C-REQ", level: 3 }, { competencyId: "C-UX", level: 3 }, { competencyId: "C-DEV", level: 3 }],
  },
  {
    id: "PRJ-02", code: "ELV", name: "ระบบลางานออนไลน์ (e-Leave)", description: "ระบบยื่นและอนุมัติการลาแบบออนไลน์ เชื่อมกับข้อมูลบุคลากร",
    startDate: "2026-02-01", endDate: "2026-08-31", status: "completed", ownerId: "E002", teamId: DEMO_TEAM_ID, memberIds: ["E001", "E003", "E004", "E005"],
    features: 18, plannedHours: 1500, actualHours: 1460, progress: 100,
    milestones: [
      { name: "BRD อนุมัติ", plannedDate: "2026-03-01", actualDate: "2026-03-01", done: true },
      { name: "Prototype", plannedDate: "2026-04-01", actualDate: "2026-03-28", done: true },
      { name: "UAT ข้ามฝ่าย", plannedDate: "2026-07-31", actualDate: "2026-08-05", done: true },
      { name: "ขึ้นระบบจริง", plannedDate: "2026-08-31", actualDate: "2026-08-31", done: true },
    ],
    issues: [],
    requiredCompetencies: [{ competencyId: "C-REQ", level: 4 }, { competencyId: "C-TEST", level: 3 }, { competencyId: "C-DEV", level: 3 }],
  },
  {
    id: "PRJ-03", code: "EDOC", name: "ระบบเอกสารอิเล็กทรอนิกส์ (e-Document)", description: "ระบบรับ-ส่งและอนุมัติเอกสารภายในแบบดิจิทัล",
    startDate: "2026-06-01", endDate: "2027-01-31", status: "in_progress", ownerId: "E002", teamId: DEMO_TEAM_ID, memberIds: ["E001", "E003", "E005"],
    features: 22, plannedHours: 1800, actualHours: 1240, progress: 68,
    milestones: [
      { name: "Functional Spec", plannedDate: "2026-07-15", actualDate: "2026-07-20", done: true },
      { name: "Project Plan ฉบับปรับปรุง", plannedDate: "2026-08-15", actualDate: "2026-08-14", done: true },
      { name: "พัฒนาระบบ", plannedDate: "2026-12-15", actualDate: null, done: false },
      { name: "ขึ้นระบบจริง", plannedDate: "2027-01-31", actualDate: null, done: false },
    ],
    issues: ["ผู้จัดการโครงการเดิมย้ายไปรับผิดชอบโครงการอื่น ทีมต้องช่วยจัดทำแผนงานชั่วคราว"],
    requiredCompetencies: [{ competencyId: "C-PM", level: 3 }, { competencyId: "C-REQ", level: 3 }, { competencyId: "C-DEV", level: 4 }],
  },
  {
    id: "PRJ-04", code: "AST", name: "ระบบบริหารทรัพย์สิน", description: "ระบบตรวจนับและติดตามทรัพย์สินขององค์กรด้วย QR Code",
    startDate: "2026-09-01", endDate: "2027-03-31", status: "in_progress", ownerId: "E002", teamId: DEMO_TEAM_ID, memberIds: ["E001", "E004", "E005"],
    features: 12, plannedHours: 1000, actualHours: 360, progress: 30,
    milestones: [
      { name: "ออกแบบขั้นตอนตรวจนับใหม่", plannedDate: "2026-10-15", actualDate: "2026-10-10", done: true },
      { name: "สรุป Requirement", plannedDate: "2026-12-31", actualDate: null, done: false },
      { name: "ขึ้นระบบจริง", plannedDate: "2027-03-31", actualDate: null, done: false },
    ],
    issues: [],
    requiredCompetencies: [{ competencyId: "C-PROC", level: 3 }, { competencyId: "C-REQ", level: 3 }, { competencyId: "C-DATA", level: 3 }],
  },
  {
    id: "PRJ-05", code: "HDK", name: "ระบบบริการ IT Helpdesk รุ่นใหม่", description: "โครงการใหม่ปี 2570: ระบบแจ้งปัญหาและติดตาม SLA พร้อม Dashboard",
    startDate: "2027-01-15", endDate: "2027-09-30", status: "planning", ownerId: "E002", teamId: DEMO_TEAM_ID, memberIds: [],
    features: 16, plannedHours: 1600, actualHours: 0, progress: 0,
    milestones: [
      { name: "Kick-off", plannedDate: "2027-01-15", actualDate: null, done: false },
      { name: "Requirement Workshop", plannedDate: "2027-02-15", actualDate: null, done: false },
    ],
    issues: ["ยังไม่ได้กำหนดผู้ประสานงานโครงการ", "ต้องออกแบบ Design System สำหรับ Self-service Portal"],
    requiredCompetencies: [{ competencyId: "C-PM", level: 4 }, { competencyId: "C-LEAD", level: 3 }, { competencyId: "C-UX", level: 3 }, { competencyId: "C-VIS", level: 3 }, { competencyId: "C-DATA", level: 3 }, { competencyId: "C-REQ", level: 3 }],
  },
];

// ---------------------------------------------------------------------
// Work items + AI analyses + Evidence
// ---------------------------------------------------------------------
type W = Omit<WorkItem, "teamId" | "links" | "note" | "createdAt" | "createdBy"> & { links?: string[]; note?: string };
type A = {
  jd: string;
  align: number;
  resp: string[];
  out: boolean;
  related: RelatedPosition[];
  comps: CompetencyMapping[];
  found: string;
  reasoning: string;
  conf: number;
  insufficient?: boolean;
};
type Ev = { type: string; title: string; description: string; link: string; date: string; status: Evidence["status"] };

const SEED_AT = "2026-12-01T09:00:00.000Z";

export const workItems: WorkItem[] = [];
/** ผลวิเคราะห์ที่คาดหวัง (ground truth สำหรับ AI Evaluation) — ผลจริงในระบบมาจาก Gemini */
export const expectedAnalyses: WorkAnalysis[] = [];
export const evidence: Evidence[] = [];

function add(w: W, a: A, evs: Ev[] = []) {
  workItems.push({ teamId: DEMO_TEAM_ID, links: [], note: "", createdAt: SEED_AT, createdBy: "seed", ...w });
  expectedAnalyses.push({
    id: `AN-${w.id}`,
    workItemId: w.id,
    employeeId: w.employeeId,
    teamId: DEMO_TEAM_ID,
    modelVersion: EXPECTED_VERSION,
    createdAt: SEED_AT,
    currentJdId: a.jd,
    currentJdAlignment: a.align,
    matchedResponsibilityIds: a.resp,
    isOutOfJd: a.out,
    relatedPositions: a.related,
    competencies: a.comps,
    found: a.found,
    reasoning: a.reasoning,
    confidence: a.conf,
    insufficientData: a.insufficient ?? false,
    reviewStatus: "pending",
    reviewNote: "",
    reviewedBy: null,
    reviewedAt: null,
  });
  evs.forEach((e, i) =>
    evidence.push({
      id: `EV-${w.id}-${i + 1}`,
      employeeId: w.employeeId,
      teamId: DEMO_TEAM_ID,
      workItemId: w.id,
      projectId: w.projectId,
      reviewerId: e.status === "approved" ? "E002" : null,
      reviewedAt: e.status === "approved" ? e.date + "T10:00:00.000Z" : null,
      reviewNote: e.status === "approved" ? "ตรวจสอบแล้ว ตรงกับงานที่ส่งมอบจริง" : "",
      createdAt: e.date + "T08:00:00.000Z",
      ...e,
    }),
  );
}

const m = (competencyId: string, level: number, confidence: number): CompetencyMapping => ({ competencyId, level, confidence });
const rp = (positionId: string, alignment: number, reason: string): RelatedPosition => ({ positionId, alignment, reason });

// ===== ณัฐธิดา (E001) — Business Analyst =====
// 16 งานในรอบ 12 เดือน (เสร็จ/กำลังทำ) โดย 5 งานอยู่นอก JD ปัจจุบัน => 31%

add(
  { id: "W001", employeeId: "E001", projectId: "PRJ-01", title: "เก็บ Requirement ระบบจองห้องประชุม", description: "สัมภาษณ์ผู้ใช้ 6 ฝ่ายและสรุปความต้องการระบบจองห้องประชุม", startDate: "2026-01-12", endDate: "2026-02-20", plannedHours: 80, actualHours: 92, workType: "planned", status: "done", outcome: "เอกสาร Requirement ได้รับการยืนยันจากผู้ใช้ 6 ฝ่าย" },
  { jd: "JD-BA-v2", align: 94, resp: ["BA-R1"], out: false, related: [rp("P-SBA", 70, "เป็นงาน Requirement ระดับโครงการ")], comps: [m("C-REQ", 3, 92), m("C-STAKE", 3, 85)], found: "งานรวบรวมความต้องการจากผู้ใช้หลายฝ่ายพร้อมเอกสารที่ได้รับการยืนยัน", reasoning: "ลักษณะงานตรงกับหน้าที่ BA-R1 \"รวบรวมและวิเคราะห์ความต้องการของผู้ใช้งาน\" โดยตรง และมีการสัมภาษณ์ผู้ใช้หลายฝ่ายซึ่งสะท้อนทักษะการสื่อสาร", conf: 92 },
  [{ type: "Requirement", title: "Requirement ระบบจองห้องประชุม v1.2", description: "เอกสารความต้องการพร้อมลายเซ็นยืนยันผู้ใช้", link: "https://drive.example.com/smr-requirement", date: "2026-02-20", status: "approved" }],
);
add(
  { id: "W002", employeeId: "E001", projectId: "PRJ-02", title: "จัดทำ BRD ระบบลางานออนไลน์", description: "จัดทำ BRD ครอบคลุมกฎการลา 12 ประเภท และเงื่อนไขการอนุมัติหลายระดับ", startDate: "2026-02-02", endDate: "2026-03-01", plannedHours: 70, actualHours: 75, workType: "planned", status: "done", outcome: "BRD ได้รับอนุมัติโดยไม่มีการแก้ไขรอบใหญ่" },
  { jd: "JD-BA-v2", align: 96, resp: ["BA-R2"], out: false, related: [rp("P-SBA", 82, "BRD ซับซ้อนหลายเงื่อนไขตรงกับระดับ Senior BA")], comps: [m("C-REQ", 4, 90)], found: "BRD ที่ครอบคลุมกฎธุรกิจซับซ้อน 12 ประเภทการลา", reasoning: "ตรงกับหน้าที่ BA-R2 และความซับซ้อนของกฎธุรกิจอยู่ในระดับที่ JD Senior BA (SBA-R1) อธิบายไว้", conf: 90 },
  [{ type: "Requirement", title: "BRD ระบบลางานออนไลน์ (อนุมัติแล้ว)", description: "Business Requirement Document ฉบับอนุมัติ", link: "https://drive.example.com/eleave-brd", date: "2026-03-01", status: "approved" }],
);
add(
  { id: "W003", employeeId: "E001", projectId: "PRJ-04", title: "ออกแบบขั้นตอนการตรวจนับทรัพย์สินใหม่", description: "วิเคราะห์ขั้นตอนตรวจนับทรัพย์สินเดิม และออกแบบขั้นตอนใหม่ด้วย QR Code", startDate: "2026-09-07", endDate: "2026-10-10", plannedHours: 50, actualHours: 48, workType: "planned", status: "done", outcome: "ลดเวลาตรวจนับต่อรอบจาก 10 วันเหลือ 4 วัน (ประมาณการ)" },
  { jd: "JD-BA-v2", align: 91, resp: ["BA-R3"], out: false, related: [], comps: [m("C-PROC", 3, 88)], found: "งานออกแบบขั้นตอนการทำงานใหม่ แม้ชื่องานไม่มีคำว่า \"กระบวนการ\" โดยตรง", reasoning: "AI ตีความความหมายของงานว่าเป็นการวิเคราะห์กระบวนการ (As-Is) และการปรับปรุงกระบวนการ (To-Be) ซึ่งตรงกับหน้าที่ BA-R3", conf: 88 },
  [{ type: "Process Flow", title: "Process Flow การตรวจนับทรัพย์สิน As-Is / To-Be", description: "แผนภาพกระบวนการเดิมและกระบวนการใหม่", link: "https://drive.example.com/asset-flow", date: "2026-10-10", status: "approved" }],
);
add(
  { id: "W004", employeeId: "E001", projectId: "PRJ-03", title: "เขียน Functional Specification ระบบ e-Document", description: "จัดทำ Functional Spec 22 ฟีเจอร์สำหรับทีมพัฒนา", startDate: "2026-06-08", endDate: "2026-07-20", plannedHours: 90, actualHours: 96, workType: "planned", status: "done", outcome: "ทีมพัฒนาเริ่มงานได้ตามแผน" },
  { jd: "JD-BA-v2", align: 95, resp: ["BA-R2"], out: false, related: [], comps: [m("C-REQ", 3, 91)], found: "เอกสาร Functional Specification ครบ 22 ฟีเจอร์", reasoning: "ตรงกับหน้าที่ BA-R2 \"จัดทำเอกสาร BRD / Functional Specification\"", conf: 91 },
  [{ type: "Requirement", title: "Functional Spec ระบบ e-Document v1.0", description: "เอกสารรายละเอียดฟังก์ชัน", link: "https://drive.example.com/edoc-spec", date: "2026-07-20", status: "approved" }],
);
add(
  { id: "W005", employeeId: "E001", projectId: "PRJ-02", title: "ประชุมสรุป Requirement กับฝ่ายบุคคลและฝ่ายบัญชี", description: "จัดประชุม 4 ครั้งเพื่อสรุปเงื่อนไขการลาที่กระทบการคำนวณเงินเดือน", startDate: "2026-02-10", endDate: "2026-02-28", plannedHours: 20, actualHours: 24, workType: "planned", status: "done", outcome: "ได้ข้อสรุปเงื่อนไขร่วมกันของ 2 ฝ่าย" },
  { jd: "JD-BA-v2", align: 89, resp: ["BA-R4"], out: false, related: [], comps: [m("C-STAKE", 3, 86)], found: "บันทึกการประชุม 4 ครั้งกับผู้ใช้ 2 ฝ่าย", reasoning: "ตรงกับหน้าที่ BA-R4 \"ประสานงานระหว่างผู้ใช้งานและทีมพัฒนา\"", conf: 86 },
  [{ type: "Meeting Minutes", title: "บันทึกการประชุมสรุปเงื่อนไขการลา", description: "รวมบันทึกการประชุม 4 ครั้ง", link: "https://drive.example.com/eleave-minutes", date: "2026-02-28", status: "approved" }],
);
add(
  { id: "W006", employeeId: "E001", projectId: "PRJ-02", title: "เขียน Test Case ระบบลางาน", description: "จัดทำ Test Case 85 กรณีครอบคลุมกฎการลา", startDate: "2026-06-01", endDate: "2026-06-20", plannedHours: 40, actualHours: 38, workType: "planned", status: "done", outcome: "Test Case ใช้เป็นฐานการทดสอบของ QA" },
  { jd: "JD-BA-v2", align: 92, resp: ["BA-R5"], out: false, related: [rp("P-QA", 65, "เป็นงานด้านการทดสอบ")], comps: [m("C-TEST", 2, 89)], found: "Test Case 85 กรณี", reasoning: "ตรงกับหน้าที่ BA-R5 \"เขียน Test Case และสนับสนุนการทดสอบระบบ\"", conf: 89 },
  [{ type: "Test Case", title: "Test Case ระบบลางาน (85 กรณี)", description: "ไฟล์ Test Case", link: "https://drive.example.com/eleave-testcase", date: "2026-06-20", status: "approved" }],
);
add(
  { id: "W007", employeeId: "E001", projectId: "PRJ-01", title: "รายงานสรุปปัญหาการใช้งานระบบจองห้องเดิม", description: "วิเคราะห์ข้อมูลการจองย้อนหลัง 1 ปีและสรุปปัญหาหลัก", startDate: "2026-01-20", endDate: "2026-02-05", plannedHours: 24, actualHours: 22, workType: "planned", status: "done", outcome: "ผู้บริหารใช้รายงานประกอบการอนุมัติโครงการ" },
  { jd: "JD-BA-v2", align: 88, resp: ["BA-R6"], out: false, related: [], comps: [m("C-DATA", 2, 87)], found: "รายงานวิเคราะห์ข้อมูลย้อนหลัง 1 ปี", reasoning: "ตรงกับหน้าที่ BA-R6 \"จัดทำรายงานและข้อมูลประกอบการตัดสินใจ\"", conf: 87 },
  [{ type: "Report", title: "รายงานปัญหาการใช้ห้องประชุม 2568", description: "รายงานวิเคราะห์ข้อมูล", link: "https://drive.example.com/smr-report", date: "2026-02-05", status: "approved" }],
);
add(
  { id: "W008", employeeId: "E001", projectId: "PRJ-01", title: "จัดทำ Dashboard วิเคราะห์การใช้ห้องประชุม", description: "สร้าง Dashboard อัตราการใช้ห้อง ช่วงเวลาที่หนาแน่น และการจองที่ไม่มาใช้จริง", startDate: "2026-11-02", endDate: "2026-11-28", plannedHours: 40, actualHours: 44, workType: "additional", status: "done", outcome: "ฝ่ายอาคารใช้ Dashboard วางแผนการใช้พื้นที่" },
  { jd: "JD-BA-v2", align: 84, resp: ["BA-R6"], out: false, related: [rp("P-SBA", 75, "การวิเคราะห์เชิงลึกด้วย Dashboard ตรงกับ SBA-R6")], comps: [m("C-DATA", 3, 84)], found: "Dashboard วิเคราะห์ข้อมูลเชิงลึกที่ผู้ใช้นำไปใช้จริง", reasoning: "เป็นการวิเคราะห์ข้อมูลระดับ Dashboard ซึ่งสูงกว่าระดับที่ JD ปัจจุบันคาดหวัง (ระดับ 2) — Evidence ยังรอหัวหน้ารับรอง จึงยังไม่นับในระดับความสามารถ", conf: 84 },
  [{ type: "Report", title: "Dashboard การใช้ห้องประชุม (Looker Studio)", description: "ลิงก์ Dashboard และคู่มือการอ่านข้อมูล", link: "https://lookerstudio.example.com/smr", date: "2026-11-28", status: "pending" }],
);
add(
  { id: "W009", employeeId: "E001", projectId: "PRJ-01", title: "แก้ไข Requirement ด่วนตามข้อสั่งการผู้บริหาร", description: "ปรับ Requirement การจองห้องผู้บริหารภายใน 2 วัน", startDate: "2026-05-11", endDate: "2026-05-13", plannedHours: 0, actualHours: 18, workType: "urgent", status: "done", outcome: "ปรับ Requirement ทันก่อน UAT" },
  { jd: "JD-BA-v2", align: 86, resp: ["BA-R1"], out: false, related: [], comps: [m("C-REQ", 3, 70)], found: "งานแทรกด้าน Requirement ที่ใช้เวลา 18 ชั่วโมงนอกแผน", reasoning: "เนื้องานตรงกับ BA-R1 แต่ยังไม่มี Evidence แนบ ระบบจึงยังไม่นำไปใช้ยืนยันระดับความสามารถ", conf: 70, insufficient: true },
);
add(
  { id: "W010", employeeId: "E001", projectId: null, title: "สนับสนุนการตรวจสอบภายใน: รวบรวมเอกสารระบบงาน", description: "รวบรวมเอกสาร Process และสิทธิ์การใช้งานระบบให้ผู้ตรวจสอบภายใน", startDate: "2026-04-06", endDate: "2026-04-10", plannedHours: 0, actualHours: 26, workType: "urgent", status: "done", outcome: "ส่งเอกสารครบตามกำหนด" },
  { jd: "JD-BA-v2", align: 72, resp: ["BA-R3", "BA-R4"], out: false, related: [], comps: [m("C-PROC", 2, 72), m("C-STAKE", 2, 70)], found: "งานแทรกสนับสนุนการตรวจสอบภายใน", reasoning: "เกี่ยวข้องกับเอกสารกระบวนการ (BA-R3) และการประสานงาน (BA-R4) ในระดับพื้นฐาน", conf: 72 },
  [{ type: "Report", title: "สรุปรายการเอกสารที่ส่งผู้ตรวจสอบภายใน", description: "รายการเอกสาร 34 รายการ", link: "https://drive.example.com/audit-docs", date: "2026-04-10", status: "approved" }],
);
add(
  { id: "W011", employeeId: "E001", projectId: "PRJ-04", title: "วิเคราะห์ Requirement ระบบบริหารทรัพย์สิน", description: "วิเคราะห์ความต้องการของฝ่ายพัสดุและฝ่ายบัญชีสำหรับระบบทรัพย์สิน", startDate: "2026-10-19", endDate: "2026-12-31", plannedHours: 100, actualHours: 56, workType: "planned", status: "in_progress", outcome: "อยู่ระหว่างดำเนินการ (ความคืบหน้า 55%)" },
  { jd: "JD-BA-v2", align: 93, resp: ["BA-R1", "BA-R3"], out: false, related: [], comps: [m("C-REQ", 3, 80), m("C-PROC", 3, 78)], found: "งาน Requirement ที่กำลังดำเนินการ", reasoning: "ตรงกับหน้าที่ BA-R1 และ BA-R3 — ยังไม่มี Evidence เพราะงานยังไม่เสร็จ", conf: 80, insufficient: true },
);

// ----- งานนอก JD ปัจจุบัน (5 รายการ) -----
add(
  { id: "W012", employeeId: "E001", projectId: "PRJ-01", title: "ออกแบบ Wireframe ระบบจองห้องประชุม", description: "ออกแบบ Wireframe 14 หน้าจอเพื่อใช้ยืนยันความต้องการกับผู้ใช้ เนื่องจากทีมยังไม่มี UX Designer", startDate: "2026-02-23", endDate: "2026-03-12", plannedHours: 0, actualHours: 64, workType: "additional", status: "done", outcome: "ผู้ใช้ยืนยันหน้าจอได้เร็วขึ้น ลดการแก้ไขระหว่างพัฒนา" },
  { jd: "JD-BA-v2", align: 28, resp: [], out: true, related: [rp("P-UX", 86, "ตรงกับหน้าที่ UX-R1 \"ออกแบบ Wireframe และ Prototype\""), rp("P-SBA", 62, "ตรงกับ SBA-R4 การใช้ Wireframe ยืนยันความต้องการ")], comps: [m("C-UX", 3, 88)], found: "งานออกแบบ Wireframe 14 หน้าจอ ซึ่งไม่ได้ระบุไว้ใน JD Business Analyst ปัจจุบัน", reasoning: "JD ปัจจุบันไม่มีหน้าที่ด้านการออกแบบหน้าจอ แต่เนื้องานตรงกับ JD UX/UI Designer (UX-R1) และ JD Senior BA (SBA-R4) — ถือเป็นงานนอก JD ที่สะท้อนศักยภาพใหม่ ไม่ใช่งานที่ผิด", conf: 88 },
  [{ type: "Wireframe", title: "Wireframe ระบบจองห้องประชุม (14 หน้าจอ)", description: "ไฟล์ Wireframe ที่ผู้ใช้ยืนยันแล้ว", link: "https://drive.example.com/smr-wireframe", date: "2026-03-12", status: "approved" }],
);
add(
  { id: "W013", employeeId: "E001", projectId: "PRJ-02", title: "สร้าง Prototype ระบบลางานบน Figma", description: "สร้าง Interactive Prototype สำหรับทดสอบกับผู้ใช้ก่อนพัฒนา", startDate: "2026-03-09", endDate: "2026-03-28", plannedHours: 0, actualHours: 52, workType: "additional", status: "done", outcome: "พบปัญหาการใช้งาน 9 จุดก่อนเริ่มพัฒนา" },
  { jd: "JD-BA-v2", align: 25, resp: [], out: true, related: [rp("P-UX", 84, "ตรงกับ UX-R1 และ UX-R4 การทดสอบกับผู้ใช้"), rp("P-SBA", 58, "ตรงกับ SBA-R4")], comps: [m("C-UX", 3, 86), m("C-TEST", 2, 70)], found: "Figma Prototype ที่นำไปทดสอบกับผู้ใช้จริง", reasoning: "การสร้าง Prototype และทดสอบกับผู้ใช้ไม่อยู่ใน JD BA ปัจจุบัน แต่ตรงกับ JD UX/UI Designer อย่างชัดเจน", conf: 86 },
  [{ type: "Prototype", title: "Figma Prototype ระบบลางาน", description: "ลิงก์ Figma และผลทดสอบกับผู้ใช้ 8 คน", link: "https://figma.example.com/eleave", date: "2026-03-28", status: "approved" }],
);
add(
  { id: "W014", employeeId: "E001", projectId: "PRJ-02", title: "วางแผนและนำ UAT ข้าม 4 ฝ่าย", description: "วางแผน UAT จัดตารางผู้ทดสอบ 4 ฝ่าย และสรุปผลเพื่อขอ Sign-off", startDate: "2026-07-01", endDate: "2026-08-05", plannedHours: 0, actualHours: 88, workType: "additional", status: "done", outcome: "ได้ Sign-off ครบ 4 ฝ่าย ปิดข้อบกพร่อง 37 รายการ" },
  { jd: "JD-BA-v2", align: 38, resp: ["BA-R5"], out: true, related: [rp("P-SBA", 88, "ตรงกับ SBA-R5 \"วางแผนและนำการทดสอบ UAT\" และ SBA-R3"), rp("P-QA", 66, "เกี่ยวข้องกับการบริหารการทดสอบ")], comps: [m("C-TEST", 3, 90), m("C-STAKE", 4, 84)], found: "การเป็นผู้นำ UAT และประสานผู้ใช้ 4 ฝ่ายจนได้ Sign-off", reasoning: "JD ปัจจุบันระบุเพียง \"สนับสนุนการทดสอบ\" (BA-R5) แต่งานนี้เป็นการวางแผนและนำ UAT ข้ามฝ่าย ซึ่งตรงกับระดับความรับผิดชอบใน JD Senior BA (SBA-R5, SBA-R3)", conf: 90 },
  [{ type: "UAT", title: "UAT Report และ Sign-off ระบบลางาน", description: "สรุปผล UAT พร้อมลายเซ็น 4 ฝ่าย", link: "https://drive.example.com/eleave-uat", date: "2026-08-05", status: "approved" }],
);
add(
  { id: "W015", employeeId: "E001", projectId: "PRJ-02", title: "ออกแบบกระบวนการอนุมัติการลา To-Be ระดับองค์กร", description: "ออกแบบกระบวนการอนุมัติใหม่ที่ใช้ร่วมกันทั้ง 9 ฝ่าย", startDate: "2026-03-02", endDate: "2026-04-03", plannedHours: 0, actualHours: 46, workType: "additional", status: "done", outcome: "ลดขั้นตอนอนุมัติจาก 5 ขั้นเหลือ 3 ขั้น" },
  { jd: "JD-BA-v2", align: 41, resp: ["BA-R3"], out: true, related: [rp("P-SBA", 90, "ตรงกับ SBA-R2 \"ออกแบบกระบวนการ To-Be ข้ามหลายฝ่าย\"")], comps: [m("C-PROC", 4, 87), m("C-STAKE", 3, 78)], found: "กระบวนการ To-Be ที่ใช้ร่วมกัน 9 ฝ่าย", reasoning: "JD ปัจจุบันครอบคลุมการปรับปรุงกระบวนการ \"ระดับฝ่าย\" (BA-R3) แต่งานนี้เป็นระดับองค์กรข้าม 9 ฝ่าย จึงจัดเป็นงานนอก JD ที่ตรงกับ JD Senior BA (SBA-R2)", conf: 87 },
  [{ type: "Process Flow", title: "Process Flow การอนุมัติการลา To-Be", description: "แผนภาพกระบวนการที่ผู้บริหารอนุมัติแล้ว", link: "https://drive.example.com/eleave-tobe", date: "2026-04-03", status: "approved" }],
);
add(
  { id: "W016", employeeId: "E001", projectId: "PRJ-03", title: "ช่วยจัดทำ Project Plan ระบบ e-Document", description: "ช่วยปรับปรุง Project Plan และ Timeline ระหว่างที่ผู้จัดการโครงการลา", startDate: "2026-08-03", endDate: "2026-08-14", plannedHours: 0, actualHours: 30, workType: "urgent", status: "done", outcome: "โครงการเดินต่อได้โดยไม่ล่าช้า" },
  { jd: "JD-BA-v2", align: 22, resp: [], out: true, related: [rp("P-PM", 74, "ตรงกับ PM-R1 \"จัดทำ Project Plan และ Timeline\""), rp("P-SBA", 55, "ตรงกับ SBA-R7")], comps: [m("C-PM", 1, 76), m("C-STAKE", 3, 72)], found: "Project Plan ฉบับปรับปรุงที่จัดทำระหว่างผู้จัดการโครงการลา", reasoning: "การจัดทำ Project Plan ไม่อยู่ใน JD BA ปัจจุบัน และตรงกับ JD Project Manager — ระดับที่พบยังเป็นระดับเริ่มต้นเพราะเป็นการช่วยปรับแผนระยะสั้น ยังไม่พบหลักฐานการบริหารความเสี่ยงหรือการนำทีม", conf: 76 },
  [{ type: "Project Plan", title: "Project Plan ระบบ e-Document (ฉบับปรับปรุง ส.ค. 69)", description: "Timeline และ Milestone ที่ปรับปรุง", link: "https://drive.example.com/edoc-plan", date: "2026-08-14", status: "approved" }],
);

// ----- งานอนาคต (ไม่นับในรอบ 12 เดือน) -----
add(
  { id: "W017", employeeId: "E001", projectId: "PRJ-05", title: "เตรียม Requirement Workshop ระบบ IT Helpdesk", description: "เตรียมประเด็นและผู้เข้าร่วม Workshop รวบรวมความต้องการ", startDate: "2027-02-01", endDate: "2027-02-15", plannedHours: 32, actualHours: 0, workType: "planned", status: "not_started", outcome: "" },
  { jd: "JD-BA-v2", align: 90, resp: ["BA-R1"], out: false, related: [], comps: [m("C-REQ", 3, 75), m("C-STAKE", 3, 70)], found: "งานในอนาคตด้าน Requirement", reasoning: "ตรงกับหน้าที่ BA-R1 — ยังไม่เริ่มงาน จึงยังไม่ใช้เป็นหลักฐาน", conf: 75, insufficient: true },
);

// ===== กิตติพงษ์ (E003) — Developer =====
add(
  { id: "W101", employeeId: "E003", projectId: "PRJ-01", title: "พัฒนาโมดูลจองห้องประชุม", description: "พัฒนา API และหน้าจอจองห้อง", startDate: "2026-03-16", endDate: "2026-05-29", plannedHours: 320, actualHours: 340, workType: "planned", status: "done", outcome: "ขึ้นระบบจริงตามกำหนด" },
  { jd: "JD-DEV-v1", align: 95, resp: ["DEV-R1"], out: false, related: [], comps: [m("C-DEV", 3, 92)], found: "พัฒนาโมดูลหลักของระบบ", reasoning: "ตรงกับหน้าที่ DEV-R1", conf: 92 },
  [{ type: "Source Code", title: "Pull Request โมดูลจองห้อง", description: "PR #112–#140", link: "https://git.example.com/smr/pulls", date: "2026-05-29", status: "approved" }],
);
add(
  { id: "W102", employeeId: "E003", projectId: "PRJ-02", title: "พัฒนา Workflow อนุมัติการลา", description: "พัฒนา Workflow Engine อนุมัติหลายระดับ", startDate: "2026-04-06", endDate: "2026-07-17", plannedHours: 380, actualHours: 365, workType: "planned", status: "done", outcome: "รองรับการอนุมัติ 3 ระดับ" },
  { jd: "JD-DEV-v1", align: 94, resp: ["DEV-R1"], out: false, related: [rp("P-SDEV", 70, "ออกแบบ Workflow Engine ระดับโมดูล")], comps: [m("C-DEV", 4, 85)], found: "Workflow Engine ที่ออกแบบเอง", reasoning: "ตรงกับ DEV-R1 และการออกแบบระดับโมดูลสะท้อนระดับ Senior Developer", conf: 85 },
  [{ type: "Source Code", title: "Workflow Engine e-Leave", description: "เอกสารออกแบบและ PR", link: "https://git.example.com/eleave/workflow", date: "2026-07-17", status: "approved" }],
);
add(
  { id: "W103", employeeId: "E003", projectId: "PRJ-01", title: "สร้าง Dashboard สถิติการใช้งานระบบ", description: "สร้าง Dashboard จาก Log การใช้งานให้ผู้บริหาร", startDate: "2026-07-06", endDate: "2026-07-24", plannedHours: 0, actualHours: 40, workType: "additional", status: "done", outcome: "ผู้บริหารใช้ติดตามการใช้งานรายเดือน" },
  { jd: "JD-DEV-v1", align: 30, resp: [], out: true, related: [rp("P-BA", 68, "ตรงกับ BA-R6 จัดทำรายงานประกอบการตัดสินใจ")], comps: [m("C-DATA", 3, 82)], found: "Dashboard วิเคราะห์ข้อมูลที่ผู้บริหารใช้งานจริง", reasoning: "งานวิเคราะห์ข้อมูลไม่อยู่ใน JD Developer แต่ตรงกับ JD Business Analyst (BA-R6)", conf: 82 },
  [{ type: "Report", title: "Dashboard สถิติการใช้งาน", description: "ลิงก์ Dashboard", link: "https://lookerstudio.example.com/usage", date: "2026-07-24", status: "approved" }],
);
add(
  { id: "W104", employeeId: "E003", projectId: "PRJ-03", title: "พัฒนาโมดูลอนุมัติเอกสาร", description: "พัฒนาโมดูลลงนามอิเล็กทรอนิกส์", startDate: "2026-08-03", endDate: "2026-12-31", plannedHours: 300, actualHours: 210, workType: "planned", status: "in_progress", outcome: "ความคืบหน้า 70%" },
  { jd: "JD-DEV-v1", align: 95, resp: ["DEV-R1"], out: false, related: [], comps: [m("C-DEV", 3, 80)], found: "งานพัฒนาที่กำลังดำเนินการ", reasoning: "ตรงกับ DEV-R1", conf: 80, insufficient: true },
);
add(
  { id: "W105", employeeId: "E003", projectId: null, title: "แก้ไขระบบล่มกรณีฉุกเฉิน", description: "แก้ไขปัญหาฐานข้อมูลเต็มนอกเวลาทำการ", startDate: "2026-10-03", endDate: "2026-10-04", plannedHours: 0, actualHours: 14, workType: "urgent", status: "done", outcome: "ระบบกลับมาใช้งานภายใน 4 ชั่วโมง" },
  { jd: "JD-DEV-v1", align: 85, resp: ["DEV-R2"], out: false, related: [], comps: [m("C-DEV", 3, 78)], found: "งานแทรกแก้ไขระบบฉุกเฉิน", reasoning: "ตรงกับ DEV-R2", conf: 78 },
  [{ type: "Report", title: "Incident Report 2026-10-03", description: "รายงานเหตุการณ์", link: "https://drive.example.com/incident-1003", date: "2026-10-04", status: "approved" }],
);

// ===== พิมพ์ชนก (E004) — QA Engineer =====
add(
  { id: "W201", employeeId: "E004", projectId: "PRJ-01", title: "ทดสอบระบบจองห้องประชุม", description: "ทดสอบ 210 กรณีและรายงานข้อบกพร่อง", startDate: "2026-04-13", endDate: "2026-06-05", plannedHours: 200, actualHours: 214, workType: "planned", status: "done", outcome: "ปิดข้อบกพร่องร้ายแรงครบก่อนขึ้นระบบ" },
  { jd: "JD-QA-v1", align: 96, resp: ["QA-R1", "QA-R2"], out: false, related: [], comps: [m("C-TEST", 3, 92)], found: "งานทดสอบระบบครบวงจร", reasoning: "ตรงกับ QA-R1 และ QA-R2", conf: 92 },
  [{ type: "Test Case", title: "Test Report ระบบจองห้องประชุม", description: "รายงานผลทดสอบ", link: "https://drive.example.com/smr-test", date: "2026-06-05", status: "approved" }],
);
add(
  { id: "W202", employeeId: "E004", projectId: "PRJ-04", title: "เขียน Requirement ระบบรายงานทรัพย์สิน", description: "ช่วย BA เขียน Requirement ส่วนรายงาน 8 รายงาน", startDate: "2026-10-12", endDate: "2026-11-13", plannedHours: 0, actualHours: 42, workType: "additional", status: "done", outcome: "Requirement รายงานครบ 8 รายการ" },
  { jd: "JD-QA-v1", align: 26, resp: [], out: true, related: [rp("P-BA", 78, "ตรงกับ BA-R1 และ BA-R2")], comps: [m("C-REQ", 2, 80)], found: "เอกสาร Requirement รายงาน 8 รายการ", reasoning: "งานเขียน Requirement ไม่อยู่ใน JD QA แต่ตรงกับ JD Business Analyst ซึ่งเป็นตำแหน่งเป้าหมายของบุคลากร", conf: 80 },
  [{ type: "Requirement", title: "Requirement รายงานทรัพย์สิน", description: "เอกสาร 8 รายงาน", link: "https://drive.example.com/asset-report-req", date: "2026-11-13", status: "approved" }],
);
add(
  { id: "W203", employeeId: "E004", projectId: "PRJ-02", title: "ประสานผู้ใช้ทดสอบ UAT ฝ่ายบัญชี", description: "ประสานและอบรมผู้ใช้ฝ่ายบัญชีก่อน UAT", startDate: "2026-07-06", endDate: "2026-07-31", plannedHours: 0, actualHours: 30, workType: "additional", status: "done", outcome: "ผู้ใช้ทดสอบครบตามแผน" },
  { jd: "JD-QA-v1", align: 45, resp: [], out: true, related: [rp("P-BA", 64, "ตรงกับ BA-R4 การประสานงานผู้ใช้")], comps: [m("C-STAKE", 3, 74)], found: "การประสานผู้ใช้ข้ามฝ่าย", reasoning: "การประสานงานผู้ใช้ไม่ได้ระบุชัดเจนใน JD QA แต่ตรงกับ JD Business Analyst (BA-R4)", conf: 74 },
  [{ type: "Meeting Minutes", title: "บันทึกการอบรมผู้ใช้ก่อน UAT", description: "บันทึกการประชุม", link: "https://drive.example.com/uat-training", date: "2026-07-31", status: "pending" }],
);
add(
  { id: "W204", employeeId: "E004", projectId: "PRJ-04", title: "วางแผนการทดสอบระบบทรัพย์สิน", description: "จัดทำ Test Plan ระบบบริหารทรัพย์สิน", startDate: "2026-11-16", endDate: "2026-12-31", plannedHours: 60, actualHours: 20, workType: "planned", status: "in_progress", outcome: "ความคืบหน้า 35%" },
  { jd: "JD-QA-v1", align: 94, resp: ["QA-R1"], out: false, related: [], comps: [m("C-TEST", 3, 78)], found: "Test Plan ที่กำลังดำเนินการ", reasoning: "ตรงกับ QA-R1", conf: 78, insufficient: true },
);

// ===== อนุชา (E005) — Senior Developer =====
add(
  { id: "W301", employeeId: "E005", projectId: "PRJ-02", title: "ออกแบบสถาปัตยกรรมระบบลางาน", description: "ออกแบบสถาปัตยกรรมและรีวิวโค้ดทั้งโครงการ", startDate: "2026-03-02", endDate: "2026-08-28", plannedHours: 260, actualHours: 250, workType: "planned", status: "done", outcome: "ระบบรองรับผู้ใช้ 3,000 คน" },
  { jd: "JD-SDEV-v1", align: 96, resp: ["SDEV-R1"], out: false, related: [], comps: [m("C-DEV", 4, 92)], found: "งานออกแบบสถาปัตยกรรมและรีวิวโค้ด", reasoning: "ตรงกับ SDEV-R1", conf: 92 },
  [{ type: "Source Code", title: "Architecture Decision Records", description: "เอกสาร ADR 12 ฉบับ", link: "https://git.example.com/eleave/adr", date: "2026-08-28", status: "approved" }],
);
add(
  { id: "W302", employeeId: "E005", projectId: null, title: "สอนงาน Developer ใหม่ 2 คน", description: "จัดโปรแกรม Onboarding และ Pair Programming 3 เดือน", startDate: "2026-05-04", endDate: "2026-07-31", plannedHours: 40, actualHours: 60, workType: "planned", status: "done", outcome: "Developer ใหม่ส่งงานได้เองภายใน 2 เดือน" },
  { jd: "JD-SDEV-v1", align: 88, resp: ["SDEV-R2"], out: false, related: [rp("P-PM", 55, "การพัฒนาทีม")], comps: [m("C-LEAD", 3, 85)], found: "โปรแกรมสอนงานที่มีผลลัพธ์ชัดเจน", reasoning: "ตรงกับ SDEV-R2", conf: 85 },
  [{ type: "Training Material", title: "คู่มือ Onboarding Developer", description: "เอกสารและบันทึกการสอนงาน", link: "https://drive.example.com/onboarding", date: "2026-07-31", status: "approved" }],
);
add(
  { id: "W303", employeeId: "E005", projectId: "PRJ-03", title: "ติดตามความเสี่ยงและนำประชุมรายสัปดาห์ e-Document", description: "นำประชุมรายสัปดาห์และดูแล Risk Register ระหว่างผู้จัดการโครงการลา", startDate: "2026-08-03", endDate: "2026-12-31", plannedHours: 0, actualHours: 48, workType: "additional", status: "in_progress", outcome: "ติดตามความเสี่ยง 14 รายการ" },
  { jd: "JD-SDEV-v1", align: 40, resp: ["SDEV-R3"], out: true, related: [rp("P-PM", 82, "ตรงกับ PM-R2 และ PM-R3")], comps: [m("C-PM", 3, 80), m("C-LEAD", 3, 76)], found: "Risk Register และการนำประชุมรายสัปดาห์", reasoning: "การบริหารความเสี่ยงและนำประชุมโครงการไม่อยู่ใน JD Senior Developer แต่ตรงกับ JD Project Manager ซึ่งเป็นตำแหน่งเป้าหมาย", conf: 80 },
  [{ type: "Risk Register", title: "Risk Register ระบบ e-Document", description: "ทะเบียนความเสี่ยง 14 รายการ", link: "https://drive.example.com/edoc-risk", date: "2026-11-30", status: "approved" }],
);
add(
  { id: "W304", employeeId: "E005", projectId: "PRJ-04", title: "ออกแบบระบบ QR Code ทรัพย์สิน", description: "ออกแบบโครงสร้างข้อมูลและการสแกน QR", startDate: "2026-10-05", endDate: "2026-12-31", plannedHours: 120, actualHours: 70, workType: "planned", status: "in_progress", outcome: "ความคืบหน้า 60%" },
  { jd: "JD-SDEV-v1", align: 93, resp: ["SDEV-R1"], out: false, related: [], comps: [m("C-DEV", 4, 80)], found: "งานออกแบบที่กำลังดำเนินการ", reasoning: "ตรงกับ SDEV-R1", conf: 80, insufficient: true },
);

// ---------------------------------------------------------------------
// AI Development Recommendations (FR-016) — ณัฐธิดา → Senior BA
// ---------------------------------------------------------------------
/** ตัวอย่างคำแนะนำที่คาดหวัง (ใช้ประเมินคุณภาพคำแนะนำของ AI) — คำแนะนำจริงในระบบมาจาก Gemini */
export const expectedRecommendations: Recommendation[] = [
  {
    id: "REC-001", employeeId: "E001", teamId: DEMO_TEAM_ID, targetPositionId: "P-SBA", competencyIds: ["C-PM"], projectId: "PRJ-05",
    title: "รับผิดชอบจัดทำ Project Plan โครงการ IT Helpdesk รุ่นใหม่",
    description: "จัดทำ Project Plan, Timeline และ Milestone ของโครงการที่จะเริ่ม ม.ค. 2570 ร่วมกับหัวหน้างาน",
    difficulty: "ปานกลาง", expectedOutcome: "ยกระดับ Project Management จากระดับ 1 ไประดับ 2–3", evidenceToCreate: ["Project Plan", "Timeline / Milestone"],
    found: "พบโครงการใหม่ PRJ-05 ที่ต้องการ Project Management ระดับ 4 ยังไม่มีผู้ประสานงานโครงการ และทีมยังไม่มีผู้ที่มีหลักฐานถึงระดับนี้",
    reasoning: "Competency Project Management ยังห่างจากระดับที่ JD Senior BA คาดหวัง 2 ระดับ และมีหลักฐานเดิมเพียง 1 รายการ (Project Plan e-Document) งานนี้ต่อยอดจากประสบการณ์เดิมได้โดยตรง",
    confidence: 84, modelVersion: EXPECTED_VERSION, status: "suggested", decidedAt: null,
  },
  {
    id: "REC-002", employeeId: "E001", teamId: DEMO_TEAM_ID, targetPositionId: "P-SBA", competencyIds: ["C-LEAD", "C-PM"], projectId: "PRJ-05",
    title: "นำการประชุมประสานงานรายสัปดาห์ (Weekly Coordination)",
    description: "นำประชุมติดตามงานรายสัปดาห์ระหว่างผู้ใช้และทีมพัฒนา พร้อมสรุป Action Items",
    difficulty: "ปานกลาง", expectedOutcome: "สร้างหลักฐานด้าน Leadership และการติดตามโครงการ", evidenceToCreate: ["Meeting Minutes", "Action Log"],
    found: "ยังไม่พบหลักฐานด้าน Leadership & Coaching ในงานทั้งหมด",
    reasoning: "การนำประชุมเป็นงานจริงที่สร้างหลักฐานได้ทั้ง Leadership และ Project Management และต่อยอดจากจุดแข็งด้าน Stakeholder Communication (ระดับ 4) ที่มีอยู่แล้ว",
    confidence: 80, modelVersion: EXPECTED_VERSION, status: "suggested", decidedAt: null,
  },
  {
    id: "REC-003", employeeId: "E001", teamId: DEMO_TEAM_ID, targetPositionId: "P-SBA", competencyIds: ["C-PM"], projectId: "PRJ-05",
    title: "ติดตามความเสี่ยงโครงการด้วย Risk Register",
    description: "จัดทำและทบทวน Risk Register ทุก 2 สัปดาห์ โดยเรียนรู้จากแนวทางที่คุณอนุชาใช้ในโครงการ e-Document",
    difficulty: "ปานกลาง", expectedOutcome: "เพิ่มหลักฐานด้านการบริหารความเสี่ยง ซึ่งยังไม่พบในงานเดิม", evidenceToCreate: ["Risk Register"],
    found: "JD Senior BA (SBA-R7) ระบุการติดตามความเสี่ยงโครงการ แต่ยังไม่พบหลักฐานด้านนี้",
    reasoning: "งานเดิมด้าน Project Management มีเพียงการจัดทำแผน ยังขาดการบริหารความเสี่ยงซึ่งเป็นตัวบ่งชี้ของระดับ 3",
    confidence: 78, modelVersion: EXPECTED_VERSION, status: "suggested", decidedAt: null,
  },
  {
    id: "REC-004", employeeId: "E001", teamId: DEMO_TEAM_ID, targetPositionId: "P-SBA", competencyIds: ["C-LEAD"], projectId: null,
    title: "เป็นพี่เลี้ยง (Mentor) ให้ BA ที่เข้าร่วมทีมใหม่",
    description: "สอนงานการเขียน Requirement และ UAT ให้ BA ใหม่ในไตรมาส 1/2570 เป็นเวลา 3 เดือน",
    difficulty: "ท้าทาย", expectedOutcome: "สร้างหลักฐาน Leadership & Coaching ระดับ 2–3", evidenceToCreate: ["Mentoring Log", "Training Material"],
    found: "JD Senior BA (SBA-R8) กำหนดให้สอนงาน BA ในทีม และยังไม่พบหลักฐานด้านนี้",
    reasoning: "ณัฐธิดามีจุดแข็งด้าน Requirement (ระดับ 4) และ UAT (ระดับ 3) ซึ่งเหมาะกับการถ่ายทอด และเป็นวิธีสร้างหลักฐาน Leadership จากงานจริง",
    confidence: 74, modelVersion: EXPECTED_VERSION, status: "suggested", decidedAt: null,
  },
  {
    id: "REC-005", employeeId: "E001", teamId: DEMO_TEAM_ID, targetPositionId: "P-SBA", competencyIds: ["C-DATA"], projectId: "PRJ-05",
    title: "ออกแบบ Dashboard ติดตาม SLA ของระบบ Helpdesk",
    description: "กำหนดตัวชี้วัดและออกแบบ Dashboard SLA สำหรับผู้บริหาร",
    difficulty: "ง่าย", expectedOutcome: "ยืนยันระดับ Data Analysis ระดับ 3 เพิ่มเติม", evidenceToCreate: ["Dashboard", "KPI Definition"],
    found: "Data Analysis อยู่ระดับ 2 จาก Evidence ที่รับรองแล้ว และมี Dashboard 1 รายการรอรับรอง",
    reasoning: "งานนี้ใกล้เคียงกับงาน Dashboard การใช้ห้องประชุมที่ทำแล้ว จึงมีโอกาสสำเร็จสูงและสร้างหลักฐานได้เร็ว",
    confidence: 82, modelVersion: EXPECTED_VERSION, status: "suggested", decidedAt: null,
  },
];

export const developmentPlans: DevelopmentPlan[] = [];

export const auditLogs: AuditLog[] = [
  { id: "LOG-SEED-2", teamId: DEMO_TEAM_ID, employeeId: "E001", actorUid: "seed-E002", actorName: "ธนากร สมมุติ", action: "รับรอง Evidence", target: "UAT Report และ Sign-off ระบบลางาน", detail: "สถานะ: รอรับรอง → รับรองแล้ว", modelVersion: null, result: "approved", at: "2026-08-05T10:00:00.000Z" },
];

/** รวม seed ทั้งหมดตาม collection */
export const seedCollections = {
  competencies,
  positions,
  jobDescriptions,
  careerPaths,
  employees,
  projects,
  workItems,
  evidence,
  developmentPlans,
  auditLogs,
} as const;

export type SeedCollectionName = keyof typeof seedCollections;
