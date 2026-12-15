# AI WorkDNA — MVP Demo

> Understand the Work. Discover the Potential.

ระบบวิเคราะห์ "งานที่ทำจริง" เทียบกับ Job Description เพื่อค้นพบงานนอก JD, ศักยภาพที่ซ่อนอยู่, Capability Gap และงานที่ช่วยพัฒนา
อ้างอิงความต้องการจาก [docs/AI_WorkDNA_Requirement_Reference_TH.md](docs/AI_WorkDNA_Requirement_Reference_TH.md)

## เทคโนโลยี
Next.js 14 (App Router) · TypeScript · Tailwind CSS · Lucide · Recharts · Firebase Authentication (Google) · Cloud Firestore

## ตั้งค่าครั้งแรก

1. คัดลอก `.env.example` เป็น `.env.local` แล้วใส่ค่า Firebase
2. ใน Firebase Console
   - **Authentication → Sign-in method** เปิดใช้ **Google**
   - **Authentication → Settings → Authorized domains** ต้องมี `localhost` และโดเมนที่ใช้ Demo
   - **Firestore Database** สร้างฐานข้อมูล แล้วไปที่แท็บ **Rules** วางเนื้อหาไฟล์ [`firestore.rules`](firestore.rules) และกด **Publish**
3. ติดตั้งและรัน
   ```bash
   npm install
   npm run dev
   ```
4. เปิด http://localhost:3000 แล้วเข้าสู่ระบบด้วย Google — ระบบจะ Seed ข้อมูล Demo ลง Firestore ให้อัตโนมัติในการเข้าสู่ระบบครั้งแรก

## การผูกบัญชี Google กับบุคลากร
- ระบบค้นหาบุคลากรจากอีเมล (`employees.email`) ถ้าตรงกันจะได้บทบาทตามข้อมูลบุคลากร
- ถ้าไม่ตรง (โหมด Demo) ผู้ใช้เลือกบทบาทตัวอย่างได้: **ณัฐธิดา (Business Analyst)** หรือ **ธนากร (IT Manager)** และสลับบทบาทได้จากแถบด้านบน
- หากต้องการให้ Gmail จริงผูกกับตัวละคร ให้แก้ `email` ใน `src/data/seedData.ts` แล้วกด **Reset Demo**

## ผล AI ในรอบนี้
- ใช้ **Google Gemini** จริง (ค่าเริ่มต้น `gemini-2.5-flash`, เปลี่ยนได้ด้วย `GEMINI_MODEL`) ผ่าน API route ฝั่ง server: `/api/ai/analyze-work`, `/api/ai/recommend`, `/api/ai/status`
- ตั้งค่า `GEMINI_API_KEY` ได้ 2 แบบ: key ของ Google AI Studio (ขึ้นต้น `AIza` หรือรูปแบบใหม่ `AQ.`) หรือ key ของ OpenRouter (ขึ้นต้น `sk-or-`) ซึ่งจะเรียกโมเดล `google/<GEMINI_MODEL>` ผ่าน OpenRouter — ใน `.env.local` แล้ว **เริ่ม dev server ใหม่** — ห้ามใช้ prefix `NEXT_PUBLIC_`
- เมื่อเข้าสู่ระบบ ระบบจะส่งงานที่ยังไม่มีผลวิเคราะห์ให้ Gemini อัตโนมัติ (ครั้งละ 6 งาน) และขอคำแนะนำงานพัฒนาเมื่อเปิดหน้า แผนพัฒนา
- ผล AI เก็บใน Firestore (`aiAnalyses`, `recommendations`) พร้อมชื่อโมเดล — **Reset** จะคืนสถานะการตรวจสอบผลวิเคราะห์งานเป็น "รอตรวจ" โดยไม่เรียก AI ซ้ำ และคืนสถานะคำแนะนำงานพัฒนาเป็น "แนะนำ" — Demo จึงได้ผลเดิมทุกครั้ง (ถ้าต้องการคำแนะนำใหม่ให้กด "ให้ AI แนะนำงานเพิ่ม") ถ้าต้องการผลใหม่ให้กด "วิเคราะห์ใหม่ด้วย AI" ในหน้า จับคู่งานกับ JD
- ถ้ายังไม่ได้ตั้งค่าหรือเรียก Gemini ไม่ได้ ระบบใช้ตัววิเคราะห์สำรองแบบกฎ (`rule-fallback`) และแสดงแถบแจ้งเตือน — เมื่อเชื่อม Gemini ได้แล้ว ผลสำรองที่ยังไม่มีคนตรวจจะถูกวิเคราะห์ใหม่ด้วย Gemini อัตโนมัติ
- ผลวิเคราะห์ที่เตรียมไว้ใน `src/data/seedData.ts` (`expectedAnalyses`) ใช้เป็นผลที่คาดหวังสำหรับประเมินความแม่นยำของ AI เท่านั้น — ดูผลได้ที่เมนู **ความแม่นยำของ AI** (หัวหน้างาน) ซึ่งคำนวณใน `src/lib/evaluation.ts` จากผลเดิมของ AI ก่อนคนแก้ไข ตัวเลขใน Demo จึงอาจต่างจากเดิมเล็กน้อยตามผลของ Gemini
- ตัวเลขสรุป (% งานนอก JD, Career Readiness, Gap) คำนวณจากข้อมูลจริงใน `src/lib/analysis.ts` เช่น หัวหน้ารับรอง Evidence Dashboard แล้ว Readiness สู่ Senior BA เปลี่ยนจาก 81% เป็น 85%

## ลำดับ Demo แนะนำ (ตาม Scenario ข้อ 17 — ตัวเลขจากผลของ Gemini)
ก่อนเริ่ม: กด **Reset** แล้วเลือกบทบาท ณัฐธิดา (Business Analyst)
1. Login → บุคลากร ณัฐธิดา → **ภาพรวมของฉัน** (ความพร้อม Senior BA 81%, งานนอก JD 31%)
2. **JD และสมรรถนะ** และ **งานและโครงการ** → **จับคู่งานกับ JD** (เปิดการ์ด “วางแผนและนำ UAT ข้าม 4 ฝ่าย” · ยอมรับ / แก้ไข / ปฏิเสธผล AI)
3. **งานนอก JD** — 31% (5 จาก 16 งาน) และ ศักยภาพที่ซ่อนอยู่: Senior BA, Project Manager, UX/UI, QA
4. **ความสามารถและหลักฐาน** — Wireframe, Figma, UAT, Project Plan
5. **เส้นทางอาชีพ** — Senior BA 81%, Gap: Leadership, Project Management, Data Analysis
6. **แผนพัฒนา** — ยอมรับงานวางแผน/บริหารความเสี่ยง e-Document, สอนงาน BA (IT Helpdesk), Dashboard e-Document แล้วส่งให้หัวหน้า
7. สลับเป็นหัวหน้า ธนากร → **ภาพรวมทีม** (งานนอก JD ทีม 38%, ความสามารถที่ทีมยังขาด: PM, Design System) → **รายการรอรับรอง** รับรอง Dashboard และแผนพัฒนา → ความพร้อม เพิ่มเป็น 85%
