"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, ClipboardList, X } from "lucide-react";
import { useData } from "@/context/DataContext";
import { analysisOf, capabilityProfile } from "@/lib/analysis";
import { thDate } from "@/lib/format";
import { AIExplainCard, Badge, Card, EmptyState, PageHeader, useHumanize } from "@/components/ui";

export default function ApprovalsPage() {
  const { ds, isManager, reviewEvidence, setSubjectId } = useData();
  const h = useHumanize();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  if (!isManager) return <EmptyState>หน้านี้สำหรับหัวหน้างาน</EmptyState>;

  const pendingEv = ds.evidence.filter((e) => e.status === "pending");
  const pendingPlans = ds.developmentPlans.filter((p) => p.status === "submitted");
  const recent = ds.evidence.filter((e) => e.status === "approved" || e.status === "rejected").filter((e) => e.reviewedAt && e.reviewedAt > "2026-12-01").slice(0, 5);
  const emp = (id: string) => ds.employees.find((e) => e.id === id);
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;

  const decide = async (id: string, approve: boolean) => {
    setBusy(id);
    try {
      await reviewEvidence(id, approve, notes[id] ?? "");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div>
      <PageHeader title="รายการรอรับรอง" subtitle="Evidence ที่ได้รับการรับรองจึงจะนำไปใช้คำนวณระดับความสามารถ (BR-008) — หลังรับรอง AI จะวิเคราะห์ Capability ใหม่ทันที" />

      <h2 className="mb-3 flex items-center gap-2 text-base font-semibold text-navy"><ClipboardList className="h-4 w-4" /> Evidence รอรับรอง ({pendingEv.length})</h2>
      <div className="space-y-4">
        {pendingEv.length === 0 && <EmptyState>ไม่มี Evidence รอรับรอง</EmptyState>}
        {pendingEv.map((e) => {
          const w = ds.workItems.find((x) => x.id === e.workItemId);
          const a = w ? analysisOf(ds, w.id) : undefined;
          const person = emp(e.employeeId);
          const prof = capabilityProfile(ds, e.employeeId);
          return (
            <AIExplainCard
              key={e.id}
              title={`${person?.name} — ${e.title}`}
              tone="amber"
              headerRight={<Badge tone="slate">{e.type} · {thDate(e.date)}</Badge>}
              found={
                <div className="space-y-1">
                  <p>{e.description || "-"}</p>
                  <p className="text-xs">งานที่เชื่อมโยง: <b>{w?.title}</b></p>
                  <p className="text-xs">ผลลัพธ์ของงาน: {w?.outcome || "-"}</p>
                </div>
              }
              reasoning={
                a ? (
                  <div className="space-y-1">
                    <p>{h(a.reasoning)}</p>
                    <p className="text-xs text-slate-500">หากรับรอง ระดับความสามารถที่ได้รับผลกระทบ:</p>
                    <ul className="text-xs">
                      {a.competencies.map((c) => {
                        const cur = prof.find((p) => p.competencyId === c.competencyId)?.level ?? 0;
                        return (
                          <li key={c.competencyId}>
                            {compName(c.competencyId)}: ระดับ {cur} → <b>{Math.max(cur, c.level)}</b>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : "-"
              }
              works={w ? [w] : []}
              evidence={[e]}
              confidence={a?.confidence ?? 0}
              modelVersion={a?.modelVersion}
            >
              <div className="flex flex-wrap items-center gap-2">
                <input className="input flex-1" placeholder="ความเห็นของหัวหน้างาน (ถ้ามี)" value={notes[e.id] ?? ""} onChange={(ev) => setNotes((s) => ({ ...s, [e.id]: ev.target.value }))} />
                <button className="btn-danger text-xs" disabled={busy === e.id} onClick={() => decide(e.id, false)}><X className="h-3.5 w-3.5" /> ไม่รับรอง</button>
                <button className="btn-success text-xs" disabled={busy === e.id} onClick={() => decide(e.id, true)}><Check className="h-3.5 w-3.5" /> รับรอง Evidence</button>
              </div>
            </AIExplainCard>
          );
        })}
      </div>

      <h2 className="mb-3 mt-8 text-base font-semibold text-navy">แผนพัฒนารอรับรอง ({pendingPlans.length})</h2>
      <div className="space-y-3">
        {pendingPlans.length === 0 && <EmptyState>ไม่มีแผนพัฒนารอรับรอง</EmptyState>}
        {pendingPlans.map((p) => (
          <Card key={p.id} title={`${emp(p.employeeId)?.name} — ${p.goal}`}>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
              {p.items.map((i, idx) => <li key={idx}>{i.title} <span className="text-xs text-slate-400">({compName(i.competencyId)} → ระดับ {i.targetLevel}, กำหนด {thDate(i.dueDate)})</span></li>)}
            </ul>
            <Link href="/development" onClick={() => setSubjectId(p.employeeId)} className="btn-primary mt-3 text-xs">ตรวจสอบและรับรองแผน</Link>
          </Card>
        ))}
      </div>

      {recent.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-base font-semibold text-navy">ดำเนินการล่าสุด</h2>
          <Card>
            <ul className="divide-y divide-slate-100 text-sm">
              {recent.map((e) => (
                <li key={e.id} className="flex items-center justify-between py-2">
                  <span>{emp(e.employeeId)?.nickname} — {e.title}</span>
                  <Badge tone={e.status === "approved" ? "emerald" : "rose"}>{e.status === "approved" ? "รับรองแล้ว" : "ไม่รับรอง"}</Badge>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </div>
  );
}
