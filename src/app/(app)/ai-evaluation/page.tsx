"use client";

import { Fragment, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, FlaskConical, Info, XCircle } from "lucide-react";
import { useData } from "@/context/DataContext";
import { evaluateAi, type WorkEval } from "@/lib/evaluation";
import { Badge, Card, EmptyState, PageHeader, StatCard, cn, useHumanize } from "@/components/ui";

const pct = (n: number) => `${Math.round(n * 100)}%`;

export default function AiEvaluationPage() {
  const { ds, isManager, me } = useData();
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  if (!me) return null;

  const s = evaluateAi(ds);
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;
  const empName = (id: string) => ds.employees.find((e) => e.id === id)?.name.split(" ")[0] ?? id;
  const byEmp = Array.from(new Set(s.evaluated.map((e) => e.work.employeeId))).map((id) => {
    const sub = evaluateAi(ds, [id]);
    return { id, n: sub.evaluated.length, out: sub.outOfJd.accuracy, comp: sub.competency.f1, within1: sub.level.within1 };
  });
  const rows = s.evaluated.filter((e) => !onlyDiff || !e.outMatch || e.compExtra.length || e.compMissed.length);
  const reviewed = s.review.accepted + s.review.edited + s.review.rejected;

  return (
    <div>
      <PageHeader
        title="ความแม่นยำของ AI"
        subtitle={`เทียบผลวิเคราะห์งานของ AI${s.coverage.model ? ` (${s.coverage.model})` : ""} กับผลที่คาดหวังที่เตรียมไว้ล่วงหน้า ${s.coverage.total} งาน — ใช้ผลเดิมของ AI ก่อนคนแก้ไข`}
      />

      <div className="mb-6 flex items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-royal" />
        <span>
          “ผลที่คาดหวัง” จัดทำโดยผู้ออกแบบข้อมูลตัวอย่าง ไม่ใช่การประเมินโดยผู้เชี่ยวชาญอิสระ ตัวเลขนี้ใช้ดูแนวโน้มความสอดคล้องของ AI กับการตัดสินของคน
          ก่อนใช้งานจริงควรให้หัวหน้างาน / HR หลายคนจัดทำผลที่คาดหวังบนข้อมูลจริง
          {!isManager && " · บุคลากรเห็นเฉพาะผลของงานตนเอง"}
        </span>
      </div>

      {s.evaluated.length === 0 ? (
        <EmptyState>
          ยังไม่มีผลวิเคราะห์จาก AI ให้ประเมิน
          {s.coverage.fallback > 0 && ` — ${s.coverage.fallback} งานใช้ตัววิเคราะห์สำรองแบบกฎ (ไม่นับ)`}
        </EmptyState>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard label="จัดงานนอก JD ถูก" value={pct(s.outOfJd.accuracy)} hint={`${s.outOfJd.tp + s.outOfJd.tn} จาก ${s.evaluated.length} งาน`} tone="blue" />
            <StatCard label="จับคู่ Competency ถูก (F1)" value={pct(s.competency.f1)} hint={`ถูก ${s.competency.hit} · เกิน ${s.competency.extra} · ขาด ${s.competency.missed}`} tone="blue" />
            <StatCard label="ระดับต่างไม่เกิน 1 ขั้น" value={pct(s.level.within1)} hint={`ตรงพอดี ${pct(s.level.exact)} · คลาดเฉลี่ย ${s.level.mae.toFixed(2)} ขั้น`} tone="emerald" />
            <StatCard label="ตำแหน่งที่เกี่ยวข้องตรงกัน" value={pct(s.related.hitRate)} hint={`อย่างน้อย 1 ตำแหน่ง · ${s.related.n} งาน`} tone="emerald" />
            <StatCard label="คนยอมรับผล AI" value={reviewed ? pct(s.review.acceptanceRate) : "—"} hint={reviewed ? `ยอมรับ ${s.review.accepted} · แก้ไข ${s.review.edited} · ปฏิเสธ ${s.review.rejected}` : `ยังไม่มีการตรวจ · รอตรวจ ${s.review.pending} งาน`} tone="amber" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card title="การจัดประเภทงานนอก JD" icon={<FlaskConical className="h-4 w-4 text-royal" />}>
              <table className="w-full text-sm">
                <caption className="sr-only">ตารางเทียบผล AI กับผลที่คาดหวัง</caption>
                <thead>
                  <tr className="text-xs text-slate-500">
                    <th className="py-2 text-left font-medium">ผลที่คาดหวัง ↓ / AI →</th>
                    <th className="py-2 font-medium">นอก JD</th>
                    <th className="py-2 font-medium">ตาม JD</th>
                  </tr>
                </thead>
                <tbody className="text-center">
                  <tr className="border-t border-slate-100">
                    <th className="py-2 text-left font-medium text-slate-700">นอก JD</th>
                    <td className="bg-emerald-50 py-2 font-semibold text-emerald-800">{s.outOfJd.tp} <span className="text-xs font-normal">ถูก</span></td>
                    <td className="bg-rose-50 py-2 font-semibold text-rose-800">{s.outOfJd.fn} <span className="text-xs font-normal">AI มองไม่เห็น</span></td>
                  </tr>
                  <tr className="border-t border-slate-100">
                    <th className="py-2 text-left font-medium text-slate-700">ตาม JD</th>
                    <td className="bg-rose-50 py-2 font-semibold text-rose-800">{s.outOfJd.fp} <span className="text-xs font-normal">AI จัดเกิน</span></td>
                    <td className="bg-emerald-50 py-2 font-semibold text-emerald-800">{s.outOfJd.tn} <span className="text-xs font-normal">ถูก</span></td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-3 text-xs text-slate-500">
                Precision {pct(s.outOfJd.precision)} (งานที่ AI บอกว่านอก JD ถูกจริงกี่ส่วน) · Recall {pct(s.outOfJd.recall)} (งานนอก JD จริงที่ AI พบ) · F1 {pct(s.outOfJd.f1)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                หน้าที่ใน JD ที่จับคู่: Precision {pct(s.duty.precision)} · Recall {pct(s.duty.recall)} · F1 {pct(s.duty.f1)}
              </p>
            </Card>

            <Card title="แยกตามบุคลากร">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th className="py-2 font-medium">บุคลากร</th>
                    <th className="py-2 font-medium">งาน</th>
                    <th className="py-2 font-medium">นอก JD ถูก</th>
                    <th className="py-2 font-medium">Competency F1</th>
                    <th className="py-2 font-medium">ระดับ ±1</th>
                  </tr>
                </thead>
                <tbody>
                  {byEmp.map((r) => (
                    <tr key={r.id} className="border-t border-slate-100">
                      <td className="py-2 text-slate-700">{empName(r.id)}</td>
                      <td className="py-2">{r.n}</td>
                      <td className="py-2">{pct(r.out)}</td>
                      <td className="py-2">{pct(r.comp)}</td>
                      <td className="py-2">{pct(r.within1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 text-xs text-slate-500">
                ประเมินได้ {s.coverage.realAi} จาก {s.coverage.total} งาน
                {s.coverage.fallback > 0 && ` · ตัววิเคราะห์สำรอง ${s.coverage.fallback} งาน (ไม่นับ)`}
                {s.coverage.manualOnly > 0 && ` · คนกำหนดเอง ${s.coverage.manualOnly} งาน (ไม่นับ)`}
                {s.coverage.missing > 0 && ` · ยังไม่ได้วิเคราะห์ ${s.coverage.missing} งาน`}
              </p>
            </Card>
          </div>

          <Card
            className="mt-6"
            title="รายละเอียดรายงาน"
            right={
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} />
                แสดงเฉพาะงานที่ไม่ตรง
              </label>
            }
          >
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th className="py-2 pr-3 font-medium">งาน</th>
                    <th className="py-2 pr-3 font-medium">บุคลากร</th>
                    <th className="py-2 pr-3 font-medium">นอก JD (คาดหวัง / AI)</th>
                    <th className="py-2 pr-3 font-medium">Competency</th>
                    <th className="py-2 font-medium"><span className="sr-only">รายละเอียด</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr><td colSpan={5} className="py-4 text-center text-xs text-slate-500">ทุกงานตรงกับผลที่คาดหวัง</td></tr>
                  )}
                  {rows.map((e) => (
                    <Fragment key={e.work.id}>
                      <tr className="border-t border-slate-100 align-top">
                        <td className="py-2 pr-3 text-slate-800">{e.work.title}</td>
                        <td className="py-2 pr-3 text-slate-600">{empName(e.work.employeeId)}</td>
                        <td className="py-2 pr-3">
                          <span className="inline-flex items-center gap-1">
                            {e.outMatch ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-label="ตรง" /> : <XCircle className="h-4 w-4 text-rose-600" aria-label="ไม่ตรง" />}
                            <span className="text-xs text-slate-600">{e.expectedOut ? "นอก" : "ตาม"} / {e.aiOut ? "นอก" : "ตาม"}</span>
                          </span>
                        </td>
                        <td className="py-2 pr-3 text-xs">
                          <span className="text-emerald-700">ถูก {e.compHit.length}</span>
                          {e.compExtra.length > 0 && <span className="text-amber-700"> · เกิน {e.compExtra.length}</span>}
                          {e.compMissed.length > 0 && <span className="text-rose-700"> · ขาด {e.compMissed.length}</span>}
                        </td>
                        <td className="py-2 text-right">
                          <button className="btn-ghost px-1.5 py-1" aria-expanded={open === e.work.id} aria-label={`รายละเอียด ${e.work.title}`} onClick={() => setOpen(open === e.work.id ? null : e.work.id)}>
                            {open === e.work.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                          </button>
                        </td>
                      </tr>
                      {open === e.work.id && (
                        <tr>
                          <td colSpan={5} className="pb-3">
                            <Detail e={e} compName={compName} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

function Detail({ e, compName }: { e: WorkEval; compName: (id: string) => string }) {
  const h = useHumanize();
  const list = (items: { competencyId: string; level: number }[]) =>
    items.length ? items.map((c) => `${compName(c.competencyId)} ระดับ ${c.level}`).join(", ") : "—";
  return (
    <div className="grid gap-3 rounded-lg bg-slate-50 p-3 text-xs md:grid-cols-2">
      <div>
        <div className="mb-1 font-semibold text-slate-500">ผลที่คาดหวัง</div>
        <div className="text-slate-700">{list(e.expected.competencies)}</div>
        <div className="mt-1 text-slate-500">{h(e.expected.reasoning)}</div>
      </div>
      <div>
        <div className="mb-1 font-semibold text-slate-500">AI</div>
        <div className="text-slate-700">{list(e.ai.competencies)}</div>
        <div className="mt-1 text-slate-500">{h(e.ai.reasoning)}</div>
      </div>
      {e.levelDiffs.some((d) => d.ai !== d.expected) && (
        <div className="md:col-span-2">
          {e.levelDiffs
            .filter((d) => d.ai !== d.expected)
            .map((d) => (
              <Badge key={d.competencyId} tone="amber" className={cn("mr-1")}>
                {compName(d.competencyId)}: คาดหวัง {d.expected} · AI {d.ai}
              </Badge>
            ))}
        </div>
      )}
    </div>
  );
}
