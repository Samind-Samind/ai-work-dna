"use client";

import { History } from "lucide-react";
import { useData } from "@/context/DataContext";
import { thDateTime } from "@/lib/format";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";

const TONE = { approved: "emerald", rejected: "rose", edited: "blue", info: "slate" } as const;
const LABEL = { approved: "อนุมัติ / ยอมรับ", rejected: "ปฏิเสธ", edited: "แก้ไข", info: "บันทึก" } as const;

export default function AuditPage() {
  const { ds, isManager } = useData();
  const logs = [...ds.auditLogs].sort((a, b) => b.at.localeCompare(a.at));
  const emp = (id: string | null) => ds.employees.find((e) => e.id === id)?.nickname ?? "-";
  return (
    <div>
      <PageHeader title="ประวัติการใช้งาน" subtitle={`บันทึกการใช้งาน การตัดสินใจต่อผล AI และการรับรอง (FR-025) — ${isManager ? "ทั้งทีม" : "เฉพาะข้อมูลของคุณ"} · บันทึกถาวร แก้ไขหรือลบไม่ได้`} />
      <Card icon={<History className="h-4 w-4 text-royal" />} title={`${logs.length} รายการ`}>
        {logs.length === 0 ? (
          <EmptyState>ยังไม่มีบันทึก</EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3 font-medium">วันเวลา</th>
                  <th className="py-2 pr-3 font-medium">ผู้ใช้งาน</th>
                  <th className="py-2 pr-3 font-medium">การกระทำ</th>
                  <th className="py-2 pr-3 font-medium">ข้อมูลที่เปลี่ยน</th>
                  <th className="py-2 pr-3 font-medium">บุคลากร</th>
                  <th className="py-2 pr-3 font-medium">รุ่น AI</th>
                  <th className="py-2 pr-3 font-medium">ผล</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100 align-top">
                    <td className="whitespace-nowrap py-2.5 pr-3 text-xs text-slate-500">{thDateTime(l.at)}</td>
                    <td className="py-2.5 pr-3 text-xs">{l.actorName}</td>
                    <td className="py-2.5 pr-3 font-medium text-navy">{l.action}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-600"><div className="font-medium text-slate-700">{l.target}</div>{l.detail}</td>
                    <td className="py-2.5 pr-3 text-xs">{emp(l.employeeId)}</td>
                    <td className="py-2.5 pr-3 text-xs text-slate-500">{l.modelVersion ?? "-"}</td>
                    <td className="py-2.5 pr-3"><Badge tone={TONE[l.result]}>{LABEL[l.result]}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
