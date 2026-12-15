"use client";

import { useEffect, useState } from "react";
import { Check, ClipboardCheck, ListPlus, Loader2, Plus, RefreshCw, Send, Sparkles, Sprout, Trash2, X } from "lucide-react";
import { useData } from "@/context/DataContext";
import { readiness } from "@/lib/analysis";
import { PLAN_STATUS, thDate } from "@/lib/format";
import { AIDisclaimer, AIExplainCard, Badge, Card, EmptyState, GapStatusBadge, LevelDots, PageHeader, ProgressBar, SubjectBanner, useHumanize } from "@/components/ui";
import type { PlanItem } from "@/types";

/** บุคลากร+ตำแหน่งเป้าหมายที่ขอคำแนะนำอัตโนมัติไปแล้วในรอบการใช้งานนี้ */
const autoRequested = new Set<string>();

export default function DevelopmentPage() {
  const { ds, loading, subject, isManager, decideRecommendation, savePlan, submitPlan, reviewPlan, aiStatus, aiJob, generateRecommendations, addRuleRecommendations } = useData();
  const h = useHumanize();
  const plan = subject ? ds.developmentPlans.find((p) => p.employeeId === subject.id && p.targetPositionId === subject.targetPositionId) : undefined;
  const [items, setItems] = useState<PlanItem[]>([]);
  const [goal, setGoal] = useState("");
  const [dirty, setDirty] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!dirty) {
      setItems(plan?.items ?? []);
      setGoal(plan?.goal ?? "");
    }
  }, [plan, dirty]);

  // ขอคำแนะนำจาก AI อัตโนมัติเมื่อยังไม่มีคำแนะนำสำหรับตำแหน่งเป้าหมาย
  const recCount = subject ? ds.recommendations.filter((x) => x.employeeId === subject.id && x.targetPositionId === subject.targetPositionId).length : 0;
  useEffect(() => {
    if (loading || !subject?.targetPositionId || !aiStatus?.configured || aiJob?.running) return;
    const key = `${subject.id}:${subject.targetPositionId}`;
    // มีคำแนะนำแล้ว: ล้างเครื่องหมาย เพื่อให้ขอใหม่ได้ถ้าคำแนะนำถูกล้าง (เช่น Reset Demo) — ถ้าขอแล้วล้มเหลวจะไม่ขอซ้ำอัตโนมัติ
    if (recCount > 0) {
      autoRequested.delete(key);
      return;
    }
    if (autoRequested.has(key)) return;
    autoRequested.add(key);
    generateRecommendations(subject.id, subject.targetPositionId);
  }, [loading, subject, aiStatus, aiJob?.running, recCount, generateRecommendations]);

  if (!subject) return null;
  const target = ds.positions.find((p) => p.id === subject.targetPositionId);
  const r = subject.targetPositionId ? readiness(ds, subject.id, subject.targetPositionId) : null;
  const recs = ds.recommendations.filter((x) => x.employeeId === subject.id && x.targetPositionId === subject.targetPositionId);
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;
  const projName = (id: string | null) => ds.projects.find((p) => p.id === id)?.name;

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };
  const addManualItem = () => {
    setItems((s) => [...s, { recommendationId: null, title: "", competencyId: r?.gaps[0]?.competencyId ?? ds.competencies[0]?.id ?? "", targetLevel: r?.gaps[0]?.required ?? 3, dueDate: "2027-06-30", progress: 0 }]);
    if (!plan && !goal) setGoal(`พัฒนาความพร้อมสู่ตำแหน่ง ${target?.title ?? ""} ด้วยงานจริง`);
    setDirty(true);
  };
  const editItem = (i: number, patch: Partial<PlanItem>) => {
    setItems((s) => s.map((it, idx) => (idx === i ? { ...it, ...patch } : it)));
    setDirty(true);
  };

  if (!target || !r) {
    return (
      <div>
        <SubjectBanner />
        <PageHeader code="07 — แผนพัฒนาด้วย AI" title="ฉันควรทำอะไรต่อเพื่อพัฒนาตัวเอง?" />
        <EmptyState>กรุณาเลือกตำแหน่งเป้าหมายในหน้าเส้นทางอาชีพก่อน</EmptyState>
      </div>
    );
  }

  return (
    <div>
      <SubjectBanner />
      <PageHeader code="07 — แผนพัฒนาด้วย AI" title="ฉันควรทำอะไรต่อเพื่อพัฒนาตัวเอง?" subtitle={`AI ค้นหา “งานจริง” ที่ช่วยปิดช่องว่างความสามารถสู่ตำแหน่ง ${target.title}`} />
      <AIDisclaimer className="mb-6" />

      <Card title={`ช่องว่างความสามารถสู่ ${target.title}`} icon={<Sprout className="h-4 w-4 text-rose-600" />} className="mb-6">
        <div className="grid gap-3 md:grid-cols-3">
          {r.gaps.length === 0 && <div className="text-sm text-emerald-700">ไม่พบช่องว่าง — ทุก Competency มี Evidence ถึงระดับที่คาดหวัง</div>}
          {r.gaps.map((g) => (
            <div key={g.competencyId} className="rounded-lg border border-slate-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm font-medium text-navy">{compName(g.competencyId)}</div>
                <GapStatusBadge status={g.status} />
              </div>
              <LevelDots level={g.current} potential={g.potential} target={g.required} />
              <div className="mt-1 text-xs text-slate-500">ระดับ {g.current} → เป้าหมาย {g.required}</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-base font-semibold text-navy">งานที่ AI แนะนำ</h2>
            {recs.some((x) => x.status === "suggested") && (
              <button
                className="btn-outline text-xs"
                disabled={!aiStatus?.configured || !!aiJob?.running || r.gaps.length === 0}
                title="แทนคำแนะนำที่ยังไม่ได้ตัดสินใจ ด้วยคำแนะนำใหม่จากช่องว่างความสามารถล่าสุด"
                onClick={() => generateRecommendations(subject.id, target.id, { replace: true })}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                แนะนำใหม่ตาม Gap ล่าสุด
              </button>
            )}
            {(!aiStatus?.configured || (aiJob?.kind === "recommend" && aiJob.failed)) && (
              <button
                className="btn-outline text-xs"
                disabled={!!aiJob?.running || r.gaps.length === 0 || busy === "rule"}
                title="AI ใช้งานไม่ได้ — แนะนำงานจากช่องว่างความสามารถและโครงการที่ต้องการ Competency นั้น"
                onClick={() => run("rule", async () => { await addRuleRecommendations(subject.id, target.id); })}
              >
                <ListPlus className="h-3.5 w-3.5" /> แนะนำจากข้อมูลโครงการ (ไม่ใช้ AI)
              </button>
            )}
            <button
              className="btn-outline text-xs"
              disabled={!aiStatus?.configured || !!aiJob?.running || r.gaps.length === 0}
              title={!aiStatus?.configured ? "ต้องเชื่อมต่อ Gemini ก่อน" : undefined}
              onClick={() => generateRecommendations(subject.id, target.id)}
            >
              {aiJob?.running && aiJob.kind === "recommend" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              {recs.length ? "ให้ AI แนะนำงานเพิ่ม" : "ให้ AI แนะนำงาน"}
            </button>
          </div>
          {recs.length === 0 && (
            <EmptyState>
              {aiJob?.running && aiJob.kind === "recommend"
                ? "AI กำลังค้นหางานจริงที่ช่วยปิดช่องว่างความสามารถ..."
                : aiStatus?.configured
                  ? "ยังไม่มีคำแนะนำสำหรับตำแหน่งเป้าหมายนี้"
                  : "AI ใช้งานไม่ได้ — กด “แนะนำจากข้อมูลโครงการ (ไม่ใช้ AI)” หรือเพิ่มงานพัฒนาเองในแผนด้านขวา"}
            </EmptyState>
          )}
          {recs.map((rec) => (
            <AIExplainCard
              key={rec.id}
              title={rec.title}
              tone={rec.status === "accepted" ? "emerald" : rec.status === "rejected" ? "rose" : "blue"}
              confidence={rec.confidence}
              modelVersion={rec.modelVersion}
              defaultOpen={rec.status === "suggested"}
              headerRight={
                <>
                  {rec.competencyIds.map((c) => <Badge key={c} tone="rose">{compName(c)}</Badge>)}
                  <Badge tone="slate">{rec.difficulty}</Badge>
                </>
              }
              found={
                <div className="space-y-1.5">
                  <p>{h(rec.found)}</p>
                  <p className="text-xs text-slate-500">{h(rec.description)}</p>
                  {rec.projectId && <p className="text-xs">Project: <b>{projName(rec.projectId)}</b></p>}
                </div>
              }
              reasoning={
                <div className="space-y-1.5">
                  <p>{h(rec.reasoning)}</p>
                  <p className="text-xs"><span className="text-slate-500">ผลลัพธ์ที่คาด:</span> {rec.expectedOutcome}</p>
                  <div className="flex flex-wrap gap-1">
                    <span className="text-xs text-slate-500">Evidence ที่ควรสร้าง:</span>
                    {rec.evidenceToCreate.map((e) => <Badge key={e} tone="blue">{e}</Badge>)}
                  </div>
                </div>
              }
              works={r.rows.filter((row) => rec.competencyIds.includes(row.competencyId)).flatMap((row) => row.cap?.works ?? [])}
              evidence={r.rows.filter((row) => rec.competencyIds.includes(row.competencyId)).flatMap((row) => row.cap?.approvedEvidence ?? [])}
            >
              {rec.status === "suggested" ? (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <span className="mr-auto text-xs text-slate-500">ตัดสินใจโดยบุคลากร / หัวหน้างาน</span>
                  <button className="btn-danger px-2.5 py-1.5 text-xs" disabled={!!busy} onClick={() => run(rec.id, () => decideRecommendation(rec.id, false))}>
                    <X className="h-3.5 w-3.5" /> ปฏิเสธ
                  </button>
                  <button className="btn-success px-2.5 py-1.5 text-xs" disabled={!!busy} onClick={() => run(rec.id, () => decideRecommendation(rec.id, true))}>
                    <Check className="h-3.5 w-3.5" /> ยอมรับและเพิ่มเข้าแผน
                  </button>
                </div>
              ) : (
                <div className="text-xs text-slate-500">
                  {rec.status === "accepted" ? "ยอมรับแล้ว — อยู่ในแผนพัฒนา" : "ปฏิเสธแล้ว"} {rec.decidedAt && `· ${thDate(rec.decidedAt)}`}
                </div>
              )}
            </AIExplainCard>
          ))}
        </div>

        <div className="xl:col-span-2">
          <div className="sticky top-20">
            <Card
              title="แผนพัฒนาของฉัน"
              icon={<ClipboardCheck className="h-4 w-4 text-royal" />}
              right={plan && <Badge tone={plan.status === "approved" ? "emerald" : plan.status === "submitted" ? "amber" : plan.status === "returned" ? "rose" : "slate"}>{PLAN_STATUS[plan.status]}</Badge>}
            >
              {!plan && items.length === 0 ? (
                <div className="space-y-3">
                  <EmptyState>ยอมรับคำแนะนำด้านซ้าย หรือเพิ่มงานพัฒนาเองเพื่อเริ่มสร้างแผน</EmptyState>
                  {!isManager && (
                    <button className="btn-outline w-full text-sm" onClick={addManualItem}>
                      <Plus className="h-4 w-4" /> เพิ่มงานพัฒนาเอง
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="label">เป้าหมาย</label>
                    <input className="input" value={goal} onChange={(e) => { setGoal(e.target.value); setDirty(true); }} />
                  </div>
                  {items.map((it, i) => (
                    <div key={i} className="rounded-lg border border-slate-200 p-3">
                      <div className="flex items-start justify-between gap-2">
                        {it.recommendationId ? (
                          <div className="text-sm font-medium text-navy">{it.title}</div>
                        ) : (
                          <input className="input text-sm" aria-label="ชื่องานพัฒนา" placeholder="งานจริงที่จะทำ เช่น นำประชุมประสานงานรายสัปดาห์" value={it.title} onChange={(e) => editItem(i, { title: e.target.value })} />
                        )}
                        <button className="text-slate-400 hover:text-rose-600" aria-label="ลบรายการ" onClick={() => { setItems((s) => s.filter((_, idx) => idx !== i)); setDirty(true); }}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="mt-2 grid grid-cols-3 gap-2">
                        <div>
                          <label className="label">Competency</label>
                          <select className="input px-2 py-1 text-xs" value={it.competencyId} onChange={(e) => editItem(i, { competencyId: e.target.value })}>
                            {ds.competencies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="label">ระดับเป้าหมาย</label>
                          <select className="input px-2 py-1 text-xs" value={it.targetLevel} onChange={(e) => editItem(i, { targetLevel: Number(e.target.value) })}>
                            {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>{l}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="label">กำหนดเสร็จ</label>
                          <input type="date" className="input px-2 py-1 text-xs" value={it.dueDate} onChange={(e) => editItem(i, { dueDate: e.target.value })} />
                        </div>
                      </div>
                      <div className="mt-2">
                        <label className="label">ความคืบหน้า {it.progress}%</label>
                        <input type="range" min={0} max={100} step={10} value={it.progress} onChange={(e) => editItem(i, { progress: Number(e.target.value) })} className="w-full accent-royal" />
                        <ProgressBar value={it.progress} tone="emerald" />
                      </div>
                    </div>
                  ))}
                  {!isManager && (!plan || plan.status !== "submitted") && (
                    <button className="btn-ghost w-full text-xs" onClick={addManualItem}>
                      <Plus className="h-3.5 w-3.5" /> เพิ่มงานพัฒนาเอง
                    </button>
                  )}
                  {dirty && (
                    <button className="btn-primary w-full" disabled={!!busy || items.some((x) => !x.title.trim())} title={items.some((x) => !x.title.trim()) ? "กรุณาระบุชื่องานพัฒนาให้ครบ" : undefined} onClick={() => run("save", async () => { await savePlan({ id: plan?.id, goal, items: items.map((x) => ({ ...x, title: x.title.trim() })) }); setDirty(false); })}>
                      บันทึกการแก้ไขแผน
                    </button>
                  )}
                  {plan && !dirty && (plan.status === "draft" || plan.status === "returned") && !isManager && (
                    <button className="btn-primary w-full" disabled={!!busy} onClick={() => run("submit", () => submitPlan(plan.id))}>
                      <Send className="h-4 w-4" /> ส่งให้หัวหน้ารับรอง
                    </button>
                  )}
                  {plan?.managerNote && <div className="rounded bg-slate-50 p-2 text-xs text-slate-600">ความเห็นหัวหน้า: {plan.managerNote}</div>}
                  {plan && isManager && plan.status === "submitted" && (
                    <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <div className="text-xs font-medium text-amber-900">รอการรับรองจากคุณ</div>
                      <textarea className="input" rows={2} placeholder="ความเห็นของหัวหน้างาน" value={note} onChange={(e) => setNote(e.target.value)} />
                      <div className="flex justify-end gap-2">
                        <button className="btn-danger text-xs" onClick={() => run("rev", () => reviewPlan(plan.id, false, note))}>ส่งกลับให้แก้ไข</button>
                        <button className="btn-success text-xs" onClick={() => run("rev", () => reviewPlan(plan.id, true, note))}>รับรองแผนพัฒนา</button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
