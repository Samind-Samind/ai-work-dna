"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Compass, Flag, MapPin, Target } from "lucide-react";
import { useData } from "@/context/DataContext";
import { careerOptions, readiness } from "@/lib/analysis";
import { AIDisclaimer, AIExplainCard, Badge, Card, GapStatusBadge, LevelDots, PageHeader, ProgressBar, SubjectBanner, cn } from "@/components/ui";

export default function CareerPage() {
  const { ds, subject, setTargetPosition } = useData();
  const [selected, setSelected] = useState<string | null>(null);
  if (!subject) return null;
  const current = ds.positions.find((p) => p.id === subject.positionId);
  const options = careerOptions(ds, subject).sort((a, b) => b.readiness.percent - a.readiness.percent);
  const selId = selected ?? subject.targetPositionId ?? options[0]?.readiness.positionId;
  const r = selId ? readiness(ds, subject.id, selId) : null;
  const sel = ds.positions.find((p) => p.id === selId);
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;

  return (
    <div>
      <SubjectBanner />
      <PageHeader code="06 — CAREER NAVIGATOR" title="เส้นทางการเติบโตจากงานจริง" subtitle="เปรียบเทียบความสามารถที่มี Evidence รับรองกับระดับที่ JD ตำแหน่งเป้าหมายคาดหวัง" />
      <AIDisclaimer className="mb-6" />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3">
          <Card title="ตำแหน่งปัจจุบัน" icon={<MapPin className="h-4 w-4 text-royal" />}>
            <div className="text-lg font-semibold text-navy">{current?.title}</div>
            <div className="text-sm text-slate-500">{current?.titleTh} · ระดับ {subject.level}</div>
          </Card>
          <div className="px-1 text-sm font-semibold text-navy">ตำแหน่งที่เป็นไปได้</div>
          {options.map(({ path, readiness: rr }) => {
            const p = ds.positions.find((x) => x.id === rr.positionId);
            const isTarget = subject.targetPositionId === rr.positionId;
            return (
              <button key={rr.positionId} onClick={() => setSelected(rr.positionId)} className={cn("card w-full p-4 text-left transition hover:border-royal", selId === rr.positionId && "border-royal ring-2 ring-blue-100")}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-navy">{p?.title}</div>
                    <div className="text-xs text-slate-500">{path?.pathType === "vertical" ? "เติบโตในสายงาน" : "ข้ามสายงาน"}</div>
                  </div>
                  {isTarget && <Badge tone="navy"><Flag className="h-3 w-3" /> เป้าหมาย</Badge>}
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <ProgressBar value={rr.percent} />
                  <span className="w-12 text-right text-sm font-semibold text-royal">{rr.percent}%</span>
                </div>
              </button>
            );
          })}
        </div>

        {r && sel && (
          <div className="space-y-6 lg:col-span-2">
            <div className="card p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-sm text-slate-500"><Compass className="h-4 w-4" /> ความพร้อมสู่ตำแหน่ง</div>
                  <div className="mt-1 text-2xl font-semibold text-navy">{sel.title}</div>
                  <div className="text-sm text-slate-500">{sel.titleTh}</div>
                </div>
                <div className="text-right">
                  <div className="text-5xl font-semibold tabular-nums text-royal">{r.percent}%</div>
                  <div className="text-xs text-slate-500">ตัวช่วยวางแผน ไม่ใช่เกณฑ์อนุมัติเลื่อนตำแหน่ง</div>
                </div>
              </div>
              <ProgressBar value={r.percent} className="mt-4 h-3" />
              {subject.targetPositionId !== sel.id ? (
                <button className="btn-outline mt-4" onClick={() => setTargetPosition(sel.id)}>
                  <Target className="h-4 w-4" /> ตั้งเป็นตำแหน่งเป้าหมาย
                </button>
              ) : (
                <div className="mt-4 text-sm text-emerald-700">ตำแหน่งเป้าหมายปัจจุบัน — แผนพัฒนาและคำแนะนำของ AI อ้างอิงตำแหน่งนี้</div>
              )}
            </div>

            <AIExplainCard
              title="สรุปจากหลักฐานที่พบ"
              found={r.summary}
              reasoning={`คำนวณจากระดับ Competency ที่มี Evidence รับรองแล้ว เทียบกับระดับที่ JD ${sel.title} v${r.jd?.version ?? "-"} คาดหวัง (${r.rows.length} Competency) — ระดับที่เกินเป้าหมายไม่นำมาชดเชยด้านอื่น`}
              works={r.supportingWorks}
              evidence={r.supportingEvidence.slice(0, 8)}
              confidence={r.confidence}
              defaultOpen
            />

            <Card title="เปรียบเทียบความสามารถปัจจุบันกับเป้าหมาย">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                      <th className="py-2 pr-3 font-medium">Competency</th>
                      <th className="py-2 pr-3 font-medium">ปัจจุบัน → เป้าหมาย</th>
                      <th className="py-2 pr-3 font-medium">หลักฐาน</th>
                      <th className="py-2 pr-3 font-medium">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.rows.map((row) => (
                      <tr key={row.competencyId} className="border-b border-slate-100">
                        <td className="py-3 pr-3 font-medium text-navy">{compName(row.competencyId)}</td>
                        <td className="py-3 pr-3">
                          <LevelDots level={row.current} potential={row.potential} target={row.required} />
                          <div className="mt-1 text-xs text-slate-500">ระดับ {row.current} → {row.required}</div>
                        </td>
                        <td className="py-3 pr-3 text-xs text-slate-600">{row.cap?.approvedEvidence.length ?? 0} รายการ</td>
                        <td className="py-3 pr-3"><GapStatusBadge status={row.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <div className="grid gap-4 md:grid-cols-2">
              <Card title={`จุดแข็ง (${r.strengths.length})`}>
                <div className="flex flex-wrap gap-1.5">
                  {r.strengths.map((s) => <Badge key={s.competencyId} tone="emerald">{compName(s.competencyId)}</Badge>)}
                </div>
              </Card>
              <Card title={`ช่องว่าง (${r.gaps.length})`}>
                <div className="flex flex-wrap gap-1.5">
                  {r.gaps.map((g) => <Badge key={g.competencyId} tone={g.status === "developing" ? "amber" : "rose"}>{compName(g.competencyId)}</Badge>)}
                </div>
                {r.gaps.length > 0 && (
                  <Link href="/development" className="mt-4 flex items-center gap-1 text-sm font-medium text-royal hover:underline">
                    ดูงานที่ AI แนะนำเพื่อปิด Gap <ArrowRight className="h-4 w-4" />
                  </Link>
                )}
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
