"use client";

import { useState } from "react";
import { CheckCircle2, CopyPlus, FileStack, Layers, Pencil, Plus, Trash2 } from "lucide-react";
import { useData } from "@/context/DataContext";
import { thDate } from "@/lib/format";
import { Badge, Card, LevelDots, Modal, PageHeader, cn } from "@/components/ui";
import type { Competency, JobDescription } from "@/types";

/** "2.0" → "3.0" (เลข Version หลักถัดไปที่ยังไม่ถูกใช้ในตำแหน่งนี้) */
function nextVersion(list: JobDescription[]): string {
  const max = Math.max(0, ...list.map((j) => Math.floor(parseFloat(j.version) || 0)));
  return `${max + 1}.0`;
}

/** JD-BA-v2 → JD-BA-v3 (ไม่ซ้ำกับ id ที่มีอยู่) */
function nextJdId(base: JobDescription, version: string, all: JobDescription[]): string {
  const stem = base.id.replace(/-v\d+$/, "");
  let n = Math.floor(parseFloat(version));
  let id = `${stem}-v${n}`;
  while (all.some((j) => j.id === id)) id = `${stem}-v${++n}`;
  return id;
}

export default function JdPage() {
  const { ds, subject, isManager, activateJd } = useData();
  const [tab, setTab] = useState<"jd" | "comp">("jd");
  const [posId, setPosId] = useState<string>(subject?.positionId ?? "P-BA");
  const [editing, setEditing] = useState<{ jd: JobDescription; isNew: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const jds = ds.jobDescriptions.filter((j) => j.positionId === posId).sort((a, b) => parseFloat(b.version) - parseFloat(a.version));
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;
  const pos = ds.positions.find((p) => p.id === posId);

  const newVersionFrom = (src: JobDescription) => {
    const version = nextVersion(jds);
    setEditing({
      isNew: true,
      jd: {
        ...structuredClone(src),
        id: nextJdId(src, version, ds.jobDescriptions),
        version,
        effectiveDate: new Date().toISOString().slice(0, 10),
        active: false,
      },
    });
  };

  const activate = async (id: string) => {
    setBusy(id);
    try {
      await activateJd(id);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="JD และสมรรถนะ"
        subtitle={
          isManager
            ? "ข้อมูลอ้างอิงที่ AI ใช้เปรียบเทียบงาน — สร้าง JD Version ใหม่ แก้ไขฉบับร่าง แล้วเปิดใช้ได้ทีละ 1 Version ต่อตำแหน่ง (BR-001)"
            : "ข้อมูลอ้างอิงที่ AI ใช้เปรียบเทียบงาน — ระบบใช้ JD Version ที่ใช้งานอยู่ในปัจจุบัน (BR-001)"
        }
      />
      <div className="mb-4 flex gap-1.5">
        {([["jd", "JD"], ["comp", "สมรรถนะ"]] as const).map(([id, l]) => (
          <button key={id} onClick={() => setTab(id)} className={cn("rounded-full px-3 py-1 text-xs font-medium", tab === id ? "bg-navy text-white" : "bg-white text-slate-600 ring-1 ring-slate-200")}>{l}</button>
        ))}
      </div>

      {tab === "jd" ? (
        <div className="grid gap-6 lg:grid-cols-4">
          <div className="space-y-1">
            {ds.positions.map((p) => (
              <button key={p.id} onClick={() => setPosId(p.id)} className={cn("w-full rounded-lg px-3 py-2 text-left text-sm", posId === p.id ? "bg-navy text-white" : "hover:bg-white")}>
                <div className="font-medium">{p.title}</div>
                <div className={cn("text-xs", posId === p.id ? "text-slate-300" : "text-slate-500")}>{p.titleTh} · {p.level}</div>
              </button>
            ))}
          </div>
          <div className="space-y-4 lg:col-span-3">
            {jds.map((j) => (
              <Card
                key={j.id}
                icon={<FileStack className="h-4 w-4 text-royal" />}
                title={`JD ${pos?.title ?? ""} · Version ${j.version}`}
                right={
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    {j.active ? (
                      <Badge tone="emerald">ใช้งานอยู่</Badge>
                    ) : jds.some((x) => x.active && parseFloat(x.version) > parseFloat(j.version)) ? (
                      <Badge tone="slate">ปิดใช้งาน (ฉบับเก่า)</Badge>
                    ) : (
                      <Badge tone="amber">ฉบับร่าง · ยังไม่เปิดใช้</Badge>
                    )}
                    {isManager && (
                      <>
                        {j.active && (
                          <button className="btn-outline px-2 py-1 text-xs" onClick={() => newVersionFrom(j)}>
                            <CopyPlus className="h-3.5 w-3.5" /> สร้าง Version ใหม่
                          </button>
                        )}
                        {!j.active && (
                          <>
                            <button className="btn-outline px-2 py-1 text-xs" onClick={() => setEditing({ jd: structuredClone(j), isNew: false })}>
                              <Pencil className="h-3.5 w-3.5" /> แก้ไข
                            </button>
                            <button className="btn-primary px-2 py-1 text-xs" disabled={busy === j.id} onClick={() => activate(j.id)}>
                              <CheckCircle2 className="h-3.5 w-3.5" /> {busy === j.id ? "กำลังเปิดใช้..." : "เปิดใช้ Version นี้"}
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                }
              >
                <p className="text-sm text-slate-600">{j.summary}</p>
                <p className="mt-1 text-xs text-slate-400">วันที่เริ่มใช้ {thDate(j.effectiveDate)} · รหัส {j.id}</p>
                <h3 className="mb-2 mt-4 text-sm font-semibold text-navy">หน้าที่และความรับผิดชอบ</h3>
                <ul className="space-y-1.5 text-sm">
                  {j.responsibilities.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-2">
                      <Badge tone="slate">{r.id}</Badge>
                      <span className="text-slate-700">{r.text}</span>
                      {r.competencyIds.map((c) => <span key={c} className="text-xs text-slate-400">#{compName(c)}</span>)}
                    </li>
                  ))}
                </ul>
                <h3 className="mb-2 mt-4 text-sm font-semibold text-navy">Competency และระดับที่คาดหวัง</h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {j.competencies.map((c) => (
                    <li key={c.competencyId} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-3 py-2 text-sm">
                      <span>{compName(c.competencyId)}</span>
                      <LevelDots level={c.expectedLevel} />
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {ds.competencies.map((c) => (
            <Card key={c.id} icon={<Layers className="h-4 w-4 text-royal" />} title={c.name} right={<Badge tone="slate">{c.id}</Badge>}>
              <div className="text-sm text-slate-500">{c.nameTh}</div>
              <p className="mt-1 text-sm text-slate-700">{c.description}</p>
              <ol className="mt-3 space-y-1 text-xs text-slate-600">
                {c.levels.map((l, i) => <li key={i}><b className="text-navy">ระดับ {i + 1}:</b> {l}</li>)}
              </ol>
              <div className="mt-3 text-xs"><span className="text-slate-500">ตัวบ่งชี้:</span> {c.indicators.join(" · ")}</div>
              <div className="mt-1 flex flex-wrap gap-1 text-xs"><span className="text-slate-500">ตัวอย่างหลักฐาน:</span>{c.evidenceExamples.map((e) => <Badge key={e} tone="blue">{e}</Badge>)}</div>
              <div className="mt-2 text-xs text-slate-500">ตำแหน่งที่เกี่ยวข้อง: {ds.jobDescriptions.filter((j) => j.active && j.competencies.some((x) => x.competencyId === c.id)).map((j) => ds.positions.find((p) => p.id === j.positionId)?.title).join(", ")}</div>
            </Card>
          ))}
        </div>
      )}

      {editing && (
        <JdEditor
          key={editing.jd.id}
          initial={editing.jd}
          isNew={editing.isNew}
          positionTitle={pos?.title ?? ""}
          competencies={ds.competencies}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function JdEditor({
  initial,
  isNew,
  positionTitle,
  competencies,
  onClose,
}: {
  initial: JobDescription;
  isNew: boolean;
  positionTitle: string;
  competencies: Competency[];
  onClose: () => void;
}) {
  const { saveJd } = useData();
  const [jd, setJd] = useState<JobDescription>(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const prefix = (initial.responsibilities[0]?.id ?? "R-R1").replace(/\d+$/, "");

  const setResp = (i: number, patch: Partial<JobDescription["responsibilities"][number]>) =>
    setJd((s) => ({ ...s, responsibilities: s.responsibilities.map((r, idx) => (idx === i ? { ...r, ...patch } : r)) }));
  const addResp = () =>
    setJd((s) => {
      const n = Math.max(0, ...s.responsibilities.map((r) => parseInt(r.id.match(/(\d+)$/)?.[1] ?? "0", 10))) + 1;
      return { ...s, responsibilities: [...s.responsibilities, { id: `${prefix}${n}`, text: "", competencyIds: [] }] };
    });
  const toggleRespComp = (i: number, cid: string) => {
    const r = jd.responsibilities[i];
    setResp(i, { competencyIds: r.competencyIds.includes(cid) ? r.competencyIds.filter((c) => c !== cid) : [...r.competencyIds, cid] });
  };
  const setComp = (i: number, patch: Partial<JobDescription["competencies"][number]>) =>
    setJd((s) => ({ ...s, competencies: s.competencies.map((c, idx) => (idx === i ? { ...c, ...patch } : c)) }));
  const unusedComp = competencies.find((c) => !jd.competencies.some((x) => x.competencyId === c.id));

  const save = async (activate: boolean) => {
    const resp = jd.responsibilities.filter((r) => r.text.trim());
    if (!jd.summary.trim()) return setErr("กรุณาระบุสรุปลักษณะงาน");
    if (resp.length === 0) return setErr("กรุณาระบุหน้าที่อย่างน้อย 1 ข้อ");
    if (jd.competencies.length === 0) return setErr("กรุณาระบุ Competency ที่คาดหวังอย่างน้อย 1 รายการ");
    if (new Set(jd.competencies.map((c) => c.competencyId)).size !== jd.competencies.length) return setErr("มี Competency ซ้ำกัน");
    setBusy(true);
    setErr("");
    try {
      await saveJd({ ...jd, responsibilities: resp.map((r) => ({ ...r, text: r.text.trim() })) }, { activate, isNew });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`${isNew ? "สร้าง" : "แก้ไข"} JD ${positionTitle} · Version ${jd.version}`} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label">Version</label><input className="input" value={jd.version} onChange={(e) => setJd({ ...jd, version: e.target.value })} /></div>
        <div><label className="label">วันที่เริ่มใช้</label><input type="date" className="input" value={jd.effectiveDate} onChange={(e) => setJd({ ...jd, effectiveDate: e.target.value })} /></div>
        <div className="sm:col-span-2"><label className="label">สรุปลักษณะงาน *</label><textarea className="input" rows={2} value={jd.summary} onChange={(e) => setJd({ ...jd, summary: e.target.value })} /></div>
      </div>

      <div className="mb-2 mt-5 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-navy">หน้าที่และความรับผิดชอบ</h4>
        <button className="btn-ghost px-2 py-1 text-xs" onClick={addResp}><Plus className="h-3.5 w-3.5" /> เพิ่มหน้าที่</button>
      </div>
      <div className="space-y-3">
        {jd.responsibilities.map((r, i) => (
          <div key={r.id} className="rounded-lg border border-slate-200 p-3">
            <div className="flex items-start gap-2">
              <Badge tone="slate" className="mt-2">{r.id}</Badge>
              <input className="input flex-1" value={r.text} placeholder="อธิบายหน้าที่ — AI ใช้ข้อความนี้เทียบกับงานที่ทำจริง" onChange={(e) => setResp(i, { text: e.target.value })} />
              <button className="btn-ghost px-1.5 py-1 text-rose-600" aria-label={`ลบหน้าที่ ${r.id}`} onClick={() => setJd((s) => ({ ...s, responsibilities: s.responsibilities.filter((_, idx) => idx !== i) }))}>
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {competencies.map((c) => {
                const on = r.competencyIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleRespComp(i, c.id)}
                    className={cn("rounded-full px-2 py-0.5 text-[11px] ring-1", on ? "bg-royal text-white ring-royal" : "bg-white text-slate-500 ring-slate-200 hover:bg-slate-50")}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mb-2 mt-5 flex items-center justify-between">
        <h4 className="text-sm font-semibold text-navy">Competency และระดับที่คาดหวัง</h4>
        <button
          className="btn-ghost px-2 py-1 text-xs"
          disabled={!unusedComp}
          onClick={() => unusedComp && setJd((s) => ({ ...s, competencies: [...s.competencies, { competencyId: unusedComp.id, expectedLevel: 3 }] }))}
        >
          <Plus className="h-3.5 w-3.5" /> เพิ่ม Competency
        </button>
      </div>
      <div className="space-y-2">
        {jd.competencies.map((c, i) => (
          <div key={`${c.competencyId}-${i}`} className="flex items-center gap-2">
            <select className="input flex-1" value={c.competencyId} onChange={(e) => setComp(i, { competencyId: e.target.value })}>
              {competencies.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <select className="input w-28" aria-label="ระดับที่คาดหวัง" value={c.expectedLevel} onChange={(e) => setComp(i, { expectedLevel: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>ระดับ {l}</option>)}
            </select>
            <button className="btn-ghost px-1.5 py-1 text-rose-600" aria-label="ลบ Competency" onClick={() => setJd((s) => ({ ...s, competencies: s.competencies.filter((_, idx) => idx !== i) }))}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <p className="mt-4 rounded-lg bg-amber-50 p-2 text-xs text-amber-800">
        เมื่อเปิดใช้ Version นี้ ฉบับเดิมของตำแหน่งจะถูกปิดใช้ และควรกด “วิเคราะห์ใหม่ด้วย AI” ในหน้าจับคู่งานกับ JD เพื่อเทียบงานกับ JD ฉบับใหม่
      </p>
      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>ยกเลิก</button>
        <button className="btn-outline" disabled={busy} onClick={() => save(false)}>{busy ? "กำลังบันทึก..." : "บันทึกเป็นฉบับร่าง"}</button>
        <button className="btn-primary" disabled={busy} onClick={() => save(true)}>บันทึกและเปิดใช้</button>
      </div>
    </Modal>
  );
}
