"use client";

import { useState } from "react";
import { Loader2, PencilRuler, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useData } from "@/context/DataContext";
import { activeJd, analysisOf, evidenceOf, worksOf } from "@/lib/analysis";
import { WORK_TYPE } from "@/lib/format";
import { AIDisclaimer, AIExplainCard, Badge, EmptyState, LevelDots, Modal, PageHeader, ReviewActions, SubjectBanner, cn, useHumanize } from "@/components/ui";
import type { CompetencyMapping, JobDescription, RelatedPosition, WorkAnalysis, WorkItem } from "@/types";

type F = "all" | "pending" | "out" | "in";

export default function MappingPage() {
  const { ds, subject, reviewAnalysis, reanalyzeWorks, aiStatus, aiJob } = useData();
  const h = useHumanize();
  const [f, setF] = useState<F>("all");
  const [manual, setManual] = useState<{ w: WorkItem; a: WorkAnalysis } | null>(null);
  if (!subject) return null;
  const jd = activeJd(ds, subject.positionId);
  const pos = ds.positions.find((p) => p.id === subject.positionId);
  const posName = (id: string) => ds.positions.find((p) => p.id === id)?.title ?? id;
  const comp = (id: string) => ds.competencies.find((c) => c.id === id);
  const resp = (id: string) => jd?.responsibilities.find((r) => r.id === id);

  const allWorks = worksOf(ds, subject.id);
  // วิเคราะห์ใหม่เฉพาะงานที่ยังไม่มีคนตรวจสอบ (ผลที่คนยอมรับ/แก้ไขแล้วไม่ถูกเขียนทับ)
  const redoIds = allWorks.filter((w) => analysisOf(ds, w.id)?.reviewStatus !== "accepted" && analysisOf(ds, w.id)?.reviewStatus !== "edited").map((w) => w.id);
  const waiting = allWorks.filter((w) => !analysisOf(ds, w.id)).length;
  // ผลวิเคราะห์ที่เทียบกับ JD ฉบับก่อนหน้า (หลังหัวหน้าเปิดใช้ JD Version ใหม่)
  const staleJd = jd ? allWorks.filter((w) => { const a = analysisOf(ds, w.id); return a && a.currentJdId !== jd.id; }).length : 0;
  const rows = allWorks
    .map((w) => ({ w, a: analysisOf(ds, w.id) }))
    .filter((x) => x.a)
    .sort((x, y) => y.w.startDate.localeCompare(x.w.startDate))
    .filter(({ a }) => (f === "all" ? true : f === "pending" ? a!.reviewStatus === "pending" : f === "out" ? a!.isOutOfJd : !a!.isOutOfJd));

  return (
    <div>
      <SubjectBanner />
      <PageHeader
        code="03 — จับคู่งานกับ JD"
        title="งานนี้ตรงกับ JD ไหน และ Competency ใด"
        subtitle={`เปรียบเทียบความหมายของงานกับ ${jd ? `JD ${pos?.title} v${jd.version} (ฉบับที่ใช้งานอยู่)` : "JD ปัจจุบัน"} และ JD ตำแหน่งอื่นในองค์กร`}
      />
      <AIDisclaimer className="mb-4" />
      {staleJd > 0 && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          มีผลวิเคราะห์ {staleJd} งานที่เทียบกับ JD ฉบับก่อนหน้า — JD {pos?.title} ที่ใช้งานอยู่ตอนนี้คือ Version {jd?.version} กด “วิเคราะห์ใหม่ด้วย AI” เพื่อเทียบกับฉบับปัจจุบัน
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        {([
          ["all", "ทั้งหมด"],
          ["pending", "รอตรวจสอบ"],
          ["in", "ตาม JD"],
          ["out", "นอก JD"],
        ] as [F, string][]).map(([id, label]) => (
          <button key={id} onClick={() => setF(id)} className={cn("rounded-full px-3 py-1 text-xs font-medium", f === id ? "bg-navy text-white" : "bg-white text-slate-600 ring-1 ring-slate-200")}>
            {label}
          </button>
        ))}
        <button
          className="btn-outline ml-auto text-xs"
          disabled={!aiStatus?.configured || !!aiJob?.running || redoIds.length === 0}
          title={aiStatus?.configured ? `วิเคราะห์ใหม่ ${redoIds.length} งานที่ยังไม่มีคนยอมรับผล` : "ต้องเชื่อมต่อ Gemini ก่อน"}
          onClick={() => reanalyzeWorks(redoIds)}
        >
          {aiJob?.running && aiJob.kind === "analyze" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          วิเคราะห์ใหม่ด้วย AI
        </button>
      </div>

      <div className="space-y-4">
        {!aiStatus?.configured && (
          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            AI ใช้งานไม่ได้ในขณะนี้ — งานที่เพิ่มใหม่จะใช้ตัววิเคราะห์สำรองแบบกฎ (ความมั่นใจต่ำ) กดปุ่ม <b>กำหนดเอง</b> ที่แต่ละงานเพื่อระบุหน้าที่ใน JD และ Competency แทน AI ได้
          </div>
        )}
        {rows.length === 0 && <EmptyState>{waiting ? `AI กำลังวิเคราะห์งาน ${waiting} รายการ...` : "ไม่มีรายการ"}</EmptyState>}
        {rows.map(({ w, a }) => {
          const an = a!;
          return (
            <AIExplainCard
              key={an.id}
              title={w.title}
              tone={an.reviewStatus === "rejected" ? "rose" : an.isOutOfJd ? "amber" : "emerald"}
              confidence={an.currentJdAlignment}
              confidenceLabel="สอดคล้องกับ JD ปัจจุบัน"
              modelVersion={an.modelVersion}
              insufficient={an.insufficientData}
              defaultOpen={false}
              headerRight={
                <>
                  <Badge tone={w.workType === "planned" ? "slate" : "amber"}>{WORK_TYPE[w.workType]}</Badge>
                  {an.isOutOfJd ? <Badge tone="amber">นอก JD</Badge> : <Badge tone="emerald">ตาม JD</Badge>}
                </>
              }
              found={
                <div className="space-y-2">
                  <p>{h(an.found)}</p>
                  <div>
                    <div className="text-xs font-medium text-slate-500">หน้าที่ใน JD ปัจจุบันที่เกี่ยวข้อง</div>
                    {an.matchedResponsibilityIds.length ? (
                      <ul className="mt-1 list-disc pl-4 text-xs">
                        {an.matchedResponsibilityIds.map((id) => (
                          <li key={id}>
                            <b>{id}</b> {resp(id)?.text}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="mt-1 text-xs text-amber-700">ไม่พบหน้าที่ที่ระบุไว้ชัดเจนใน JD ปัจจุบัน</div>
                    )}
                  </div>
                </div>
              }
              reasoning={
                <div className="space-y-2">
                  <p>{h(an.reasoning)}</p>
                  {an.relatedPositions.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-slate-500">ตำแหน่งอื่นที่เกี่ยวข้อง</div>
                      <ul className="mt-1 space-y-1 text-xs">
                        {an.relatedPositions.map((r) => (
                          <li key={r.positionId} className="flex items-start gap-2">
                            <Badge tone="blue">{posName(r.positionId)} {r.alignment}%</Badge>
                            <span className="text-slate-600">{h(r.reason)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-medium text-slate-500">Competency ที่งานนี้สร้าง</div>
                    <ul className="mt-1 space-y-1.5">
                      {an.competencies.map((c) => (
                        <li key={c.competencyId} className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="w-44 truncate text-slate-700">{comp(c.competencyId)?.name}</span>
                          <LevelDots level={c.level} />
                          <span className="text-slate-500">ระดับ {c.level} · มั่นใจ {c.confidence}%</span>
                        </li>
                      ))}
                      {an.competencies.length === 0 && <li className="text-xs text-amber-700">ยังระบุไม่ได้ — ข้อมูลไม่พอ</li>}
                    </ul>
                  </div>
                </div>
              }
              works={[w]}
              evidence={evidenceOf(ds, w.id)}
            >
              <div className="mb-2 flex justify-end">
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setManual({ w, a: an })} title="ระบุการจับคู่เองแทน AI">
                  <PencilRuler className="h-3.5 w-3.5" /> กำหนดเอง
                </button>
              </div>
              <ReviewActions
                status={an.reviewStatus}
                editLabel="จัดประเภทงานนี้เป็น"
                editValue={an.isOutOfJd}
                editOptions={["งานนอก JD", "งานตาม JD"]}
                onDecide={(s, note, v) => reviewAnalysis(an.id, s, note, v)}
              />
              {an.reviewNote && <p className="mt-2 text-xs text-slate-500">หมายเหตุ: {an.reviewNote}</p>}
            </AIExplainCard>
          );
        })}
      </div>
      {manual && jd && <ManualMappingModal key={manual.w.id} work={manual.w} analysis={manual.a} jd={jd} onClose={() => setManual(null)} />}
    </div>
  );
}

/** คนระบุการจับคู่งานกับ JD / Competency / ตำแหน่งที่เกี่ยวข้องเอง — ใช้แทน AI เมื่อ AI ใช้งานไม่ได้ หรือเมื่อผล AI ไม่ถูกต้อง */
function ManualMappingModal({ work, analysis, jd, onClose }: { work: WorkItem; analysis: WorkAnalysis; jd: JobDescription; onClose: () => void }) {
  const { ds, saveManualMapping } = useData();
  const [isOut, setIsOut] = useState(analysis.isOutOfJd);
  const [resp, setResp] = useState<string[]>(analysis.matchedResponsibilityIds.filter((id) => jd.responsibilities.some((r) => r.id === id)));
  const [comps, setComps] = useState<CompetencyMapping[]>(analysis.competencies.map((c) => ({ ...c })));
  const [related, setRelated] = useState<RelatedPosition[]>(analysis.relatedPositions.map((p) => ({ ...p })));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const others = ds.jobDescriptions.filter((j) => j.active && j.positionId !== jd.positionId);
  const posName = (id: string) => ds.positions.find((p) => p.id === id)?.title ?? id;
  const unused = ds.competencies.find((c) => !comps.some((x) => x.competencyId === c.id));

  const save = async () => {
    if (new Set(comps.map((c) => c.competencyId)).size !== comps.length) return setErr("มี Competency ซ้ำกัน");
    setBusy(true);
    setErr("");
    try {
      await saveManualMapping(work.id, { isOutOfJd: isOut, matchedResponsibilityIds: resp, competencies: comps, relatedPositions: related, note: note.trim() });
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={`กำหนดการจับคู่เอง: ${work.title}`} wide>
      <p className="mb-4 text-xs text-slate-500">ใช้แทน AI เมื่อ AI ใช้งานไม่ได้ หรือเมื่อผลของ AI ไม่ถูกต้อง — ผลนี้จะบันทึกเป็น “กำหนดโดยคน” และ AI จะไม่เขียนทับ</p>

      <div className="label">ประเภทงาน</div>
      <div className="mb-4 flex gap-2">
        {[false, true].map((b) => (
          <button key={String(b)} type="button" aria-pressed={isOut === b} className={cn("btn px-3 py-1.5 text-xs", isOut === b ? "bg-navy text-white" : "border border-slate-300 bg-white")} onClick={() => setIsOut(b)}>
            {b ? "งานนอก JD" : "งานตาม JD"}
          </button>
        ))}
      </div>

      <div className="label">หน้าที่ใน JD {posName(jd.positionId)} v{jd.version} ที่งานนี้ตรงกัน</div>
      <div className="mb-4 space-y-1">
        {jd.responsibilities.map((r) => (
          <label key={r.id} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={resp.includes(r.id)} onChange={(e) => setResp((s) => (e.target.checked ? [...s, r.id] : s.filter((x) => x !== r.id)))} />
            <span><Badge tone="slate">{r.id}</Badge> {r.text}</span>
          </label>
        ))}
      </div>

      <div className="mb-1 flex items-center justify-between">
        <span className="label mb-0">Competency ที่งานนี้แสดงให้เห็น</span>
        <button className="btn-ghost px-2 py-1 text-xs" disabled={!unused || comps.length >= 3} onClick={() => unused && setComps((s) => [...s, { competencyId: unused.id, level: 2, confidence: 100 }])}>
          <Plus className="h-3.5 w-3.5" /> เพิ่ม
        </button>
      </div>
      <div className="mb-4 space-y-2">
        {comps.length === 0 && <p className="text-xs text-slate-400">ยังไม่ระบุ — งานนี้จะไม่ถูกนำไปนับระดับความสามารถ</p>}
        {comps.map((c, i) => (
          <div key={i} className="flex items-center gap-2">
            <select className="input flex-1" aria-label="Competency" value={c.competencyId} onChange={(e) => setComps((s) => s.map((x, idx) => (idx === i ? { ...x, competencyId: e.target.value } : x)))}>
              {ds.competencies.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
            <select className="input w-28" aria-label="ระดับ" value={c.level} onChange={(e) => setComps((s) => s.map((x, idx) => (idx === i ? { ...x, level: Number(e.target.value) } : x)))}>
              {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>ระดับ {l}</option>)}
            </select>
            <button className="btn-ghost px-1.5 py-1 text-rose-600" aria-label="ลบ Competency" onClick={() => setComps((s) => s.filter((_, idx) => idx !== i))}>
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        {comps.length > 0 && (
          <p className="text-[11px] text-slate-400">
            นิยามระดับ: {ds.competencies.find((x) => x.id === comps[0].competencyId)?.levels.map((l, i) => `L${i + 1} ${l}`).join(" · ")}
          </p>
        )}
      </div>

      <div className="label">ตำแหน่งอื่นที่งานนี้สอดคล้อง</div>
      <div className="mb-4 flex flex-wrap gap-1">
        {others.map((j) => {
          const on = related.some((r) => r.positionId === j.positionId);
          return (
            <button
              key={j.positionId}
              type="button"
              aria-pressed={on}
              onClick={() => setRelated((s) => (on ? s.filter((r) => r.positionId !== j.positionId) : [...s, { positionId: j.positionId, alignment: 70, reason: "ระบุโดยคน" }]))}
              className={cn("rounded-full px-2 py-0.5 text-xs ring-1", on ? "bg-royal text-white ring-royal" : "bg-white text-slate-600 ring-slate-200 hover:bg-slate-50")}
            >
              {posName(j.positionId)}
            </button>
          );
        })}
      </div>

      <label className="label">เหตุผล / หมายเหตุ</label>
      <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="เช่น งานนี้นำทีมทดสอบข้ามฝ่าย ซึ่งเกินขอบเขตหน้าที่ BA-R5" />

      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>ยกเลิก</button>
        <button className="btn-primary" disabled={busy} onClick={save}>{busy ? "กำลังบันทึก..." : "บันทึกการจับคู่"}</button>
      </div>
    </Modal>
  );
}
