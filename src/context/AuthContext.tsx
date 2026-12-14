"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { onAuthStateChanged, signInWithPopup, signOut as fbSignOut, type User } from "firebase/auth";
import { collection, doc, getDoc, getDocs, query, setDoc, where } from "firebase/firestore";
import { firebaseAuth, firebaseConfigured, firestore, googleProvider } from "@/lib/firebase";
import { COL, isSeeded, newId, writeSeed } from "@/lib/db";
import type { AuditLog, Employee, UserAccount } from "@/types";

export type AuthStatus = "loading" | "signed-out" | "preparing" | "needs-persona" | "ready" | "error";

interface AuthValue {
  status: AuthStatus;
  user: User | null;
  account: UserAccount | null;
  error: string | null;
  configured: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  choosePersona: (employeeId: string) => Promise<void>;
}

const AuthCtx = createContext<AuthValue | null>(null);

function thaiAuthError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? "";
  if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "ยกเลิกการเข้าสู่ระบบ";
  if (code === "auth/popup-blocked") return "เบราว์เซอร์บล็อกหน้าต่าง Popup กรุณาอนุญาต Popup แล้วลองอีกครั้ง";
  if (code === "auth/unauthorized-domain") return "โดเมนนี้ยังไม่ได้รับอนุญาตใน Firebase Authentication (Authorized domains)";
  if (code === "auth/operation-not-allowed") return "ยังไม่ได้เปิดใช้ Google Sign-In ใน Firebase Console";
  if (code === "permission-denied" || code === "firestore/permission-denied") return "Firestore ปฏิเสธการเข้าถึง กรุณาตรวจสอบ Security Rules (ไฟล์ firestore.rules)";
  return (e as Error)?.message ?? "เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ";
}

async function writeLoginAudit(account: UserAccount, employee: Employee | null, kind: "login" | "switch" = "login") {
  const db = firestore();
  const id = newId("LOG");
  const log: AuditLog = {
    id,
    teamId: account.teamId,
    employeeId: account.employeeId,
    actorUid: account.uid,
    actorName: employee?.name ?? account.displayName,
    action: kind === "login" ? "เข้าสู่ระบบ" : "เปลี่ยนบทบาท (โหมด Demo)",
    target: account.email,
    detail: account.linkedBy === "email" ? "ผูกบัญชีจากอีเมลที่ตรงกับข้อมูลบุคลากร" : "โหมด Demo: เลือกบทบาทตัวอย่าง",
    modelVersion: null,
    result: "info",
    at: new Date().toISOString(),
  };
  await setDoc(doc(db, COL.auditLogs, id), log);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [account, setAccount] = useState<UserAccount | null>(null);
  const [error, setError] = useState<string | null>(null);
  // true ระหว่างที่ผู้ใช้กดเข้าสู่ระบบจริง — ใช้บันทึก Audit เฉพาะการเข้าสู่ระบบ ไม่ใช่การโหลดหน้าใหม่
  const signingIn = useRef(false);

  const resolveAccount = useCallback(async (u: User) => {
    setStatus("preparing");
    setError(null);
    try {
      const db = firestore();
      if (!(await isSeeded(db))) await writeSeed(db, { includeAudit: true });

      const email = (u.email ?? "").toLowerCase();
      const userRef = doc(db, COL.users, u.uid);
      const existing = await getDoc(userRef);

      // 1) อีเมลตรงกับข้อมูลบุคลากร → ผูกบัญชีจริงเสมอ
      const match = await getDocs(query(collection(db, COL.employees), where("email", "==", email)));
      let acc: UserAccount | null = null;
      let emp: Employee | null = null;
      if (!match.empty) {
        emp = match.docs[0].data() as Employee;
        acc = {
          uid: u.uid,
          email,
          displayName: u.displayName ?? emp.name,
          photoURL: u.photoURL,
          employeeId: emp.id,
          role: emp.role,
          teamId: emp.teamId,
          linkedBy: "email",
          lastLoginAt: new Date().toISOString(),
        };
      } else if (existing.exists() && existing.data().linkedBy === "demo-persona") {
        // 2) เคยเลือกบทบาทตัวอย่างไว้แล้ว
        acc = { ...(existing.data() as UserAccount), photoURL: u.photoURL, lastLoginAt: new Date().toISOString() };
        const e = await getDoc(doc(db, COL.employees, acc.employeeId));
        emp = e.exists() ? (e.data() as Employee) : null;
      }

      if (!acc) {
        setStatus("needs-persona");
        return;
      }
      await setDoc(userRef, acc);
      setAccount(acc);
      setStatus("ready");
      if (signingIn.current) {
        signingIn.current = false;
        writeLoginAudit(acc, emp).catch(() => undefined);
      }
    } catch (e) {
      setError(thaiAuthError(e));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) {
      setStatus("error");
      setError("ยังไม่ได้ตั้งค่า Firebase (ตรวจสอบไฟล์ .env.local)");
      return;
    }
    return onAuthStateChanged(firebaseAuth(), (u) => {
      setUser(u);
      setAccount(null);
      if (!u) {
        signingIn.current = false;
        setStatus("signed-out");
        return;
      }
      resolveAccount(u);
    });
  }, [resolveAccount]);

  const signInWithGoogle = useCallback(async () => {
    setError(null);
    try {
      signingIn.current = true;
      await signInWithPopup(firebaseAuth(), googleProvider());
    } catch (e) {
      signingIn.current = false;
      setError(thaiAuthError(e));
    }
  }, []);

  const signOut = useCallback(async () => {
    await fbSignOut(firebaseAuth());
  }, []);

  const choosePersona = useCallback(
    async (employeeId: string) => {
      if (!user) return;
      const db = firestore();
      const e = await getDoc(doc(db, COL.employees, employeeId));
      if (!e.exists()) return;
      const emp = e.data() as Employee;
      const acc: UserAccount = {
        uid: user.uid,
        email: (user.email ?? "").toLowerCase(),
        displayName: user.displayName ?? emp.name,
        photoURL: user.photoURL,
        employeeId: emp.id,
        role: emp.role,
        teamId: emp.teamId,
        linkedBy: "demo-persona",
        lastLoginAt: new Date().toISOString(),
      };
      await setDoc(doc(db, COL.users, user.uid), acc);
      setAccount(acc);
      setStatus("ready");
      writeLoginAudit(acc, emp, signingIn.current ? "login" : "switch").catch(() => undefined);
      signingIn.current = false;
    },
    [user],
  );

  return (
    <AuthCtx.Provider
      value={{ status, user, account, error, configured: firebaseConfigured, signInWithGoogle, signOut, choosePersona }}
    >
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth() {
  const v = useContext(AuthCtx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
