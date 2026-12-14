"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useData } from "@/context/DataContext";
import { AppShell } from "@/components/AppShell";
import { Loading } from "@/components/ui";

export default function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const { loading, error, subject } = useData();
  const router = useRouter();

  useEffect(() => {
    if (status === "signed-out" || status === "needs-persona" || status === "error") router.replace("/login");
  }, [status, router]);

  if (status !== "ready") return <Loading text="กำลังตรวจสอบการเข้าสู่ระบบ..." />;

  return (
    <AppShell>
      {error ? (
        <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <AlertTriangle className="mt-0.5 h-4 w-4" /> {error}
        </div>
      ) : loading || !subject ? (
        <Loading />
      ) : (
        children
      )}
    </AppShell>
  );
}
