"use client";

import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { useData } from "@/context/DataContext";
import { activeJd, analysisOf, evidenceOf, worksOf } from "@/lib/analysis";
import { WORK_TYPE } from "@/lib/format";
import { AIDisclaimer, AIExplainCard, Badge, EmptyState, LevelDots, PageHeader, ReviewActions, SubjectBanner, cn } from "@/components/ui";

type F = "all" | "pending" | "out" | "in";

export default function MappingPage() {
  const { ds, subject, reviewAnalysis, reanalyzeWorks, aiStatus, aiJob } = useData();
  const [f, setF] = useState<F>("all");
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
                  <p>{an.found}</p>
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
                  <p>{an.reasoning}</p>
                  {an.relatedPositions.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-slate-500">ตำแหน่งอื่นที่เกี่ยวข้อง</div>
                      <ul className="mt-1 space-y-1 text-xs">
                        {an.relatedPositions.map((r) => (
                          <li key={r.positionId} className="flex items-start gap-2">
                            <Badge tone="blue">{posName(r.positionId)} {r.alignment}%</Badge>
                            <span className="text-slate-600">{r.reason}</span>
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
    </div>
  );
}
