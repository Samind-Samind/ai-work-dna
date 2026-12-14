"use client";

import { useState } from "react";
import { FileStack, Layers } from "lucide-react";
import { useData } from "@/context/DataContext";
import { thDate } from "@/lib/format";
import { Badge, Card, LevelDots, PageHeader, cn } from "@/components/ui";

export default function JdPage() {
  const { ds, subject } = useData();
  const [tab, setTab] = useState<"jd" | "comp">("jd");
  const [posId, setPosId] = useState<string>(subject?.positionId ?? "P-BA");
  const jds = ds.jobDescriptions.filter((j) => j.positionId === posId).sort((a, b) => b.version.localeCompare(a.version));
  const compName = (id: string) => ds.competencies.find((c) => c.id === id)?.name ?? id;

  return (
    <div>
      <PageHeader title="Job Description & Competency" subtitle="ข้อมูลอ้างอิงที่ AI ใช้เปรียบเทียบงาน — ระบบใช้ JD Version ที่ใช้งานอยู่ในปัจจุบัน (BR-001)" />
      <div className="mb-4 flex gap-1.5">
        {([["jd", "Job Description"], ["comp", "Competency"]] as const).map(([id, l]) => (
          <button key={id} onClick={() => setTab(id)} className={cn("rounded-full px-3 py-1 text-xs font-medium", tab === id ? "bg-navy text-white" : "bg-white text-slate-600 ring-1 ring-slate-200")}>{l}</button>
        ))}
      </div>

      {tab === "jd" ? (
        <div className="grid gap-6 lg:grid-cols-4">
          <div className="space-y-1">
            {ds.positions.map((p) => (
              <button key={p.id} onClick={() => setPosId(p.id)} className={cn("w-full rounded-lg px-3 py-2 text-left text-sm", posId === p.id ? "bg-navy text-white" : "hover:bg-white")}>
                <div className="font-medium">{p.title}</div>
                <div className={cn("text-xs", posId === p.id ? "text-slate-300" : "text-slate-500")}>{p.titleTh} · {p.level}</div>
              </button>
            ))}
          </div>
          <div className="space-y-4 lg:col-span-3">
            {jds.map((j) => (
              <Card key={j.id} icon={<FileStack className="h-4 w-4 text-royal" />} title={`${j.id} · Version ${j.version}`} right={j.active ? <Badge tone="emerald">ใช้งานอยู่</Badge> : <Badge tone="slate">ปิดใช้งาน</Badge>}>
                <p className="text-sm text-slate-600">{j.summary}</p>
                <p className="mt-1 text-xs text-slate-400">วันที่เริ่มใช้ {thDate(j.effectiveDate)}</p>
                <h3 className="mb-2 mt-4 text-sm font-semibold text-navy">หน้าที่และความรับผิดชอบ</h3>
                <ul className="space-y-1.5 text-sm">
                  {j.responsibilities.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-2">
                      <Badge tone="slate">{r.id}</Badge>
                      <span className="text-slate-700">{r.text}</span>
                      {r.competencyIds.map((c) => <span key={c} className="text-xs text-slate-400">#{compName(c)}</span>)}
                    </li>
                  ))}
                </ul>
                <h3 className="mb-2 mt-4 text-sm font-semibold text-navy">Competency และระดับที่คาดหวัง</h3>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {j.competencies.map((c) => (
                    <li key={c.competencyId} className="flex items-center justify-between gap-2 rounded bg-slate-50 px-3 py-2 text-sm">
                      <span>{compName(c.competencyId)}</span>
                      <LevelDots level={c.expectedLevel} />
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {ds.competencies.map((c) => (
            <Card key={c.id} icon={<Layers className="h-4 w-4 text-royal" />} title={c.name} right={<Badge tone="slate">{c.id}</Badge>}>
              <div className="text-sm text-slate-500">{c.nameTh}</div>
              <p className="mt-1 text-sm text-slate-700">{c.description}</p>
              <ol className="mt-3 space-y-1 text-xs text-slate-600">
                {c.levels.map((l, i) => <li key={i}><b className="text-navy">ระดับ {i + 1}:</b> {l}</li>)}
              </ol>
              <div className="mt-3 text-xs"><span className="text-slate-500">ตัวบ่งชี้:</span> {c.indicators.join(" · ")}</div>
              <div className="mt-1 flex flex-wrap gap-1 text-xs"><span className="text-slate-500">ตัวอย่างหลักฐาน:</span>{c.evidenceExamples.map((e) => <Badge key={e} tone="blue">{e}</Badge>)}</div>
              <div className="mt-2 text-xs text-slate-500">ตำแหน่งที่เกี่ยวข้อง: {ds.jobDescriptions.filter((j) => j.active && j.competencies.some((x) => x.competencyId === c.id)).map((j) => ds.positions.find((p) => p.id === j.positionId)?.title).join(", ")}</div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
