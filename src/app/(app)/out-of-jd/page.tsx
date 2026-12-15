"use client";

import { Info, ScanSearch } from "lucide-react";
import { useData } from "@/context/DataContext";
import { ANALYSIS_PERIOD } from "@/data/seedData";
import { outOfJd } from "@/lib/analysis";
import { AIDisclaimer, AIExplainCard, Badge, Card, EmptyState, PageHeader, StatCard, SubjectBanner, useHumanize } from "@/components/ui";

export default function OutOfJdPage() {
  const { ds, subject } = useData();
  const h = useHumanize();
  if (!subject) return null;
  const o = outOfJd(ds, subject.id);
  const pos = ds.positions.find((p) => p.id === subject.positionId);
  const posName = (id: string) => ds.positions.find((p) => p.id === id)?.title ?? id;
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;
  const evCount = o.outWorks.reduce((s, x) => s + x.evidence.filter((e) => e.status === "approved").length, 0);

  return (
    <div>
      <SubjectBanner />
      <PageHeader code="04 — ค้นหางานนอก JD" title="งานที่ทำจริงแต่ไม่อยู่ใน JD ปัจจุบัน" subtitle={`เทียบกับ JD ${pos?.title} · ${ANALYSIS_PERIOD.label}`} />

      {/* Wow headline */}
      <div className="card mb-6 overflow-hidden">
        <div className="grid md:grid-cols-[auto,1fr]">
          <div className="flex flex-col items-center justify-center bg-amber-50 px-10 py-8">
            <div className="text-6xl font-semibold tabular-nums text-amber-600">{o.percent}%</div>
            <div className="mt-1 text-sm text-amber-800">ของงานอยู่นอก JD ปัจจุบัน</div>
          </div>
          <div className="p-6">
            <div className="flex items-center gap-2 text-lg font-semibold text-navy">
              <ScanSearch className="h-5 w-5 text-amber-600" />
              {o.percent}% ของงานใน{ANALYSIS_PERIOD.label} มีความเกี่ยวข้องกับงาน / Competency นอก JD ปัจจุบัน
            </div>
            <p className="mt-2 text-sm text-slate-600">
              AI พบงาน {o.outCount} จาก {o.total} รายการ ({o.outHours} จาก {o.totalHours} ชั่วโมง) ที่ไม่ได้ระบุไว้ชัดเจนใน JD {pos?.title}
              {o.hidden.length > 0 && <> และงานเหล่านี้สอดคล้องกับ {o.hidden.map((h) => posName(h.positionId)).join(", ")}</>}
            </p>
            <div className="mt-3 flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-royal" />
              “งานนอก JD” ไม่ได้แปลว่าเป็นงานที่ผิด แต่หมายถึงงานที่ไม่ได้ระบุไว้อย่างชัดเจนใน JD ปัจจุบัน ซึ่งอาจสะท้อนความรับผิดชอบใหม่หรือศักยภาพที่ซ่อนอยู่ (BR-005)
            </div>
          </div>
        </div>
      </div>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="จำนวนงานนอก JD" value={o.outCount} tone="amber" hint={`จาก ${o.total} งาน`} />
        <StatCard label="เปอร์เซ็นต์" value={`${o.percent}%`} tone="amber" hint="นับเฉพาะผลที่ไม่ถูกปฏิเสธโดยคน" />
        <StatCard label="ตำแหน่งที่เกี่ยวข้อง" value={o.hidden.length} tone="blue" hint={o.hidden.map((h) => posName(h.positionId)).join(", ") || "-"} />
        <StatCard label="Evidence รองรับ (รับรองแล้ว)" value={evCount} tone="emerald" />
      </div>

      <h2 className="mb-3 text-base font-semibold text-navy">ศักยภาพที่ซ่อนอยู่ — งานนอก JD สะท้อนความสามารถของตำแหน่งใด</h2>
      <div className="mb-8 grid gap-4 md:grid-cols-3">
        {o.hidden.length === 0 && <EmptyState>ไม่พบงานนอก JD</EmptyState>}
        {o.hidden.map((h) => (
          <Card key={h.positionId} title={posName(h.positionId)} right={<Badge tone="blue">สอดคล้องเฉลี่ย {h.avgAlignment}%</Badge>}>
            <div className="text-sm text-slate-600">{h.works.length} งานเกี่ยวข้อง</div>
            <div className="mt-2 flex flex-wrap gap-1">
              {h.competencyIds.map((c) => (
                <Badge key={c} tone="amber">{compName(c)}</Badge>
              ))}
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-600">
              {h.works.map((w) => (
                <li key={w.id}>{w.title}</li>
              ))}
            </ul>
          </Card>
        ))}
      </div>

      <h2 className="mb-3 text-base font-semibold text-navy">รายการงานนอก JD พร้อมเหตุผล</h2>
      <AIDisclaimer className="mb-3" />
      <div className="space-y-4">
        {o.outWorks.map(({ work, analysis, evidence }) => (
          <AIExplainCard
            key={work.id}
            title={work.title}
            tone="amber"
            found={h(analysis.found)}
            reasoning={
              <>
                <p>{h(analysis.reasoning)}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {analysis.relatedPositions.map((r) => (
                    <Badge key={r.positionId} tone="blue">{posName(r.positionId)} {r.alignment}%</Badge>
                  ))}
                  {analysis.competencies.map((c) => (
                    <Badge key={c.competencyId} tone="amber">{compName(c.competencyId)} ระดับ {c.level}</Badge>
                  ))}
                </div>
              </>
            }
            works={[work]}
            evidence={evidence}
            confidence={analysis.confidence}
            modelVersion={analysis.modelVersion}
            headerRight={<Badge tone="slate">สอดคล้อง JD ปัจจุบัน {analysis.currentJdAlignment}%</Badge>}
          />
        ))}
      </div>
    </div>
  );
}
