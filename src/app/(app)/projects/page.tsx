"use client";

import { useState } from "react";
import { CheckCircle2, Circle, FolderKanban, Pencil, Plus, Trash2, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { newId } from "@/lib/db";
import { PROJECT_STATUS, thDate } from "@/lib/format";
import { Badge, Card, EmptyState, LevelDots, Modal, PageHeader, ProgressBar, cn } from "@/components/ui";
import type { Competency, Employee, Project, ProjectStatus } from "@/types";

const STATUS_TONE: Record<ProjectStatus, "slate" | "blue" | "emerald"> = { planning: "slate", in_progress: "blue", completed: "emerald" };

export default function ProjectsPage() {
  const { ds, isManager } = useData();
  const { account } = useAuth();
  const [filter, setFilter] = useState<ProjectStatus | "all">("all");
  const [editing, setEditing] = useState<{ project: Project; isNew: boolean } | null>(null);
  if (!account) return null;

  const team = ds.employees.filter((e) => e.teamId === account.teamId);
  const name = (id: string) => ds.employees.find((e) => e.id === id)?.name.split(" ")[0] ?? id;
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;
  const projects = ds.projects
    .filter((p) => p.teamId === account.teamId)
    .filter((p) => filter === "all" || p.status === filter)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  // ชั่วโมงจริงจากงานที่บันทึกในระบบ (มองเห็นตามสิทธิ์)
  const loggedHours = (pid: string) => ds.workItems.filter((w) => w.projectId === pid).reduce((s, w) => s + w.actualHours, 0);

  const createNew = () =>
    setEditing({
      isNew: true,
      project: {
        id: newId("PRJ"),
        code: "",
        name: "",
        description: "",
        startDate: new Date().toISOString().slice(0, 10),
        endDate: "",
        status: "planning",
        ownerId: account.employeeId,
        teamId: account.teamId,
        memberIds: [],
        features: 0,
        plannedHours: 0,
        actualHours: 0,
        progress: 0,
        milestones: [],
        issues: [],
        requiredCompetencies: [],
      },
    });

  return (
    <div>
      <PageHeader
        title="โครงการ"
        subtitle={
          isManager
            ? "จัดการ Project ของทีม (FR-007) — Competency ที่ Project ต้องการใช้คำนวณความสามารถที่ทีมยังขาดในอนาคต และให้ AI ค้นหางานพัฒนา"
            : "Project ของทีม — งานที่บันทึกภายใต้ Project ใช้ประกอบการวิเคราะห์ของ AI"
        }
        right={
          isManager && (
            <button className="btn-primary" onClick={createNew}>
              <Plus className="h-4 w-4" /> สร้างโครงการใหม่
            </button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {([["all", "ทั้งหมด"], ...Object.entries(PROJECT_STATUS)] as [ProjectStatus | "all", string][]).map(([id, l]) => (
          <button key={id} onClick={() => setFilter(id)} className={cn("rounded-full px-3 py-1 text-xs font-medium", filter === id ? "bg-navy text-white" : "bg-white text-slate-600 ring-1 ring-slate-200")}>
            {l}
          </button>
        ))}
      </div>

      {projects.length === 0 && <EmptyState>ไม่มี Project</EmptyState>}
      <div className="grid gap-4 lg:grid-cols-2">
        {projects.map((p) => {
          const logged = loggedHours(p.id);
          return (
            <Card
              key={p.id}
              icon={<FolderKanban className="h-4 w-4 text-royal" />}
              title={p.name}
              right={
                <div className="flex items-center gap-2">
                  <Badge tone={STATUS_TONE[p.status]}>{PROJECT_STATUS[p.status]}</Badge>
                  {isManager && (
                    <button className="btn-ghost px-1.5 py-1" aria-label={`แก้ไข ${p.name}`} onClick={() => setEditing({ project: structuredClone(p), isNew: false })}>
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                </div>
              }
            >
              <div className="text-xs text-slate-500">
                {p.code && <>{p.code} · </>}
                {thDate(p.startDate)} – {p.endDate ? thDate(p.endDate) : "ยังไม่กำหนด"} · {p.features} หน้าจอ/Feature
              </div>
              {p.description && <p className="mt-2 text-sm text-slate-700">{p.description}</p>}
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <span className="w-24">ความคืบหน้า {p.progress}%</span>
                <ProgressBar value={p.progress} tone={p.status === "completed" ? "emerald" : "blue"} />
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded bg-slate-50 p-2">ชั่วโมงตามแผน <b className="block text-sm text-navy">{p.plannedHours.toLocaleString()}</b></div>
                <div className="rounded bg-slate-50 p-2">
                  ชั่วโมงจริง <b className={cn("block text-sm", p.actualHours > p.plannedHours && p.plannedHours > 0 ? "text-rose-600" : "text-navy")}>{p.actualHours.toLocaleString()}</b>
                  {logged > 0 && <span className="text-slate-400">บันทึกเป็นงานในระบบ {logged.toLocaleString()} ชม.</span>}
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
                <Users className="h-3.5 w-3.5 text-slate-400" />
                <span className="text-slate-500">ผู้รับผิดชอบ {name(p.ownerId)} · สมาชิก:</span>
                {p.memberIds.length ? p.memberIds.map((m) => <Badge key={m} tone="slate">{name(m)}</Badge>) : <span className="text-slate-400">-</span>}
              </div>
              {p.milestones.length > 0 && (
                <ul className="mt-3 space-y-1.5">
                  {p.milestones.map((m, i) => (
                    <li key={`${m.name}-${i}`} className="flex items-center gap-2 text-xs">
                      {m.done ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : <Circle className="h-3.5 w-3.5 text-slate-300" />}
                      <span className="flex-1 text-slate-700">{m.name}</span>
                      <span className="text-slate-500">{thDate(m.actualDate ?? m.plannedDate)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {p.requiredCompetencies.length > 0 && (
                <div className="mt-3">
                  <div className="mb-1 text-xs font-semibold text-slate-500">Competency ที่ Project ต้องการ</div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {p.requiredCompetencies.map((r) => (
                      <div key={r.competencyId} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-2 py-1 text-xs">
                        <span>{compName(r.competencyId)}</span>
                        <LevelDots level={r.level} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {p.issues.length > 0 && <div className="mt-3 rounded bg-amber-50 p-2 text-xs text-amber-800">ประเด็น: {p.issues.join(" · ")}</div>}
            </Card>
          );
        })}
      </div>

      {editing && (
        <ProjectEditor key={editing.project.id} initial={editing.project} isNew={editing.isNew} team={team} competencies={ds.competencies} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}

function ProjectEditor({
  initial,
  isNew,
  team,
  competencies,
  onClose,
}: {
  initial: Project;
  isNew: boolean;
  team: Employee[];
  competencies: Competency[];
  onClose: () => void;
}) {
  const { saveProject } = useData();
  const [p, setP] = useState<Project>(initial);
  const [issues, setIssues] = useState(initial.issues.join("\n"));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = <K extends keyof Project>(k: K, v: Project[K]) => setP((s) => ({ ...s, [k]: v }));
  const num = (v: string) => Math.max(0, Number(v) || 0);
  const unusedComp = competencies.find((c) => !p.requiredCompetencies.some((r) => r.competencyId === c.id));

  const save = async () => {
    if (!p.name.trim()) return setErr("กรุณาระบุชื่อ Project");
    if (p.endDate && p.endDate < p.startDate) return setErr("วันที่สิ้นสุดต้องไม่ก่อนวันที่เริ่ม");
    if (p.milestones.some((m) => !m.name.trim() || !m.plannedDate)) return setErr("กรุณาระบุชื่อและวันที่ของ Milestone ให้ครบ");
    if (new Set(p.requiredCompetencies.map((r) => r.competencyId)).size !== p.requiredCompetencies.length) return setErr("มี Competency ซ้ำกัน");
    setBusy(true);
    setErr("");
    try {
      await saveProject(
        {
          ...p,
          name: p.name.trim(),
          progress: Math.min(100, p.progress),
          memberIds: Array.from(new Set([...p.memberIds, p.ownerId])),
          issues: issues.split("\n").map((s) => s.trim()).filter(Boolean),
        },
        isNew,
      );
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={isNew ? "สร้างโครงการใหม่" : `แก้ไข ${initial.name}`} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">ชื่อ Project *</label><input className="input" value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="เช่น ระบบแจ้งซ่อมออนไลน์" /></div>
        <div className="sm:col-span-2"><label className="label">รายละเอียด</label><textarea className="input" rows={2} value={p.description} onChange={(e) => set("description", e.target.value)} placeholder="เป้าหมายและขอบเขต — AI ใช้ข้อความนี้ค้นหางานพัฒนาที่เหมาะสม" /></div>
        <div><label className="label">รหัส Project</label><input className="input" value={p.code} onChange={(e) => set("code", e.target.value)} placeholder="เช่น IT-2027-01" /></div>
        <div>
          <label className="label">สถานะ</label>
          <select className="input" value={p.status} onChange={(e) => set("status", e.target.value as ProjectStatus)}>
            {(Object.keys(PROJECT_STATUS) as ProjectStatus[]).map((s) => <option key={s} value={s}>{PROJECT_STATUS[s]}</option>)}
          </select>
        </div>
        <div><label className="label">วันที่เริ่ม</label><input type="date" className="input" value={p.startDate} onChange={(e) => set("startDate", e.target.value)} /></div>
        <div><label className="label">วันที่สิ้นสุด</label><input type="date" className="input" value={p.endDate} onChange={(e) => set("endDate", e.target.value)} /></div>
        <div><label className="label">ความคืบหน้า (%)</label><input type="number" min={0} max={100} className="input" value={p.progress} onChange={(e) => set("progress", num(e.target.value))} /></div>
        <div><label className="label">จำนวนหน้าจอ / Feature</label><input type="number" min={0} className="input" value={p.features} onChange={(e) => set("features", num(e.target.value))} /></div>
        <div><label className="label">ชั่วโมงตามแผน</label><input type="number" min={0} className="input" value={p.plannedHours} onChange={(e) => set("plannedHours", num(e.target.value))} /></div>
        <div><label className="label">ชั่วโมงจริง</label><input type="number" min={0} className="input" value={p.actualHours} onChange={(e) => set("actualHours", num(e.target.value))} /></div>
        <div>
          <label className="label">ผู้รับผิดชอบ</label>
          <select className="input" value={p.ownerId} onChange={(e) => set("ownerId", e.target.value)}>
            {team.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </div>
        <div>
          <span className="label">สมาชิก</span>
          <div className="flex flex-wrap gap-1">
            {team.map((e) => {
              const on = p.memberIds.includes(e.id);
              return (
                <button
                  key={e.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => set("memberIds", on ? p.memberIds.filter((m) => m !== e.id) : [...p.memberIds, e.id])}
                  className={cn("rounded-full px-2 py-0.5 text-xs ring-1", on ? "bg-royal text-white ring-royal" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50")}
                >
                  {e.name.split(" ")[0]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mb-2 mt-5 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-navy">Milestone</h4>
        <button className="btn-ghost px-2 py-1 text-xs" onClick={() => set("milestones", [...p.milestones, { name: "", plannedDate: p.startDate, actualDate: null, done: false }])}>
          <Plus className="h-3.5 w-3.5" /> เพิ่ม Milestone
        </button>
      </div>
      <div className="space-y-2">
        {p.milestones.length === 0 && <p className="text-xs text-slate-400">ยังไม่มี Milestone</p>}
        {p.milestones.map((m, i) => {
          const upd = (patch: Partial<typeof m>) => set("milestones", p.milestones.map((x, idx) => (idx === i ? { ...x, ...patch } : x)));
          return (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input className="input min-w-[10rem] flex-1" value={m.name} placeholder="ชื่อ Milestone" onChange={(e) => upd({ name: e.target.value })} />
              <input type="date" className="input w-40" aria-label="วันที่ตามแผน" value={m.plannedDate} onChange={(e) => upd({ plannedDate: e.target.value })} />
              <label className="flex items-center gap-1 text-xs text-slate-600">
                <input type="checkbox" aria-label={`Milestone ${m.name || i + 1} เสร็จแล้ว`} checked={m.done} onChange={(e) => upd({ done: e.target.checked, actualDate: e.target.checked ? m.actualDate ?? new Date().toISOString().slice(0, 10) : null })} />
                เสร็จแล้ว
              </label>
              <button className="btn-ghost px-1.5 py-1 text-rose-600" aria-label="ลบ Milestone" onClick={() => set("milestones", p.milestones.filter((_, idx) => idx !== i))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="mb-2 mt-5 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-navy">Competency ที่ Project ต้องการ</h4>
        <button
          className="btn-ghost px-2 py-1 text-xs"
          disabled={!unusedComp}
          onClick={() => unusedComp && set("requiredCompetencies", [...p.requiredCompetencies, { competencyId: unusedComp.id, level: 3 }])}
        >
          <Plus className="h-3.5 w-3.5" /> เพิ่ม Competency
        </button>
      </div>
      <div className="space-y-2">
        {p.requiredCompetencies.length === 0 && <p className="text-xs text-slate-400">ยังไม่ได้ระบุ — Project ที่อยู่ในสถานะ “วางแผน” จะใช้ข้อมูลนี้คำนวณความสามารถที่ทีมยังขาดในอนาคต</p>}
        {p.requiredCompetencies.map((r, i) => (
          <div key={`${r.competencyId}-${i}`} className="flex items-center gap-2">
            <select
              className="input flex-1"
              value={r.competencyId}
              onChange={(e) => set("requiredCompetencies", p.requiredCompetencies.map((x, idx) => (idx === i ? { ...x, competencyId: e.target.value } : x)))}
            >
              {competencies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select
              className="input w-28"
              aria-label="ระดับที่ต้องการ"
              value={r.level}
              onChange={(e) => set("requiredCompetencies", p.requiredCompetencies.map((x, idx) => (idx === i ? { ...x, level: Number(e.target.value) } : x)))}
            >
              {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>ระดับ {l}</option>)}
            </select>
            <button className="btn-ghost px-1.5 py-1 text-rose-600" aria-label="ลบ Competency" onClick={() => set("requiredCompetencies", p.requiredCompetencies.filter((_, idx) => idx !== i))}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-5">
        <label className="label">ประเด็น / ความเสี่ยง (บรรทัดละ 1 ข้อ)</label>
        <textarea className="input" rows={2} value={issues} onChange={(e) => setIssues(e.target.value)} />
        <p className="mt-1 text-xs text-slate-400">AI อ่านประเด็นเหล่านี้ประกอบการแนะนำงานพัฒนา — ไม่ควรใส่ข้อมูลส่วนบุคคล เช่น สุขภาพหรือการลา</p>
      </div>

      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>ยกเลิก</button>
        <button className="btn-primary" disabled={busy} onClick={save}>{busy ? "กำลังบันทึก..." : isNew ? "สร้าง Project" : "บันทึก"}</button>
      </div>
    </Modal>
  );
}
