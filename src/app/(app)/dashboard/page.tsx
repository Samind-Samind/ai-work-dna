"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, Briefcase, Compass, FolderKanban, ScanSearch } from "lucide-react";
import { useData } from "@/context/DataContext";
import { ANALYSIS_PERIOD } from "@/data/seedData";
import { capabilityProfile, insightsFor, outOfJd, readiness, worksOf } from "@/lib/analysis";
import { AIDisclaimer, AIExplainCard, Card, LevelDots, PageHeader, ProgressBar, StatCard, SubjectBanner } from "@/components/ui";

export default function DashboardPage() {
  const { ds, subject } = useData();
  if (!subject) return null;
  const pos = ds.positions.find((p) => p.id === subject.positionId);
  const target = ds.positions.find((p) => p.id === subject.targetPositionId);
  const o = outOfJd(ds, subject.id);
  const r = subject.targetPositionId ? readiness(ds, subject.id, subject.targetPositionId) : null;
  const profile = capabilityProfile(ds, subject.id);
  const works = worksOf(ds, subject.id);
  const projectIds = new Set(works.map((w) => w.projectId).filter(Boolean));
  const projects = ds.projects.filter((p) => projectIds.has(p.id));
  const insights = insightsFor(ds, subject);
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;

  return (
    <div>
      <SubjectBanner />
      <PageHeader
        code="01 — MY WORKDNA"
        title={`สวัสดี คุณ${subject.nickname}`}
        subtitle={`${pos?.title} (${pos?.titleTh}) · ระดับ ${subject.level} · ${subject.department}`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={target ? `Career Readiness → ${target.title}` : "Career Readiness"}
          value={r ? `${r.percent}%` : "—"}
          hint={r ? `${r.strengths.length} จุดแข็ง · ${r.gaps.length} Gap` : "ยังไม่ได้เลือกตำแหน่งเป้าหมาย"}
          tone="blue"
          icon={<Compass className="h-4 w-4" />}
        />
        <StatCard label="งานนอก JD ปัจจุบัน" value={`${o.percent}%`} hint={`${o.outCount} จาก ${o.total} งาน · ${ANALYSIS_PERIOD.label}`} tone="amber" icon={<ScanSearch className="h-4 w-4" />} />
        <StatCard label="งานทั้งหมด" value={works.length} hint={`${works.filter((w) => w.status === "in_progress").length} กำลังทำ · ${works.filter((w) => w.status === "not_started").length} งานอนาคต`} icon={<Briefcase className="h-4 w-4" />} />
        <StatCard label="Capability ที่มี Evidence รับรอง" value={profile.filter((p) => p.level > 0).length} hint={`Evidence รับรองแล้ว ${ds.evidence.filter((e) => e.employeeId === subject.id && e.status === "approved").length} รายการ`} tone="emerald" icon={<BadgeCheck className="h-4 w-4" />} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-navy">AI Insight</h2>
            <span className="text-xs text-slate-500">ทุกข้อสรุปย้อนกลับไปดูงานและ Evidence ต้นทางได้</span>
          </div>
          <AIDisclaimer />
          {insights.map((i) => (
            <AIExplainCard
              key={i.kind}
              title={i.title}
              found={i.found}
              reasoning={i.reasoning}
              works={i.sourceWorks.slice(0, 6)}
              evidence={i.sourceEvidence.slice(0, 4)}
              confidence={i.confidence}
              tone={i.tone}
              defaultOpen={i.kind === "out_of_jd" || i.kind === "gap"}
              headerRight={
                <Link href={i.href} className="text-xs font-medium text-royal hover:underline">
                  ดูรายละเอียด
                </Link>
              }
            />
          ))}
        </div>

        <div className="space-y-6">
          {r && target && (
            <Card title={`ความพร้อมสู่ ${target.title}`} icon={<Compass className="h-4 w-4 text-royal" />}>
              <div className="flex items-end gap-2">
                <div className="text-4xl font-semibold text-royal">{r.percent}%</div>
                <div className="pb-1 text-xs text-slate-500">ตัวช่วยวางแผน ไม่ใช่เกณฑ์เลื่อนตำแหน่ง</div>
              </div>
              <ProgressBar value={r.percent} className="mt-3" />
              <ul className="mt-4 space-y-2.5">
                {r.rows.map((row) => (
                  <li key={row.competencyId} className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate text-slate-600">{compName(row.competencyId)}</span>
                    <LevelDots level={row.current} target={row.required} />
                  </li>
                ))}
              </ul>
              <Link href="/career" className="mt-4 flex items-center gap-1 text-sm font-medium text-royal hover:underline">
                เปิด Career Navigator <ArrowRight className="h-4 w-4" />
              </Link>
            </Card>
          )}

          <Card title="Project ที่มีส่วนร่วม" icon={<FolderKanban className="h-4 w-4 text-royal" />}>
            <ul className="space-y-3">
              {projects.map((p) => (
                <li key={p.id}>
                  <div className="flex justify-between text-sm">
                    <span className="truncate font-medium text-slate-700">{p.name}</span>
                    <span className="text-xs text-slate-500">{p.progress}%</span>
                  </div>
                  <ProgressBar value={p.progress} tone={p.status === "completed" ? "emerald" : "blue"} className="mt-1" />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
