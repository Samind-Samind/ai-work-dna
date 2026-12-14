"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Loading } from "@/components/ui";

export default function Home() {
  const { status, account } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (status === "ready" && account) router.replace(account.role === "manager" ? "/team" : "/dashboard");
    else if (status !== "loading" && status !== "preparing") router.replace("/login");
  }, [status, account, router]);
  return <Loading text="กำลังเตรียมระบบ..." />;
}
