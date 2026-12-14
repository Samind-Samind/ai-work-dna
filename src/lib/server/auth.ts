// ตรวจ Firebase ID token ฝั่ง server ผ่าน Identity Toolkit REST (ไม่ต้องใช้ firebase-admin)
// ป้องกันไม่ให้ผู้ที่ไม่ได้เข้าสู่ระบบเรียกใช้ Gemini ผ่าน API ของเรา
import "server-only";

export async function verifyIdToken(req: Request): Promise<{ uid: string; email: string } | null> {
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!token || !apiKey) return null;
  try {
    const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    const j = await res.json();
    const u = j?.users?.[0];
    return u?.localId ? { uid: u.localId, email: u.email ?? "" } : null;
  } catch {
    return null;
  }
}
