"use client";

import Link from "next/link";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Info,
  Link2,
  Pencil,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useData } from "@/context/DataContext";
import { EVIDENCE_STATUS, REVIEW_STATUS, thDate } from "@/lib/format";
import { GAP_LABEL, type GapStatus } from "@/lib/analysis";
import type { Evidence, EvidenceStatus, ReviewStatus, WorkItem } from "@/types";
import { ModelTag } from "./AiStatusBar";
import { codeDictionary, humanize } from "@/lib/humanize";

export function cn(...c: (string | number | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

// ---------------------------------------------------------------------
export function PageHeader({ code, title, subtitle, right }: { code?: string; title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {code && <div className="mb-1 text-xs font-semibold tracking-wider text-royal">{code.replace(/^\d+\s*—\s*/, "")}</div>}
        <h1 className="text-2xl font-semibold text-navy">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Card({ title, icon, right, children, className }: { title?: ReactNode; icon?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("card p-5", className)}>
      {(title || right) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-navy">
            {icon}
            {title}
          </h2>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, hint, tone = "navy", icon }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "navy" | "amber" | "emerald" | "rose" | "blue"; icon?: ReactNode }) {
  const tones = {
    navy: "text-navy",
    amber: "text-amber-600",
    emerald: "text-emerald-600",
    rose: "text-rose-600",
    blue: "text-royal",
  };
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between text-xs font-medium text-slate-500">
        {label}
        {icon}
      </div>
      <div className={cn("mt-2 text-3xl font-semibold tabular-nums", tones[tone])}>{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

export function Badge({ children, tone = "slate", className }: { children: ReactNode; tone?: "slate" | "amber" | "emerald" | "rose" | "blue" | "navy"; className?: string }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700 ring-slate-200",
    amber: "bg-amber-50 text-amber-800 ring-amber-200",
    emerald: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    rose: "bg-rose-50 text-rose-800 ring-rose-200",
    blue: "bg-blue-50 text-blue-800 ring-blue-200",
    navy: "bg-navy text-white ring-navy",
  };
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", tones[tone], className)}>{children}</span>;
}

export function ProgressBar({ value, tone = "blue", className }: { value: number; tone?: "blue" | "emerald" | "amber" | "rose"; className?: string }) {
  const tones = { blue: "bg-royal", emerald: "bg-emerald-500", amber: "bg-amber-500", rose: "bg-rose-500" };
  return (
    <div className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-100", className)}>
      <div className={cn("h-full rounded-full transition-all", tones[tone])} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">{children}</div>;
}

/** ข้อความกำกับ: AI เป็นข้อมูลประกอบ ไม่ใช่คำตัดสิน (BR-007, BR-009) */
export function AIDisclaimer({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-start gap-2 rounded-lg border border-blue-100 bg-blue-50/60 px-3 py-2 text-xs text-blue-900", className)}>
      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        ผลวิเคราะห์ของ AI เป็นข้อมูลประกอบการวางแผนพัฒนา ไม่ใช่ผลประเมินผลงานหรือคำตัดสินเรื่องการเลื่อนตำแหน่ง —
        บุคลากร หัวหน้างาน และ HR เป็นผู้พิจารณา
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------
export function ConfidenceBadge({ value, label = "ความมั่นใจ" }: { value: number; label?: string }) {
  const tone = value >= 80 ? "emerald" : value >= 60 ? "blue" : value > 0 ? "amber" : "slate";
  return (
    <Badge tone={tone}>
      {label} {value > 0 ? `${value}%` : "—"}
    </Badge>
  );
}

const EV_TONE: Record<EvidenceStatus, "slate" | "amber" | "emerald" | "rose"> = { draft: "slate", pending: "amber", approved: "emerald", rejected: "rose" };

export function EvidenceStatusBadge({ status }: { status: EvidenceStatus }) {
  return <Badge tone={EV_TONE[status]}>{EVIDENCE_STATUS[status]}</Badge>;
}

export function EvidenceChip({ ev }: { ev: Evidence }) {
  return (
    <a
      href={ev.link}
      target="_blank"
      rel="noreferrer"
      title={`${ev.type} · ${thDate(ev.date)} · ${EVIDENCE_STATUS[ev.status]}`}
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:underline",
        ev.status === "approved" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : ev.status === "pending" ? "border-amber-200 bg-amber-50 text-amber-800" : "border-slate-200 bg-slate-50 text-slate-600",
      )}
    >
      <FileText className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{ev.title}</span>
      {ev.status === "approved" && <Check className="h-3 w-3 shrink-0" />}
    </a>
  );
}

export function WorkChip({ work }: { work: WorkItem }) {
  return (
    <Link href={`/work?focus=${work.id}`} className="inline-flex max-w-full items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 hover:border-royal hover:text-royal">
      <Link2 className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{work.title}</span>
    </Link>
  );
}

const GAP_TONE: Record<GapStatus, "emerald" | "amber" | "rose" | "slate"> = {
  sufficient: "emerald",
  developing: "amber",
  needs_development: "rose",
  insufficient_evidence: "slate",
};

export function GapStatusBadge({ status }: { status: GapStatus }) {
  return (
    <Badge tone={GAP_TONE[status]}>
      {status === "insufficient_evidence" && <AlertTriangle className="h-3 w-3" />}
      {GAP_LABEL[status]}
    </Badge>
  );
}

const REVIEW_TONE: Record<ReviewStatus, "slate" | "emerald" | "blue" | "rose"> = { pending: "slate", accepted: "emerald", edited: "blue", rejected: "rose" };
export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  return <Badge tone={REVIEW_TONE[status]}>{REVIEW_STATUS[status]}</Badge>;
}

/** แสดงระดับ 0–5 แบบจุด */
export function LevelDots({ level, target, potential }: { level: number; target?: number; potential?: number }) {
  return (
    <div className="flex items-center gap-1" aria-label={`ระดับ ${level}${target ? ` จากเป้าหมาย ${target}` : ""}`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={cn(
            "h-2.5 w-5 rounded-sm",
            i <= level ? "bg-royal" : potential && i <= potential ? "bg-amber-300" : "bg-slate-200",
            target && i === target && "ring-2 ring-navy ring-offset-1",
          )}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------
/**
 * การ์ดอธิบายผล AI (AI-006 / FR-023) — แสดงครบ 4 ส่วน:
 * (a) AI พบอะไร (b) เหตุผล (c) งานและ Evidence ที่ใช้ (d) ความมั่นใจ / ความสอดคล้อง
 */
export function AIExplainCard({
  title,
  found,
  reasoning,
  works = [],
  evidence = [],
  confidence,
  confidenceLabel = "ความมั่นใจ",
  modelVersion,
  insufficient,
  tone = "blue",
  headerRight,
  children,
  defaultOpen = true,
}: {
  title: ReactNode;
  found: ReactNode;
  reasoning: ReactNode;
  works?: WorkItem[];
  evidence?: Evidence[];
  confidence: number;
  confidenceLabel?: string;
  modelVersion?: string;
  insufficient?: boolean;
  tone?: "blue" | "amber" | "emerald" | "rose";
  headerRight?: ReactNode;
  children?: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bar = { blue: "border-l-royal", amber: "border-l-amber-500", emerald: "border-l-emerald-500", rose: "border-l-rose-500" }[tone];
  return (
    <div className={cn("card border-l-4 p-4", bar)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-royal" />
          <div className="font-medium text-navy">{title}</div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {headerRight}
          <ConfidenceBadge value={confidence} label={confidenceLabel} />
          <button className="btn-ghost px-1.5 py-1" onClick={() => setOpen(!open)} aria-label={open ? "ย่อ" : "ขยาย"}>
            {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="mt-3 grid gap-3 text-sm md:grid-cols-2">
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Search className="h-3.5 w-3.5" /> {modelVersion === "manual" ? "สิ่งที่คนระบุ" : modelVersion === "rule-fallback" ? "ระบบพบอะไร (ไม่ใช้ AI)" : "AI พบอะไร"}
            </div>
            <div className="text-slate-700">{found}</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Brain className="h-3.5 w-3.5" /> เหตุผล
            </div>
            <div className="text-slate-700">{reasoning}</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3 md:col-span-2">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
              <Link2 className="h-3.5 w-3.5" /> งานและ Evidence ที่ใช้อ้างอิง
            </div>
            {works.length === 0 && evidence.length === 0 ? (
              <div className="flex items-center gap-1.5 text-xs text-amber-700">
                <AlertTriangle className="h-3.5 w-3.5" /> ยังไม่มีหลักฐานเพียงพอ
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {works.map((w) => (
                  <WorkChip key={w.id} work={w} />
                ))}
                {evidence.map((e) => (
                  <EvidenceChip key={e.id} ev={e} />
                ))}
              </div>
            )}
          </div>
          {insufficient && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800 md:col-span-2">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ข้อมูลยังไม่เพียงพอ ระบบจะยังไม่นำผลนี้ไปใช้ยืนยันระดับความสามารถจนกว่าจะมี Evidence ที่ได้รับการรับรอง
            </div>
          )}
          {modelVersion && (
            <div className="md:col-span-2">
              <ModelTag modelVersion={modelVersion} />
            </div>
          )}
        </div>
      )}
      {children && <div className="mt-3 border-t border-slate-100 pt-3">{children}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------
/** ยอมรับ / แก้ไข / ปฏิเสธ ผล AI (FR-024) */
export function ReviewActions({
  status,
  onDecide,
  editLabel,
  editValue,
  editOptions,
}: {
  status: ReviewStatus;
  onDecide: (status: ReviewStatus, note: string, value?: boolean) => Promise<void> | void;
  editLabel?: string;
  editValue?: boolean;
  editOptions?: [string, string]; // [label when true, label when false]
}) {
  const [mode, setMode] = useState<"none" | "edit" | "reject">("none");
  const [note, setNote] = useState("");
  const [val, setVal] = useState<boolean>(editValue ?? false);
  const [busy, setBusy] = useState(false);
  const run = async (s: ReviewStatus, v?: boolean) => {
    setBusy(true);
    try {
      await onDecide(s, note, v);
      setMode("none");
      setNote("");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500">การตรวจสอบโดยคน:</span>
        <ReviewStatusBadge status={status} />
        <div className="ml-auto flex flex-wrap gap-2">
          <button className="btn-success px-2.5 py-1.5 text-xs" disabled={busy} onClick={() => run("accepted")}>
            <Check className="h-3.5 w-3.5" /> ยอมรับ
          </button>
          {editOptions && (
            <button className="btn-outline px-2.5 py-1.5 text-xs" disabled={busy} onClick={() => setMode(mode === "edit" ? "none" : "edit")}>
              <Pencil className="h-3.5 w-3.5" /> แก้ไข
            </button>
          )}
          <button className="btn-danger px-2.5 py-1.5 text-xs" disabled={busy} onClick={() => setMode(mode === "reject" ? "none" : "reject")}>
            <X className="h-3.5 w-3.5" /> ปฏิเสธ
          </button>
        </div>
      </div>
      {mode !== "none" && (
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          {mode === "edit" && editOptions && (
            <div>
              <div className="label">{editLabel}</div>
              <div className="flex gap-2">
                {[true, false].map((b) => (
                  <button key={String(b)} className={cn("btn px-2.5 py-1.5 text-xs", val === b ? "bg-navy text-white" : "border border-slate-300 bg-white")} onClick={() => setVal(b)}>
                    {b ? editOptions[0] : editOptions[1]}
                  </button>
                ))}
              </div>
            </div>
          )}
          <textarea className="input" rows={2} placeholder={mode === "reject" ? "เหตุผลที่ปฏิเสธ (ช่วยให้ระบบเรียนรู้)" : "หมายเหตุการแก้ไข"} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex justify-end gap-2">
            <button className="btn-ghost text-xs" onClick={() => setMode("none")}>ยกเลิก</button>
            <button className={mode === "reject" ? "btn-danger text-xs" : "btn-primary text-xs"} disabled={busy} onClick={() => run(mode === "reject" ? "rejected" : "edited", mode === "edit" ? val : undefined)}>
              ยืนยัน{mode === "reject" ? "การปฏิเสธ" : "การแก้ไข"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/40 p-4 pt-16" onClick={onClose}>
      <div className={cn("card w-full p-5", wide ? "max-w-2xl" : "max-w-lg")} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-navy">{title}</h3>
          <button className="btn-ghost px-1.5 py-1" onClick={onClose} aria-label="ปิด">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** แถบบอกว่ากำลังดูข้อมูลของใคร (สำหรับหัวหน้า) */
export function SubjectBanner() {
  const { subject, isManager } = useData();
  if (!isManager || !subject) return null;
  return (
    <div className="mb-4 flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">
      <Info className="h-4 w-4" />
      คุณกำลังดูข้อมูลของ <b>{subject.name}</b> ในฐานะหัวหน้างาน — เปลี่ยนบุคลากรได้จากแถบด้านบน
    </div>
  );
}

export function Loading({ text = "กำลังโหลดข้อมูล..." }: { text?: string }) {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-slate-500">
      <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-royal border-t-transparent" />
      {text}
    </div>
  );
}

/** แปลงรหัสภายใน (เช่น JD-QA-v1, C-REQ) ในข้อความของ AI ที่บันทึกไว้ก่อนหน้า ให้เป็นชื่อที่อ่านเข้าใจตอนแสดงผล */
export function useHumanize() {
  const { ds } = useData();
  const dict = useMemo(() => codeDictionary(ds), [ds.competencies, ds.positions, ds.projects, ds.jobDescriptions]); // eslint-disable-line react-hooks/exhaustive-deps
  return useCallback((t: string | null | undefined) => (t ? humanize(t, dict) : ""), [dict]);
}
