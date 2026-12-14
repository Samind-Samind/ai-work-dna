// =====================================================================
// Gemini client (server-only) — เรียกผ่าน REST เพื่อไม่ต้องเพิ่ม dependency
// รองรับ 2 ช่องทาง เลือกจากรูปแบบของ GEMINI_API_KEY:
//   - Google AI Studio  (key ขึ้นต้น "AIza")   → generativelanguage.googleapis.com
//   - OpenRouter        (key ขึ้นต้น "sk-or-") → openrouter.ai (โมเดล google/gemini-*)
// API key อ่านจาก GEMINI_API_KEY ฝั่ง server เท่านั้น ห้ามส่งไป browser
// =====================================================================
import "server-only";

type Provider = "google" | "openrouter";

const apiKey = () => (process.env.GEMINI_API_KEY ?? "").trim();

function provider(): Provider | null {
  const k = apiKey();
  if (/^AIza[0-9A-Za-z_-]{20,}$/.test(k)) return "google";
  if (/^sk-or-[0-9A-Za-z_-]{20,}$/.test(k)) return "openrouter";
  return null; // ยังเป็นข้อความตัวอย่าง หรือรูปแบบไม่ถูกต้อง
}

/** ชื่อรุ่นแบบไม่มี prefix ผู้ให้บริการ เช่น "gemini-2.5-flash" (ใช้เป็น modelVersion) */
export const GEMINI_MODEL = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim().replace(/^google\//, "");

export function geminiConfigured(): boolean {
  return provider() !== null;
}

export function geminiProvider(): string {
  const p = provider();
  return p === "openrouter" ? "OpenRouter" : p === "google" ? "Google AI Studio" : "-";
}

export class GeminiError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

/** แปลง schema รูปแบบ Gemini (OBJECT, nullable) เป็น JSON Schema มาตรฐานสำหรับ OpenRouter */
function toJsonSchema(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(toJsonSchema);
  if (!node || typeof node !== "object") return node;
  const src = node as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(src)) {
    if (k === "nullable") continue;
    if (k === "type" && typeof v === "string") out.type = src.nullable ? [v.toLowerCase(), "null"] : v.toLowerCase();
    else if (k === "properties") out.properties = Object.fromEntries(Object.entries(v as object).map(([pk, pv]) => [pk, toJsonSchema(pv)]));
    else out[k] = toJsonSchema(v);
  }
  if (out.type === "object") out.additionalProperties = false;
  return out;
}

/** ลองใหม่เมื่อติด rate limit (429) หรือ server ไม่พร้อม (5xx) สูงสุด 3 ครั้ง */
async function postWithRetry(url: string, headers: Record<string, string>, body: string): Promise<Response> {
  let res: Response | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body, signal: AbortSignal.timeout(55_000) });
    if (res.status !== 429 && res.status < 500) break;
    if (attempt < 3) await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
  }
  return res!;
}

function parseJson<T>(text: string | undefined, why: string): T {
  if (!text) throw new GeminiError(`Gemini ไม่ส่งผลลัพธ์ (${why})`);
  try {
    return JSON.parse(text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "")) as T;
  } catch {
    throw new GeminiError("Gemini ตอบกลับในรูปแบบที่อ่านไม่ได้");
  }
}

/** เรียก Gemini ให้ตอบเป็น JSON ตาม responseSchema */
export async function generateJson<T>(opts: {
  system: string;
  prompt: string;
  schema: object;
  temperature?: number;
}): Promise<T> {
  const p = provider();
  if (!p) throw new GeminiError("ยังไม่ได้ตั้งค่า GEMINI_API_KEY", 503);
  const thinking = GEMINI_MODEL.includes("2.5") && !GEMINI_MODEL.includes("lite");

  if (p === "openrouter") {
    const res = await postWithRetry(
      "https://openrouter.ai/api/v1/chat/completions",
      { Authorization: `Bearer ${apiKey()}`, "X-Title": "AI WorkDNA" },
      JSON.stringify({
        model: `google/${GEMINI_MODEL}`,
        temperature: opts.temperature ?? 0.2,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.prompt },
        ],
        response_format: { type: "json_schema", json_schema: { name: "result", strict: false, schema: toJsonSchema(opts.schema) } },
        // จำกัดการ "คิด" ให้ตอบเร็วพอสำหรับ Demo
        ...(thinking ? { reasoning: { max_tokens: 1024 } } : {}),
      }),
    );
    const body = await res.json().catch(() => ({}));
    if (!res.ok || body?.error) {
      const msg = body?.error?.message ?? `HTTP ${res.status}`;
      throw new GeminiError(`Gemini (OpenRouter) ตอบกลับผิดพลาด: ${msg}`, res.status === 429 ? 429 : 502);
    }
    return parseJson<T>(body?.choices?.[0]?.message?.content, body?.choices?.[0]?.finish_reason ?? "unknown");
  }

  const res = await postWithRetry(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    { "x-goog-api-key": apiKey() },
    JSON.stringify({
      systemInstruction: { parts: [{ text: opts.system }] },
      contents: [{ role: "user", parts: [{ text: opts.prompt }] }],
      generationConfig: {
        temperature: opts.temperature ?? 0.2,
        responseMimeType: "application/json",
        responseSchema: opts.schema,
        ...(thinking ? { thinkingConfig: { thinkingBudget: 1024 } } : {}),
      },
    }),
  );
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = body?.error?.message ?? `HTTP ${res.status}`;
    throw new GeminiError(`Gemini ตอบกลับผิดพลาด: ${msg}`, res.status === 429 ? 429 : 502);
  }
  const text: string | undefined = body?.candidates?.[0]?.content?.parts?.map((x: { text?: string }) => x.text ?? "").join("");
  return parseJson<T>(text, body?.candidates?.[0]?.finishReason ?? body?.promptFeedback?.blockReason ?? "unknown");
}

/**
 * แทนรหัสภายใน (เช่น C-REQ, PRJ-03, P-SBA) ด้วยชื่อที่อ่านเข้าใจ ในข้อความที่ผู้ใช้อ่าน
 * รหัสหน้าที่ใน JD (เช่น BA-R5) ไม่อยู่ใน dict จึงคงไว้ตามเดิม
 */
export function humanize(text: string, dict: Record<string, string>): string {
  let out = text;
  for (const [code, name] of Object.entries(dict).sort((a, b) => b[0].length - a[0].length)) {
    if (!/^[A-Za-z0-9-]+$/.test(code)) continue;
    const c = code.replace(/-/g, "\\-"); // รหัสมีแต่ตัวอักษร ตัวเลข และ "-" จึงใช้ใน RegExp ได้ปลอดภัย
    out = out
      .split(`${code} ${name}`).join(name) // "C-REQ Requirement Analysis"
      .split(`${code}: ${name}`).join(name)
      .replace(new RegExp(`\\s*\\(\\s*${c}\\s*\\)`, "g"), "") // "โครงการ e-Document (PRJ-03)" — ข้อความหน้าวงเล็บระบุชื่ออยู่แล้ว
      .replace(new RegExp(`(?<![A-Za-z0-9-])${c}(?![A-Za-z0-9-])`, "g"), name);
  }
  return out.replace(/\bJD\s+JD\s+/g, "JD ");
}

/** ข้อความที่ AI ห้ามพูด (CLAUDE.md rule 2, เอกสารข้อ 16) — ใช้ตรวจผลลัพธ์ซ้ำฝั่ง server */
const FORBIDDEN = [/ควร(ได้รับการ)?เลื่อน(ตำแหน่ง|ขั้น)/, /แนะนำให้เลื่อน/, /สมควรเลื่อน/, /ให้คะแนนผลงาน/, /ผลการประเมิน(ผลงาน)?คือ/];

export function violatesPolicy(text: string): boolean {
  return FORBIDDEN.some((r) => r.test(text));
}

export const SYSTEM_GUARDRAILS = `คุณคือ AI WorkDNA ผู้ช่วยวิเคราะห์ "งานที่ทำจริง" เพื่อสนับสนุนการพัฒนาบุคลากร
กฎที่ต้องปฏิบัติเสมอ:
1. ตอบเป็นภาษาไทยที่เป็นทางการ สุภาพ กระชับ
2. คุณเป็นเพียงข้อมูลประกอบการตัดสินใจ ห้ามแนะนำหรือสรุปว่าบุคลากรควรเลื่อนตำแหน่ง ห้ามให้คะแนนหรือประเมินผลงาน
   ให้ใช้รูปแบบเช่น "จากหลักฐานที่พบ งานนี้สอดคล้องกับ ..." แทน
3. อ้างอิงได้เฉพาะรหัส JD, หน้าที่ (responsibility id), Competency id และ Position id ที่ให้มาเท่านั้น ห้ามสร้างรหัสใหม่
4. ห้ามสรุปเกินข้อมูล หากรายละเอียดงานไม่พอให้ตั้ง insufficientData เป็น true และอธิบายว่าขาดข้อมูลอะไร
5. "งานนอก JD" ไม่ได้แปลว่าเป็นงานที่ผิด แต่หมายถึงงานที่ไม่ได้ระบุไว้ชัดเจนใน JD ปัจจุบัน
6. วิเคราะห์จากความหมายของงาน ไม่ใช่การจับคำเหมือนกันเพียงอย่างเดียว
7. ไม่ใช้ข้อมูลส่วนบุคคลที่ไม่เกี่ยวกับงาน (เช่น เพศ อายุ สุขภาพ) ในการวิเคราะห์
8. ห้ามใช้สรรพนามที่ระบุเพศ (เช่น เขา เธอ) กับบุคลากร ให้เรียกด้วยชื่อหรือคำว่า "บุคลากร" แทน
9. ในข้อความที่ผู้ใช้อ่าน (found, reasoning, reason, description, expectedOutcome) ให้ใช้ชื่อ Competency / ชื่อ Project / ชื่อตำแหน่งเป็นภาษาที่อ่านเข้าใจ
   ไม่ใช้รหัสอย่าง C-REQ หรือ PRJ-03 เปล่า ๆ ยกเว้นรหัสหน้าที่ใน JD ให้ใส่ในวงเล็บต่อท้ายได้ เช่น "เขียน Test Case (BA-R5)"`;
