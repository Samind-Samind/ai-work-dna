"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, Gauge, Rocket, Sparkles, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useData } from "@/context/DataContext";
import { outOfJd, readiness, teamCapability, workload, worksOf } from "@/lib/analysis";
import { CHART, PLAN_STATUS } from "@/lib/format";
import { AIDisclaimer, AIExplainCard, Badge, Card, EmptyState, PageHeader, ProgressBar, StatCard, cn } from "@/components/ui";

const CELL = ["bg-slate-50 text-slate-300", "bg-blue-50 text-blue-700", "bg-blue-100 text-blue-800", "bg-blue-300 text-blue-950", "bg-blue-600 text-white", "bg-blue-800 text-white"];

export default function TeamPage() {
  const { ds, me, isManager, setSubjectId } = useData();
  const router = useRouter();
  if (!isManager || !me) return <EmptyState>หน้านี้สำหรับหัวหน้างาน</EmptyState>;

  const tc = teamCapability(ds, me.teamId);
  const posName = (id: string | null) => ds.positions.find((p) => p.id === id)?.title ?? "-";
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;

  const members = tc.members.map((m) => {
    const o = outOfJd(ds, m.id);
    const wl = workload(ds, m.id);
    const r = m.targetPositionId ? readiness(ds, m.id, m.targetPositionId) : null;
    const plan = ds.developmentPlans.find((p) => p.employeeId === m.id);
    return { m, o, wl, r, plan, current: worksOf(ds, m.id).filter((w) => w.status === "in_progress") };
  });

  const avgOut = Math.round(members.reduce((s, x) => s + x.o.percent, 0) / Math.max(members.length, 1));
  const pending = ds.evidence.filter((e) => e.status === "pending").length + ds.developmentPlans.filter((p) => p.status === "submitted").length;
  const futureRows = tc.rows.filter((r) => r.futureLevel > 0);
  const futureGaps = futureRows.filter((r) => r.futureGap);
  const upcoming = ds.projects.filter((p) => p.teamId === me.teamId && p.status === "planning");
  const hiddenTalents = members.flatMap((x) => x.o.hidden.filter((h) => h.positionId !== x.m.positionId).slice(0, 1).map((h) => ({ ...x, h })));

  const chart = members.map((x) => ({ name: x.m.nickname, planned: x.wl.total - x.wl.urgent - x.wl.additional, urgent: x.wl.urgent, additional: x.wl.additional }));

  const open = (id: string, href: string) => {
    setSubjectId(id);
    router.push(href);
  };

  return (
    <div>
      <PageHeader code="08 — ภาพรวมทีม" title={`ทีมของคุณ${me.nickname}`} subtitle={`${me.department} · สมาชิก ${members.length} คน`} />
      <AIDisclaimer className="mb-6" />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="สมาชิกทีม" value={members.length} icon={<Users className="h-4 w-4" />} />
        <StatCard label="งานนอก JD เฉลี่ยของทีม" value={`${avgOut}%`} tone="amber" hint="สัญญาณของศักยภาพใหม่และภาระงานที่ไม่ได้ระบุ" />
        <StatCard label="ความสามารถที่ทีมยังขาด" value={futureGaps.length} tone="rose" hint={futureGaps.map((g) => g.competency.name).join(", ") || "ไม่มี"} />
        <StatCard label="รายการรอรับรอง" value={pending} tone="blue" hint={<a href="/approvals" className="text-royal hover:underline">ไปที่รายการรอรับรอง →</a>} />
      </div>

      {/* Members */}
      <Card title="สมาชิกทีม" className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-3 font-medium">บุคลากร</th>
                <th className="py-2 pr-3 font-medium">งานปัจจุบัน</th>
                <th className="py-2 pr-3 font-medium">ภาระงาน / งานแทรก</th>
                <th className="py-2 pr-3 font-medium">งานนอก JD</th>
                <th className="py-2 pr-3 font-medium">ความพร้อม → เป้าหมาย</th>
                <th className="py-2 pr-3 font-medium">แผนพัฒนา</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody>
              {members.map(({ m, o, wl, r, plan, current }) => (
                <tr key={m.id} className="border-b border-slate-100">
                  <td className="py-3 pr-3">
                    <div className="font-medium text-navy">{m.name}</div>
                    <div className="text-xs text-slate-500">{posName(m.positionId)}</div>
                  </td>
                  <td className="py-3 pr-3 text-xs text-slate-600">{current.length} งาน{current[0] && <div className="max-w-[180px] truncate text-slate-400">{current[0].title}</div>}</td>
                  <td className="py-3 pr-3 text-xs">
                    {wl.total} ชม. · <span className={wl.overloaded ? "font-medium text-rose-600" : "text-slate-600"}>นอกแผน {wl.outOfPlanPct}%</span>
                    {wl.overloaded && <div className="text-rose-600">ควรพิจารณาการกระจายงาน</div>}
                  </td>
                  <td className="py-3 pr-3"><Badge tone={o.percent >= 25 ? "amber" : "slate"}>{o.percent}% ({o.outCount} งาน)</Badge></td>
                  <td className="w-48 py-3 pr-3">
                    {r ? (
                      <>
                        <div className="flex justify-between text-xs"><span className="text-slate-600">{posName(m.targetPositionId)}</span><b className="text-royal">{r.percent}%</b></div>
                        <ProgressBar value={r.percent} className="mt-1" />
                      </>
                    ) : "-"}
                  </td>
                  <td className="py-3 pr-3">{plan ? <Badge tone={plan.status === "approved" ? "emerald" : plan.status === "submitted" ? "amber" : "slate"}>{PLAN_STATUS[plan.status]}</Badge> : <span className="text-xs text-slate-400">ยังไม่มี</span>}</td>
                  <td className="py-3 text-right">
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => open(m.id, "/dashboard")}>
                      ดูรายละเอียด <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        {/* Hidden talent */}
        <div className="space-y-4">
          <h2 className="flex items-center gap-2 text-base font-semibold text-navy"><Sparkles className="h-4 w-4 text-royal" /> ศักยภาพที่ซ่อนอยู่ในทีม</h2>
          {hiddenTalents.map(({ m, o, h }) => (
            <AIExplainCard
              key={m.id}
              title={`${m.nickname} (${posName(m.positionId)}) มีงานที่สอดคล้องกับ ${posName(h.positionId)}`}
              found={`งานนอก JD ${h.works.length} รายการสอดคล้องกับ ${posName(h.positionId)} โดยเฉลี่ย ${h.avgAlignment}% · Competency: ${h.competencyIds.map(compName).join(", ")}`}
              reasoning={`งานเหล่านี้ไม่ได้ระบุไว้ใน JD ${posName(m.positionId)} แต่มีความหมายตรงกับหน้าที่ใน JD ${posName(h.positionId)} และมี Evidence รองรับ — เป็นข้อมูลประกอบการมอบหมายงานและการพัฒนา ไม่ใช่คำแนะนำเรื่องการปรับตำแหน่ง`}
              works={h.works}
              evidence={h.evidence}
              confidence={h.avgAlignment}
              confidenceLabel="ความสอดคล้อง"
              tone="blue"
              defaultOpen={m.id === "E001"}
              headerRight={<Badge tone="amber">นอก JD {o.percent}%</Badge>}
            />
          ))}
        </div>

        <div className="space-y-6">
          <Card title="ภาระงานและงานแทรก (ชั่วโมง, รอบ 12 เดือน)" icon={<Gauge className="h-4 w-4 text-royal" />}>
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={chart} margin={{ left: -10, right: 8 }}>
                  <CartesianGrid vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748B" }} axisLine={false} tickLine={false} />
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

          <Card title="ความสามารถที่โครงการใหม่ต้องการ" icon={<Rocket className="h-4 w-4 text-rose-600" />}>
            {upcoming.map((p) => (
              <div key={p.id} className="mb-3 text-sm">
                <div className="font-medium text-navy">{p.name}</div>
                <div className="text-xs text-slate-500">{p.description}</div>
              </div>
            ))}
            <ul className="space-y-2">
              {futureRows.map((r) => (
                <li key={r.competency.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="text-slate-700">{r.competency.name}</span>
                  <span className="flex items-center gap-2 text-xs">
                    ต้องการระดับ {r.futureLevel} · ทีมมีสูงสุด {r.maxLevel}
                    {r.futureGap ? <Badge tone="rose">ยังขาด</Badge> : <Badge tone="emerald">พร้อม</Badge>}
                  </span>
                </li>
              ))}
            </ul>
            {futureGaps.length > 0 && (
              <p className="mt-3 rounded bg-rose-50 p-2 text-xs text-rose-800">
                จากข้อมูลที่พบ ทีมยังไม่มีบุคลากรที่มี Evidence ด้าน {futureGaps.map((g) => g.competency.name).join(", ")} ถึงระดับที่โครงการต้องการ —
                ควรพิจารณามอบหมายงานพัฒนาให้ผู้ที่มีศักยภาพก่อนโครงการเริ่ม
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* Capability matrix */}
      <Card title="ความสามารถของทีม (ระดับที่มีหลักฐานรับรอง)" className="mt-6">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-3 font-medium">Competency</th>
                {tc.members.map((m) => <th key={m.id} className="px-1 py-2 text-center font-medium">{m.nickname}</th>)}
                <th className="px-2 py-2 text-center font-medium">ความครอบคลุม (≥3)</th>
                <th className="px-2 py-2 text-center font-medium">ความต้องการอนาคต</th>
              </tr>
            </thead>
            <tbody>
              {tc.rows.map((r) => (
                <tr key={r.competency.id} className="border-b border-slate-100">
                  <td className="py-2 pr-3 text-slate-700">{r.competency.name}</td>
                  {r.levels.map((l) => (
                    <td key={l.member.id} className="px-1 py-1.5">
                      <div title={`${l.member.nickname}: ระดับ ${l.level}`} className={cn("mx-auto flex h-8 w-12 items-center justify-center rounded text-xs font-semibold", CELL[l.level])}>{l.level || "–"}</div>
                    </td>
                  ))}
                  <td className="px-2 text-center text-xs"><span className={r.coverage === 0 ? "font-medium text-rose-600" : "text-slate-600"}>{r.coverage}/{tc.members.length} คน</span></td>
                  <td className="px-2 text-center">{r.futureLevel ? <Badge tone={r.futureGap ? "rose" : "emerald"}>ระดับ {r.futureLevel}</Badge> : <span className="text-xs text-slate-300">–</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
          ระดับ
          {CELL.map((c, i) => <span key={i} className={cn("flex h-5 w-7 items-center justify-center rounded text-[10px] font-semibold", c)}>{i || "–"}</span>)}
          · ตัวเลขในช่องคือระดับ (ไม่ใช้สีเพียงอย่างเดียว)
        </div>
      </Card>
    </div>
  );
}
