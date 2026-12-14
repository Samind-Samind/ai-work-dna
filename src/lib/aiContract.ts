// รูปแบบข้อมูลที่ส่งระหว่าง browser ↔ API route ของ AI (ใช้ร่วมกันทั้งสองฝั่ง)
import type { CompetencyMapping, JobDescription, RelatedPosition } from "@/types";

export interface CompetencyRef {
  id: string;
  name: string;
  levels: string[];
}

export interface WorkInput {
  workId: string;
  title: string;
  description: string;
  outcome: string;
  workType: string;
  status: string;
  actualHours: number;
  projectName: string | null;
}

/** วิเคราะห์งานของบุคลากรหนึ่งคน ครั้งละไม่เกิน MAX_WORKS_PER_CALL งาน */
export interface AnalyzeWorkRequest {
  currentPositionTitle: string;
  currentJd: JobDescription;
  otherJds: { positionId: string; positionTitle: string; jd: JobDescription }[];
  competencies: CompetencyRef[];
  works: WorkInput[];
}

export const MAX_WORKS_PER_CALL = 6;

export interface AnalyzeWorkResult {
  workId: string;
  currentJdAlignment: number;
  matchedResponsibilityIds: string[];
  isOutOfJd: boolean;
  relatedPositions: RelatedPosition[];
  competencies: CompetencyMapping[];
  found: string;
  reasoning: string;
  confidence: number;
  insufficientData: boolean;
}

export interface AnalyzeWorkResponse {
  results: AnalyzeWorkResult[];
  modelVersion: string;
}

export interface RecommendRequest {
  employeeName: string;
  currentPositionTitle: string;
  targetPositionId: string;
  targetPositionTitle: string;
  targetJd: JobDescription;
  gaps: { competencyId: string; name: string; current: number; required: number; status: string; evidenceExamples: string[] }[];
  strengths: string[];
  projects: { id: string; name: string; description: string; status: string; startDate: string; requiredCompetencies: { competencyId: string; level: number }[]; issues: string[] }[];
  existingTitles: string[];
}

export interface RecommendItem {
  title: string;
  description: string;
  competencyIds: string[];
  projectId: string | null;
  difficulty: "ง่าย" | "ปานกลาง" | "ท้าทาย";
  expectedOutcome: string;
  evidenceToCreate: string[];
  found: string;
  reasoning: string;
  confidence: number;
}

export interface RecommendResult {
  items: RecommendItem[];
  modelVersion: string;
}
