import { NextResponse } from "next/server";
import { GEMINI_MODEL, geminiConfigured, geminiProvider } from "@/lib/server/gemini";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** บอก UI ว่าเชื่อม Gemini ได้หรือไม่ (ไม่เปิดเผย key) */
export async function GET() {
  return NextResponse.json({ configured: geminiConfigured(), model: GEMINI_MODEL, provider: geminiProvider() });
}
