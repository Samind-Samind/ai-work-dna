"use client";

import { AlertTriangle, CheckCircle2, Loader2, Sparkles, X } from "lucide-react";
import { useData } from "@/context/DataContext";
import { cn } from "./ui";

/** แถบสถานะการเชื่อมต่อ AI และงานวิเคราะห์ที่กำลังทำงาน */
export function AiStatusBar() {
  const { aiStatus, aiJob, dismissAiJob } = useData();
  if (!aiStatus) return null;

  if (aiJob?.running) {
    const pct = aiJob.total ? Math.round((aiJob.done / aiJob.total) * 100) : 0;
    return (
      <Bar tone="blue">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
        <span className="flex-1">
          {aiJob.kind === "analyze"
            ? `AI (${aiStatus.configured ? aiStatus.model : "ตัววิเคราะห์สำรอง"}) กำลังวิเคราะห์งาน ${aiJob.done}/${aiJob.total} รายการ — ผลจะแสดงทันทีที่เสร็จ`
            : `AI (${aiStatus.model}) กำลังค้นหางานจริงที่ช่วยพัฒนาความสามารถ...`}
        </span>
        {aiJob.kind === "analyze" && (
          <div className="hidden h-1.5 w-32 overflow-hidden rounded-full bg-blue-100 sm:block">
            <div className="h-full bg-royal transition-all" style={{ width: `${pct}%` }} />
          </div>
        )}
      </Bar>
    );
  }

  if (aiJob?.message) {
    return (
      <Bar tone={aiJob.failed ? "rose" : "emerald"}>
        {aiJob.failed ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
        <span className="flex-1">{aiJob.message}</span>
        <button className="rounded p-0.5 hover:bg-black/5" onClick={dismissAiJob} aria-label="ปิด">
          <X className="h-4 w-4" />
        </button>
      </Bar>
    );
  }

  if (!aiStatus.configured) {
    return (
      <Bar tone="amber">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span className="flex-1">
          AI ใช้งานไม่ได้ในขณะนี้ — งานใหม่จะวิเคราะห์ด้วยตัววิเคราะห์สำรองแบบกฎ (ความมั่นใจต่ำ) คุณสามารถ “กำหนดเอง” ในหน้าจับคู่งานกับ JD
          และ “แนะนำจากข้อมูลโครงการ” หรือเพิ่มงานพัฒนาเองในหน้าแผนพัฒนาได้ (ผู้ดูแลระบบ: ตรวจสอบ <code className="font-mono">GEMINI_API_KEY</code>)
        </span>
      </Bar>
    );
  }

  return null;
}

function Bar({ tone, children }: { tone: "blue" | "amber" | "rose" | "emerald"; children: React.ReactNode }) {
  const cls = {
    blue: "border-blue-200 bg-blue-50 text-blue-900",
    amber: "border-amber-200 bg-amber-50 text-amber-900",
    rose: "border-rose-200 bg-rose-50 text-rose-900",
    emerald: "border-emerald-200 bg-emerald-50 text-emerald-900",
  }[tone];
  return <div className={cn("mb-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs", cls)}>{children}</div>;
}

/** ป้ายบอกที่มาของผล AI */
export function ModelTag({ modelVersion }: { modelVersion?: string | null }) {
  if (!modelVersion) return null;
  const real = modelVersion.startsWith("gemini");
  return (
    <span className={cn("inline-flex items-center gap-1 text-[11px]", real ? "text-slate-400" : "text-amber-700")}>
      <Sparkles className="h-3 w-3" />
      {real ? `วิเคราะห์โดย Google ${modelVersion}` : modelVersion === "rule-fallback" ? "ตัววิเคราะห์สำรองแบบกฎ (ไม่ใช่ AI) — ความมั่นใจต่ำ ควรให้คนตรวจสอบ" : modelVersion === "manual" ? "กำหนดโดยคน (ไม่ใช้ AI)" : `รุ่น: ${modelVersion}`}
    </span>
  );
}
