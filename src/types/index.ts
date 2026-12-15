// ===== AI WorkDNA — Domain types (requirement §11) =====

export type Role = "employee" | "manager";

export type CompetencyId = string;
export type PositionId = string;

export interface Competency {
  id: CompetencyId;
  name: string;
  nameTh: string;
  description: string;
  levels: string[]; // index 0 => level 1
  indicators: string[];
  evidenceExamples: string[];
}

export interface Position {
  id: PositionId;
  title: string;
  titleTh: string;
  level: string;
  department: string;
}

export interface JDResponsibility {
  id: string;
  text: string;
  competencyIds: CompetencyId[];
}

export interface JobDescription {
  id: string;
  positionId: PositionId;
  version: string;
  effectiveDate: string;
  active: boolean;
  summary: string;
  responsibilities: JDResponsibility[];
  competencies: { competencyId: CompetencyId; expectedLevel: number }[];
}

export interface Employee {
  id: string;
  code: string;
  name: string;
  nickname: string;
  email: string;
  department: string;
  teamId: string;
  positionId: PositionId;
  level: string;
  managerId: string | null;
  targetPositionId: PositionId | null;
  role: Role;
}

export type ProjectStatus = "planning" | "in_progress" | "completed";

export interface Milestone {
  name: string;
  plannedDate: string;
  actualDate: string | null;
  done: boolean;
}

export interface Project {
  id: string;
  code: string;
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
  ownerId: string;
  teamId: string;
  memberIds: string[];
  features: number;
  plannedHours: number;
  actualHours: number;
  progress: number; // 0-100
  milestones: Milestone[];
  issues: string[];
  requiredCompetencies: { competencyId: CompetencyId; level: number }[];
}

export type WorkStatus = "done" | "in_progress" | "not_started";
export type WorkType = "planned" | "urgent" | "additional";

export interface WorkItem {
  id: string;
  employeeId: string;
  teamId: string;
  projectId: string | null;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  plannedHours: number;
  actualHours: number;
  workType: WorkType;
  status: WorkStatus;
  outcome: string;
  links: string[];
  note: string;
  createdAt: string;
  createdBy: string;
}

export type EvidenceStatus = "draft" | "pending" | "approved" | "rejected";

export interface Evidence {
  id: string;
  employeeId: string;
  teamId: string;
  workItemId: string;
  projectId: string | null;
  type: string;
  title: string;
  description: string;
  link: string;
  date: string;
  status: EvidenceStatus;
  reviewerId: string | null;
  reviewedAt: string | null;
  reviewNote: string;
  createdAt: string;
}

export type ReviewStatus = "pending" | "accepted" | "edited" | "rejected";

export interface CompetencyMapping {
  competencyId: CompetencyId;
  level: number;
  confidence: number;
}

export interface RelatedPosition {
  positionId: PositionId;
  alignment: number;
  reason: string;
}

/** AI Analysis of a single work item (FR-008/009/010/011, AI-006) */
export interface WorkAnalysis {
  id: string;
  workItemId: string;
  employeeId: string;
  teamId: string;
  modelVersion: string;
  createdAt: string;
  currentJdId: string;
  currentJdAlignment: number;
  matchedResponsibilityIds: string[];
  isOutOfJd: boolean;
  /** ผลเดิมของ AI ก่อนคนแก้ไข (ใช้คืนค่าตอน Reset Demo) */
  aiIsOutOfJd?: boolean;
  /** ผลเดิมของ AI ก่อนคนกำหนดการจับคู่เอง (ใช้คืนค่าตอน Reset) */
  aiOriginal?: Omit<WorkAnalysis, "aiOriginal" | "reviewStatus" | "reviewNote" | "reviewedBy" | "reviewedAt">;
  relatedPositions: RelatedPosition[];
  competencies: CompetencyMapping[];
  found: string;
  reasoning: string;
  confidence: number;
  insufficientData: boolean;
  reviewStatus: ReviewStatus;
  reviewNote: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export type RecommendationStatus = "suggested" | "accepted" | "rejected";

/** AI development work recommendation (FR-016, AI-005) */
export interface Recommendation {
  id: string;
  employeeId: string;
  teamId: string;
  targetPositionId: PositionId;
  competencyIds: CompetencyId[];
  projectId: string | null;
  title: string;
  description: string;
  difficulty: "ง่าย" | "ปานกลาง" | "ท้าทาย";
  expectedOutcome: string;
  evidenceToCreate: string[];
  found: string;
  reasoning: string;
  confidence: number;
  modelVersion: string;
  status: RecommendationStatus;
  decidedAt: string | null;
}

export type PlanStatus = "draft" | "submitted" | "approved" | "returned";

export interface PlanItem {
  recommendationId: string | null;
  title: string;
  competencyId: CompetencyId;
  targetLevel: number;
  dueDate: string;
  progress: number;
}

export interface DevelopmentPlan {
  id: string;
  employeeId: string;
  teamId: string;
  targetPositionId: PositionId;
  goal: string;
  items: PlanItem[];
  targetDate: string;
  status: PlanStatus;
  managerNote: string;
  approvedBy: string | null;
  updatedAt: string;
}

export interface CareerPath {
  id: string;
  fromPositionId: PositionId;
  toPositionId: PositionId;
  pathType: "vertical" | "lateral";
  note: string;
}

export interface AuditLog {
  id: string;
  teamId: string;
  employeeId: string | null; // subject
  actorUid: string;
  actorName: string;
  action: string;
  target: string;
  detail: string;
  modelVersion: string | null;
  result: "approved" | "rejected" | "info" | "edited";
  at: string;
}

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string | null;
  employeeId: string;
  role: Role;
  teamId: string;
  linkedBy: "email" | "demo-persona";
  lastLoginAt: string;
}
