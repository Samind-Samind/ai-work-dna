"use client";

import { Fragment, useState } from "react";
import { BadgeCheck, FileText } from "lucide-react";
import { useData } from "@/context/DataContext";
import { activeJd, capabilityProfile, gapStatus } from "@/lib/analysis";
import { thDate } from "@/lib/format";
import { AIDisclaimer, AIExplainCard, Badge, Card, EvidenceChip, EvidenceStatusBadge, GapStatusBadge, LevelDots, PageHeader, SubjectBanner, cn } from "@/components/ui";

export default function CapabilityPage() {
  const { ds, subject, submitEvidence } = useData();
  const [open, setOpen] = useState<string | null>(null);
  if (!subject) return null;
  const profile = capabilityProfile(ds, subject.id);
  const targetJd = activeJd(ds, subject.targetPositionId);
  const target = ds.positions.find((p) => p.id === subject.targetPositionId);
  const ids = new Set([...profile.map((p) => p.competencyId), ...(targetJd?.competencies.map((c) => c.competencyId) ?? [])]);
  const rows = [...ids].map((id) => {
    const cap = profile.find((p) => p.competencyId === id);
    const req = targetJd?.competencies.find((c) => c.competencyId === id)?.expectedLevel ?? 0;
    return { id, comp: ds.competencies.find((c) => c.id === id), cap, req, status: req ? gapStatus(cap?.level ?? 0, req) : null };
  }).sort((a, b) => (b.cap?.level ?? 0) - (a.cap?.level ?? 0));
  const evidence = ds.evidence.filter((e) => e.employeeId === subject.id).sort((a, b) => b.date.localeCompare(a.date));
  const workTitle = (id: string) => ds.workItems.find((w) => w.id === id)?.title ?? "-";

  return (
    <div>
      <SubjectBanner />
      <PageHeader code="05 — CAPABILITY & EVIDENCE" title="ความสามารถที่สร้างจากงานจริง" subtitle={`ระดับปัจจุบันนับจาก Evidence ที่หัวหน้ารับรองแล้วเท่านั้น · เป้าหมายตาม JD ${target?.title ?? "-"}`} />
      <AIDisclaimer className="mb-4" />

      <Card title="Capability Profile" icon={<BadgeCheck className="h-4 w-4 text-emerald-600" />}>
        <div className="mb-3 flex flex-wrap gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-sm bg-royal" /> ระดับที่มี Evidence รับรอง</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-sm bg-amber-300" /> รอรับรอง</span>
          <span className="flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-sm bg-slate-200 ring-2 ring-navy ring-offset-1" /> ระดับเป้าหมาย</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-3 font-medium">Competency</th>
                <th className="py-2 pr-3 font-medium">ระดับปัจจุบัน / เป้าหมาย</th>
                <th className="py-2 pr-3 font-medium">Evidence</th>
                <th className="py-2 pr-3 font-medium">งานที่เกี่ยวข้อง</th>
                <th className="py-2 pr-3 font-medium">สถานะการพัฒนา</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <Fragment key={r.id}>
                  <tr className={cn("cursor-pointer border-b border-slate-100 hover:bg-slate-50", open === r.id && "bg-slate-50")} onClick={() => setOpen(open === r.id ? null : r.id)}>
                    <td className="py-3 pr-3">
                      <div className="font-medium text-navy">{r.comp?.name}</div>
                      <div className="text-xs text-slate-500">{r.comp?.nameTh}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <LevelDots level={r.cap?.level ?? 0} potential={r.cap?.potentialLevel} target={r.req || undefined} />
                      <div className="mt-1 text-xs text-slate-500">
                        ระดับ {r.cap?.level ?? 0}{r.req ? ` / เป้าหมาย ${r.req}` : ""}
                        {r.cap && r.cap.potentialLevel > r.cap.level && <span className="text-amber-700"> (รอรับรองระดับ {r.cap.potentialLevel})</span>}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-xs">
                      <span className="text-emerald-700">{r.cap?.approvedEvidence.length ?? 0} รับรอง</span>
                      {(r.cap?.pendingEvidence.length ?? 0) > 0 && <span className="text-amber-700"> · {r.cap!.pendingEvidence.length} รอ</span>}
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-600">{r.cap?.works.length ?? 0} งาน</td>
                    <td className="py-3 pr-3">{r.status ? <GapStatusBadge status={r.status} /> : <Badge tone="blue">นอกเหนือ JD เป้าหมาย</Badge>}</td>
                  </tr>
                  {open === r.id && (
                    <tr>
                      <td colSpan={5} className="bg-slate-50 px-2 pb-4">
                        <AIExplainCard
                          title={`ที่มาของระดับ ${r.cap?.level ?? 0} ด้าน ${r.comp?.name}`}
                          found={r.cap ? `พบงาน ${r.cap.works.length} รายการที่ AI จับคู่กับ Competency นี้ โดย ${r.cap.supportingWorks.length} รายการมี Evidence ที่รับรองแล้ว` : "ยังไม่พบงานที่เกี่ยวข้องกับ Competency นี้"}
                          reasoning={r.cap ? "ระดับปัจจุบันใช้ระดับสูงสุดที่งานแสดงให้เห็น และต้องมี Evidence ที่หัวหน้ารับรองแล้วเท่านั้น (Work-first, BR-006, BR-008)" : "ยังไม่มีหลักฐานเพียงพอ ควรรับงานที่สร้าง Evidence ด้านนี้ — ดูคำแนะนำในหน้า AI Development Plan"}
                          works={r.cap?.works ?? []}
                          evidence={[...(r.cap?.approvedEvidence ?? []), ...(r.cap?.pendingEvidence ?? [])]}
                          confidence={r.cap?.avgConfidence ?? 0}
                          insufficient={!r.cap || r.cap.level === 0}
                        />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-slate-500">คลิกแถวเพื่อดูงานและ Evidence ที่ใช้คำนวณ · ค่าที่ AI วิเคราะห์เป็นข้อมูลช่วยวางแผนพัฒนา ไม่ใช่ผลประเมินบุคลากรโดยอัตโนมัติ</p>
      </Card>

      <Card title={`Evidence ทั้งหมด (${evidence.length})`} icon={<FileText className="h-4 w-4 text-royal" />} className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-3 font-medium">Evidence</th>
                <th className="py-2 pr-3 font-medium">ประเภท</th>
                <th className="py-2 pr-3 font-medium">งานที่เชื่อมโยง</th>
                <th className="py-2 pr-3 font-medium">วันที่</th>
                <th className="py-2 pr-3 font-medium">สถานะ</th>
              </tr>
            </thead>
            <tbody>
              {evidence.map((e) => (
                <tr key={e.id} className="border-b border-slate-100">
                  <td className="max-w-xs py-2.5 pr-3"><EvidenceChip ev={e} /></td>
                  <td className="py-2.5 pr-3 text-xs">{e.type}</td>
                  <td className="py-2.5 pr-3 text-xs text-slate-600">{workTitle(e.workItemId)}</td>
                  <td className="py-2.5 pr-3 text-xs">{thDate(e.date)}</td>
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2">
                      <EvidenceStatusBadge status={e.status} />
                      {e.status === "draft" && <button className="text-xs text-royal hover:underline" onClick={() => submitEvidence(e.id)}>ส่งขอรับรอง</button>}
                    </div>
                    {e.reviewNote && <div className="mt-1 text-[11px] text-slate-500">{e.reviewNote}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
