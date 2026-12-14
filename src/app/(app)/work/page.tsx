"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Circle, Clock, FolderKanban, Paperclip, Plus } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData } from "@/context/DataContext";
import { analysisOf, evidenceOf, timelineOf, workload, worksOf, type Timeline } from "@/lib/analysis";
import { CHART, EVIDENCE_TYPES, WORK_STATUS, WORK_TYPE, thDate } from "@/lib/format";
import { Badge, Card, EmptyState, EvidenceChip, EvidenceStatusBadge, Modal, PageHeader, ProgressBar, StatCard, SubjectBanner, cn } from "@/components/ui";
import type { WorkItem, WorkStatus, WorkType } from "@/types";

type Filter = "all" | Timeline | "urgent" | "additional";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "ทั้งหมด" },
  { id: "past", label: "งานในอดีต" },
  { id: "current", label: "งานปัจจุบัน" },
  { id: "future", label: "งานที่จะเกิดขึ้น" },
  { id: "urgent", label: "งานแทรก / งานด่วน" },
  { id: "additional", label: "งานเพิ่มเติม" },
];

function WorkPageInner() {
  const { ds, subject, addWorkItem, addEvidence, submitEvidence, updateWorkStatus } = useData();
  const params = useSearchParams();
  const focus = params.get("focus");
  const [filter, setFilter] = useState<Filter>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [evFor, setEvFor] = useState<WorkItem | null>(null);

  useEffect(() => {
    if (focus) setTimeout(() => document.getElementById(focus)?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
  }, [focus]);

  const works = useMemo(() => (subject ? worksOf(ds, subject.id).sort((a, b) => b.startDate.localeCompare(a.startDate)) : []), [ds, subject]);
  if (!subject) return null;

  const shown = works.filter((w) => (filter === "all" ? true : filter === "urgent" || filter === "additional" ? w.workType === filter : timelineOf(w) === filter));
  const wl = workload(ds, subject.id);
  const projIds = new Set(works.map((w) => w.projectId).filter(Boolean));
  const projects = ds.projects.filter((p) => projIds.has(p.id));
  const projName = (id: string | null) => ds.projects.find((p) => p.id === id)?.name ?? "ไม่อยู่ภายใต้ Project";

  const hoursByProject = projects.map((p) => {
    const ws = works.filter((w) => w.projectId === p.id);
    return {
      name: p.code,
      planned: ws.filter((w) => w.workType === "planned").reduce((s, w) => s + w.actualHours, 0),
      urgent: ws.filter((w) => w.workType === "urgent").reduce((s, w) => s + w.actualHours, 0),
      additional: ws.filter((w) => w.workType === "additional").reduce((s, w) => s + w.actualHours, 0),
    };
  });

  return (
    <div>
      <SubjectBanner />
      <PageHeader
        code="02 — MY WORK / PROJECT OVERVIEW"
        title="งานและโครงการ"
        subtitle="งานอดีต ปัจจุบัน อนาคต และงานแทรก — ข้อมูลตั้งต้นของการวิเคราะห์ทั้งหมด"
        right={
          <button className="btn-primary" onClick={() => setShowAdd(true)}>
            <Plus className="h-4 w-4" /> บันทึกงานใหม่
          </button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="ชั่วโมงทำงาน (รอบ 12 เดือน)" value={wl.total.toLocaleString()} hint="ชั่วโมงจริงจากงานที่บันทึก" />
        <StatCard label="งานแทรก / งานด่วน" value={`${wl.urgent} ชม.`} tone="amber" hint={`${works.filter((w) => w.workType === "urgent").length} งาน`} />
        <StatCard label="งานเพิ่มเติม" value={`${wl.additional} ชม.`} tone="amber" hint={`${works.filter((w) => w.workType === "additional").length} งาน`} />
        <StatCard label="สัดส่วนงานนอกแผน" value={`${wl.outOfPlanPct}%`} tone={wl.overloaded ? "rose" : "emerald"} hint={wl.overloaded ? "สูง ควรพิจารณาการกระจายงาน" : "อยู่ในระดับปกติ"} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <div className="mb-3 flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button key={f.id} onClick={() => setFilter(f.id)} className={cn("rounded-full px-3 py-1 text-xs font-medium", filter === f.id ? "bg-navy text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50")}>
                {f.label}
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {shown.length === 0 && <EmptyState>ไม่มีงานในหมวดนี้</EmptyState>}
            {shown.map((w) => {
              const a = analysisOf(ds, w.id);
              const evs = evidenceOf(ds, w.id);
              return (
                <div key={w.id} id={w.id} className={cn("card p-4", focus === w.id && "ring-2 ring-royal")}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-medium text-navy">{w.title}</div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {projName(w.projectId)} · {thDate(w.startDate)} – {thDate(w.endDate)}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Badge tone={w.workType === "planned" ? "slate" : "amber"}>{WORK_TYPE[w.workType]}</Badge>
                      {a && a.reviewStatus !== "rejected" && (a.isOutOfJd ? <Badge tone="amber">นอก JD</Badge> : <Badge tone="emerald">ตาม JD {a.currentJdAlignment}%</Badge>)}
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">{w.description}</p>
                  {w.outcome && <p className="mt-1 text-sm text-slate-700"><span className="text-slate-500">ผลลัพธ์:</span> {w.outcome}</p>}
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> แผน {w.plannedHours} ชม. · จริง {w.actualHours} ชม.</span>
                    <label className="flex items-center gap-1">
                      สถานะ
                      <select className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs" value={w.status} onChange={(e) => updateWorkStatus(w.id, e.target.value as WorkStatus)}>
                        {(Object.keys(WORK_STATUS) as WorkStatus[]).map((s) => <option key={s} value={s}>{WORK_STATUS[s]}</option>)}
                      </select>
                    </label>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                    {evs.map((e) => (
                      <span key={e.id} className="flex items-center gap-1">
                        <EvidenceChip ev={e} />
                        {e.status !== "approved" && <EvidenceStatusBadge status={e.status} />}
                        {e.status === "draft" && <button className="text-xs text-royal hover:underline" onClick={() => submitEvidence(e.id)}>ส่งขอรับรอง</button>}
                      </span>
                    ))}
                    {evs.length === 0 && <span className="text-xs text-amber-700">ยังไม่มี Evidence</span>}
                    <button className="btn-ghost ml-auto px-2 py-1 text-xs" onClick={() => setEvFor(w)}>
                      <Paperclip className="h-3.5 w-3.5" /> แนบ Evidence
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-6">
          <Card title="ชั่วโมงตามประเภทงานต่อ Project" icon={<FolderKanban className="h-4 w-4 text-royal" />}>
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={hoursByProject} margin={{ left: -20, right: 8 }}>
                  <CartesianGrid vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748B" }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: "#F1F5F9" }} formatter={(v: number) => `${v} ชม.`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="planned" name="ตามแผน" stackId="a" fill={CHART.planned} stroke="#fff" strokeWidth={2} />
                  <Bar dataKey="urgent" name="งานแทรก" stackId="a" fill={CHART.urgent} stroke="#fff" strokeWidth={2} />
                  <Bar dataKey="additional" name="งานเพิ่มเติม" stackId="a" fill={CHART.additional} stroke="#fff" strokeWidth={2} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {projects.map((p) => (
            <Card key={p.id} title={p.name} right={<Badge tone={p.status === "completed" ? "emerald" : p.status === "planning" ? "slate" : "blue"}>{p.status === "completed" ? "เสร็จสิ้น" : p.status === "planning" ? "วางแผน" : "กำลังดำเนินการ"}</Badge>}>
              <div className="text-xs text-slate-500">{thDate(p.startDate)} – {thDate(p.endDate)} · {p.features} หน้าจอ/Feature</div>
              <ProgressBar value={p.progress} className="mt-2" tone={p.status === "completed" ? "emerald" : "blue"} />
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded bg-slate-50 p-2">ชั่วโมงตามแผน <b className="block text-sm text-navy">{p.plannedHours.toLocaleString()}</b></div>
                <div className="rounded bg-slate-50 p-2">ชั่วโมงจริง <b className={cn("block text-sm", p.actualHours > p.plannedHours ? "text-rose-600" : "text-navy")}>{p.actualHours.toLocaleString()}</b></div>
              </div>
              <ul className="mt-3 space-y-1.5">
                {p.milestones.map((m) => (
                  <li key={m.name} className="flex items-center gap-2 text-xs">
                    {m.done ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Circle className="h-3.5 w-3.5 text-slate-300" />}
                    <span className="flex-1 text-slate-700">{m.name}</span>
                    <span className="text-slate-500">{thDate(m.actualDate ?? m.plannedDate)}</span>
                  </li>
                ))}
              </ul>
              {p.issues.length > 0 && <div className="mt-3 rounded bg-amber-50 p-2 text-xs text-amber-800">ปัญหา: {p.issues.join(" · ")}</div>}
            </Card>
          ))}
        </div>
      </div>

      <AddWorkModal open={showAdd} onClose={() => setShowAdd(false)} onSave={addWorkItem} projects={ds.projects} />
      <AddEvidenceModal work={evFor} onClose={() => setEvFor(null)} onSave={addEvidence} />
    </div>
  );
}

function AddWorkModal({ open, onClose, onSave, projects }: { open: boolean; onClose: () => void; onSave: ReturnType<typeof useData>["addWorkItem"]; projects: { id: string; name: string }[] }) {
  const empty = { title: "", description: "", projectId: "", startDate: "2026-12-01", endDate: "2026-12-31", plannedHours: 0, actualHours: 0, workType: "planned" as WorkType, status: "in_progress" as WorkStatus, outcome: "", note: "", link: "" };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f, v: string | number) => setF((s) => ({ ...s, [k]: v }));
  const save = async () => {
    if (!f.title.trim()) return setErr("กรุณาระบุชื่องาน");
    setBusy(true);
    setErr("");
    try {
      await onSave({ ...f, projectId: f.projectId || null });
      setF(empty);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="บันทึกงานใหม่" wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">ชื่องาน *</label><input className="input" value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="เช่น ออกแบบ Wireframe หน้าจอแจ้งปัญหา" /></div>
        <div className="sm:col-span-2"><label className="label">รายละเอียด</label><textarea className="input" rows={3} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="อธิบายสิ่งที่ทำ — AI ใช้ความหมายของรายละเอียดนี้ในการวิเคราะห์" /></div>
        <div><label className="label">Project</label><select className="input" value={f.projectId} onChange={(e) => set("projectId", e.target.value)}><option value="">ไม่อยู่ภายใต้ Project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
        <div><label className="label">ประเภทงาน</label><select className="input" value={f.workType} onChange={(e) => set("workType", e.target.value)}>{(Object.keys(WORK_TYPE) as WorkType[]).map((t) => <option key={t} value={t}>{WORK_TYPE[t]}</option>)}</select></div>
        <div><label className="label">วันที่เริ่ม</label><input type="date" className="input" value={f.startDate} onChange={(e) => set("startDate", e.target.value)} /></div>
        <div><label className="label">วันที่สิ้นสุด</label><input type="date" className="input" value={f.endDate} onChange={(e) => set("endDate", e.target.value)} /></div>
        <div><label className="label">ชั่วโมงตามแผน</label><input type="number" min={0} className="input" value={f.plannedHours} onChange={(e) => set("plannedHours", Number(e.target.value))} /></div>
        <div><label className="label">ชั่วโมงจริง</label><input type="number" min={0} className="input" value={f.actualHours} onChange={(e) => set("actualHours", Number(e.target.value))} /></div>
        <div><label className="label">สถานะ</label><select className="input" value={f.status} onChange={(e) => set("status", e.target.value)}>{(Object.keys(WORK_STATUS) as WorkStatus[]).map((s) => <option key={s} value={s}>{WORK_STATUS[s]}</option>)}</select></div>
        <div><label className="label">ลิงก์ที่เกี่ยวข้อง</label><input className="input" value={f.link} onChange={(e) => set("link", e.target.value)} placeholder="https://" /></div>
        <div className="sm:col-span-2"><label className="label">ผลลัพธ์</label><input className="input" value={f.outcome} onChange={(e) => set("outcome", e.target.value)} /></div>
        <div className="sm:col-span-2"><label className="label">หมายเหตุ</label><input className="input" value={f.note} onChange={(e) => set("note", e.target.value)} /></div>
      </div>
      <p className="mt-3 text-xs text-slate-500">หลังบันทึก AI จะวิเคราะห์งานเบื้องต้นทันที และคุณตรวจสอบ / แก้ไขผลได้ที่หน้า AI Work Mapping</p>
      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>ยกเลิก</button>
        <button className="btn-primary" disabled={busy} onClick={save}>{busy ? "กำลังบันทึกและวิเคราะห์..." : "บันทึกงาน"}</button>
      </div>
    </Modal>
  );
}

function AddEvidenceModal({ work, onClose, onSave }: { work: WorkItem | null; onClose: () => void; onSave: ReturnType<typeof useData>["addEvidence"] }) {
  const [f, setF] = useState({ type: "Report", title: "", description: "", link: "", date: "2026-12-14" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f, v: string) => setF((s) => ({ ...s, [k]: v }));
  const save = async (submit: boolean) => {
    if (!work) return;
    if (!f.title.trim()) return setErr("กรุณาระบุชื่อ Evidence");
    setBusy(true);
    setErr("");
    try {
      await onSave({ ...f, workItemId: work.id, submit });
      setF({ type: "Report", title: "", description: "", link: "", date: "2026-12-14" });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={!!work} onClose={onClose} title="แนบ Evidence">
      <div className="mb-3 rounded bg-slate-50 p-2 text-xs text-slate-600">เชื่อมกับงาน: <b>{work?.title}</b></div>
      <div className="grid gap-3">
        <div><label className="label">ประเภท</label><select className="input" value={f.type} onChange={(e) => set("type", e.target.value)}>{EVIDENCE_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
        <div><label className="label">ชื่อ Evidence *</label><input className="input" value={f.title} onChange={(e) => set("title", e.target.value)} /></div>
        <div><label className="label">ไฟล์ / ลิงก์</label><input className="input" value={f.link} onChange={(e) => set("link", e.target.value)} placeholder="ลิงก์ Google Drive, Figma ฯลฯ" /></div>
        <div><label className="label">รายละเอียด</label><textarea className="input" rows={2} value={f.description} onChange={(e) => set("description", e.target.value)} /></div>
        <div><label className="label">วันที่</label><input type="date" className="input" value={f.date} onChange={(e) => set("date", e.target.value)} /></div>
      </div>
      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-outline" disabled={busy} onClick={() => save(false)}>บันทึกร่าง</button>
        <button className="btn-primary" disabled={busy} onClick={() => save(true)}>บันทึกและส่งให้หัวหน้ารับรอง</button>
      </div>
    </Modal>
  );
}

export default function WorkPage() {
  return (
    <Suspense>
      <WorkPageInner />
    </Suspense>
  );
}
