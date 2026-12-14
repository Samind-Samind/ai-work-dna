"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BadgeCheck,
  Briefcase,
  ClipboardList,
  Compass,
  Dna,
  FileStack,
  GitCompareArrows,
  History,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  ScanSearch,
  Sprout,
  Users,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { Badge, Modal, cn } from "./ui";
import { AiStatusBar } from "./AiStatusBar";

type NavItem = { href: string; label: string; code?: string; icon: typeof Users };

const PERSONAL: NavItem[] = [
  { href: "/dashboard", label: "My WorkDNA", code: "01", icon: LayoutDashboard },
  { href: "/work", label: "งานและโครงการ", code: "02", icon: Briefcase },
  { href: "/mapping", label: "AI Work Mapping", code: "03", icon: GitCompareArrows },
  { href: "/out-of-jd", label: "งานนอก JD", code: "04", icon: ScanSearch },
  { href: "/capability", label: "Capability & Evidence", code: "05", icon: BadgeCheck },
  { href: "/career", label: "Career Navigator", code: "06", icon: Compass },
  { href: "/development", label: "AI Development Plan", code: "07", icon: Sprout },
];

const MANAGER: NavItem[] = [
  { href: "/team", label: "Team Workforce Intelligence", code: "08", icon: Users },
  { href: "/approvals", label: "รายการรอรับรอง", icon: ClipboardList },
];

const COMMON: NavItem[] = [
  { href: "/jd", label: "JD & Competency", icon: FileStack },
  { href: "/audit", label: "Audit Log", icon: History },
];

function NavLinks({ items, pathname, badge }: { items: NavItem[]; pathname: string; badge?: Record<string, number> }) {
  return (
    <ul className="space-y-0.5">
      {items.map((n) => {
        const active = pathname === n.href || pathname.startsWith(n.href + "/");
        return (
          <li key={n.href}>
            <Link
              href={n.href}
              className={cn(
                "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition",
                active ? "bg-white/10 font-medium text-white" : "text-slate-400 hover:bg-white/5 hover:text-white",
              )}
            >
              <n.icon className="h-4 w-4 shrink-0" />
              <span className="flex-1 truncate">{n.label}</span>
              {badge?.[n.href] ? <span className="rounded-full bg-amber-500 px-1.5 text-[10px] font-semibold text-navy">{badge[n.href]}</span> : n.code && <span className="text-[10px] text-slate-500">{n.code}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { account, user, signOut, choosePersona } = useAuth();
  const { ds, me, subject, setSubjectId, isManager, resetDemo } = useData();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const pos = ds.positions.find((p) => p.id === me?.positionId);
  const team = ds.employees.filter((e) => e.teamId === account?.teamId && e.role === "employee");
  const pendingCount =
    ds.evidence.filter((e) => e.status === "pending").length + ds.developmentPlans.filter((p) => p.status === "submitted").length;

  const doReset = async () => {
    setResetting(true);
    try {
      await resetDemo();
      setConfirmReset(false);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-navy px-3 py-5 md:flex">
        <Link href="/" className="mb-6 flex items-center gap-2 px-3 text-white">
          <Dna className="h-6 w-6 text-blue-300" />
          <div>
            <div className="font-semibold leading-tight">AI WorkDNA</div>
            <div className="text-[10px] text-slate-400">Understand the Work. Discover the Potential.</div>
          </div>
        </Link>
        <nav className="flex-1 space-y-5 overflow-y-auto">
          {isManager && (
            <div>
              <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">ทีมของฉัน</div>
              <NavLinks items={MANAGER} pathname={pathname} badge={{ "/approvals": pendingCount }} />
            </div>
          )}
          <div>
            <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {isManager ? `รายบุคคล: ${subject?.nickname ?? "-"}` : "WorkDNA ของฉัน"}
            </div>
            <NavLinks items={PERSONAL} pathname={pathname} />
          </div>
          <div>
            <div className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">ข้อมูลอ้างอิง</div>
            <NavLinks items={COMMON} pathname={pathname} />
          </div>
        </nav>
        <div className="mt-4 px-3 text-[10px] leading-relaxed text-slate-500">AI เป็นข้อมูลประกอบการตัดสินใจ ไม่ใช่คำตัดสินสุดท้าย</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {user?.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={user.photoURL} alt="" className="h-9 w-9 rounded-full" referrerPolicy="no-referrer" />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-royal text-sm font-semibold text-white">{me?.nickname.slice(0, 1)}</div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-medium text-navy">
                <span className="truncate">{me?.name ?? account?.displayName}</span>
                <Badge tone={isManager ? "navy" : "blue"}>{isManager ? "หัวหน้างาน" : "บุคลากร"}</Badge>
              </div>
              <div className="truncate text-xs text-slate-500">
                {pos?.title} · {me?.department} · {account?.email}
              </div>
            </div>
          </div>

          <div className="ml-auto flex flex-wrap items-center gap-2">
            {isManager && (
              <label className="flex items-center gap-2 text-xs text-slate-500">
                ดูข้อมูลของ
                <select className="input w-auto py-1.5" value={subject?.id ?? ""} onChange={(e) => setSubjectId(e.target.value)}>
                  {team.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nickname} ({ds.positions.find((p) => p.id === m.positionId)?.title})
                    </option>
                  ))}
                </select>
              </label>
            )}
            {account?.linkedBy === "demo-persona" && (
              <label className="flex items-center gap-2 text-xs text-slate-500" title="โหมด Demo: บัญชีนี้ยังไม่ผูกกับข้อมูลบุคลากร">
                <Badge tone="amber">โหมด Demo</Badge>
                <select
                  className="input w-auto py-1.5"
                  value={account.employeeId}
                  onChange={async (e) => {
                    const id = e.target.value;
                    await choosePersona(id);
                    router.push(id === "E002" ? "/team" : "/dashboard");
                  }}
                >
                  <option value="E001">บุคลากร: ณัฐธิดา (Business Analyst)</option>
                  <option value="E002">หัวหน้างาน: ธนากร (IT Manager)</option>
                </select>
              </label>
            )}
            <button className="btn-outline py-1.5 text-xs" onClick={() => setConfirmReset(true)}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset Demo
            </button>
            <button className="btn-ghost py-1.5 text-xs" onClick={signOut}>
              <LogOut className="h-3.5 w-3.5" /> ออกจากระบบ
            </button>
          </div>

          {/* mobile nav */}
          <nav className="flex w-full gap-1 overflow-x-auto md:hidden">
            {[...(isManager ? MANAGER : []), ...PERSONAL, ...COMMON].map((n) => (
              <Link key={n.href} href={n.href} className={cn("whitespace-nowrap rounded-md px-2 py-1 text-xs", pathname === n.href ? "bg-navy text-white" : "bg-slate-100 text-slate-600")}>
                {n.label}
              </Link>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
          <AiStatusBar />
          {children}
        </main>
      </div>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="คืนค่าข้อมูล Demo">
        <p className="text-sm text-slate-600">
          ระบบจะคืนค่าข้อมูลงาน Evidence ผลวิเคราะห์ AI คำแนะนำ และแผนพัฒนากลับเป็นข้อมูลตั้งต้นของ Demo
          งานและ Evidence ที่เพิ่มระหว่างทดลองจะถูกลบ ส่วน Audit Log จะถูกเก็บไว้ตามเดิม
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button className="btn-ghost" onClick={() => setConfirmReset(false)}>ยกเลิก</button>
          <button className="btn-primary" disabled={resetting} onClick={doReset}>
            <RotateCcw className="h-4 w-4" /> {resetting ? "กำลังคืนค่า..." : "ยืนยัน Reset Demo"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
