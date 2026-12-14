"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Briefcase, Dna, LogOut, Search, Sparkles, TrendingUp, UserRound, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { employees, positions } from "@/data/seedData";

const PERSONAS = [
  { id: "E001", icon: UserRound, role: "บุคลากร", desc: "ดูงานของตนเอง งานนอก JD, Capability, เส้นทางอาชีพ และแผนพัฒนา" },
  { id: "E002", icon: Users, role: "หัวหน้างาน", desc: "ดูภาพรวมทีม Hidden Talent, Capability Gap และรับรอง Evidence / แผนพัฒนา" },
];

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

export default function LoginPage() {
  const { status, account, user, error, signInWithGoogle, signOut, choosePersona } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (status === "ready" && account) router.replace(account.role === "manager" ? "/team" : "/dashboard");
  }, [status, account, router]);

  const pick = async (id: string) => {
    setBusy(true);
    try {
      await choosePersona(id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy p-12 text-white lg:flex">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-royal/30 blur-3xl" />
        <div className="relative flex items-center gap-2 text-lg font-semibold">
          <Dna className="h-7 w-7 text-blue-300" /> AI WorkDNA
        </div>
        <div className="relative">
          <h1 className="text-4xl font-semibold leading-tight">
            Understand the Work.
            <br />
            <span className="text-blue-300">Discover the Potential.</span>
          </h1>
          <p className="mt-4 max-w-md text-slate-300">เข้าใจงานที่ทำจริง เพื่อค้นพบศักยภาพและแนวทางการเติบโต</p>
          <div className="mt-10 grid max-w-md gap-4 text-sm">
            {[
              { icon: Briefcase, t: "งานที่ทำจริง", d: "เริ่มจากงานและหลักฐานผลงาน ไม่ใช่ Skill ที่กรอกเอง" },
              { icon: Search, t: "ค้นพบงานนอก JD", d: "เห็นความรับผิดชอบใหม่และศักยภาพที่ซ่อนอยู่" },
              { icon: TrendingUp, t: "เติบโตด้วยงานจริง", d: "AI แนะนำงานที่ช่วยปิด Capability Gap" },
            ].map(({ icon: I, t, d }) => (
              <div key={t} className="flex gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <I className="h-4 w-4 text-blue-200" />
                </div>
                <div>
                  <div className="font-medium">{t}</div>
                  <div className="text-slate-400">{d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative text-xs text-slate-500">AI Innovation Challenge 2026 · From Work Evidence to Workforce Intelligence.</div>
      </div>

      {/* Sign-in panel */}
      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2 text-lg font-semibold text-navy lg:hidden">
            <Dna className="h-6 w-6 text-royal" /> AI WorkDNA
          </div>

          {status === "needs-persona" ? (
            <div>
              <h2 className="text-2xl font-semibold text-navy">เลือกบทบาทเพื่อทดลองใช้งาน</h2>
              <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                ยังไม่พบข้อมูลบุคลากรที่ผูกกับอีเมล <b>{user?.email}</b> — ในโหมด Demo คุณสามารถเลือกบทบาทตัวอย่างด้านล่างเพื่อทดลองใช้งานได้
              </div>
              <div className="mt-5 space-y-3">
                {PERSONAS.map((p) => {
                  const emp = employees.find((e) => e.id === p.id)!;
                  const pos = positions.find((x) => x.id === emp.positionId)!;
                  return (
                    <button key={p.id} disabled={busy} onClick={() => pick(p.id)} className="card flex w-full items-start gap-3 p-4 text-left transition hover:border-royal hover:shadow-md disabled:opacity-60">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-50 text-royal">
                        <p.icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="font-medium text-navy">
                          {p.role}: {emp.nickname} ({pos.title})
                        </div>
                        <div className="mt-0.5 text-sm text-slate-500">{p.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <button className="btn-ghost mt-4 text-sm" onClick={signOut}>
                <LogOut className="h-4 w-4" /> ใช้บัญชีอื่น
              </button>
            </div>
          ) : (
            <div>
              <h2 className="text-2xl font-semibold text-navy">เข้าสู่ระบบ</h2>
              <p className="mt-1 text-sm text-slate-500">ใช้บัญชี Google (Gmail) ขององค์กรเพื่อระบุตัวตน ตำแหน่ง และบทบาทของคุณ</p>
              <button
                className="btn mt-8 w-full border border-slate-300 bg-white py-3 text-base text-slate-700 shadow-sm hover:bg-slate-50"
                onClick={signInWithGoogle}
                disabled={status === "loading" || status === "preparing"}
              >
                {status === "preparing" ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-royal border-t-transparent" /> กำลังระบุตัวตนและเตรียมข้อมูล...
                  </>
                ) : (
                  <>
                    <GoogleIcon /> เข้าสู่ระบบด้วย Google
                  </>
                )}
              </button>
              <div className="mt-6 flex items-start gap-2 rounded-lg bg-slate-100 p-3 text-xs text-slate-600">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-royal" />
                ระบบใช้อีเมลเพื่อค้นหาข้อมูลบุคลากรและกำหนดสิทธิ์การเข้าถึง บุคลากรเห็นเฉพาะข้อมูลของตนเอง หัวหน้างานเห็นข้อมูลของทีม
              </div>
            </div>
          )}

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
