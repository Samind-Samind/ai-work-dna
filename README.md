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
- ผลวิเคราะห์งานเดิมเป็นข้อมูลที่เตรียมไว้ใน `src/data/seedData.ts` (`modelVersion: seed-v1`)
- งานที่เพิ่มใหม่ใช้ตัววิเคราะห์เบื้องต้น (`seed-v1-rule`) ใน `src/lib/aiService.ts` — จุดเดียวที่จะเปลี่ยนไปใช้ AI จริงในรอบถัดไป
- ตัวเลขสรุป (% งานนอก JD, Career Readiness, Gap) คำนวณจากข้อมูลจริงใน `src/lib/analysis.ts` เช่น หัวหน้ารับรอง Evidence Dashboard แล้ว Readiness สู่ Senior BA เปลี่ยนจาก 78% เป็น 81%

## ลำดับ Demo แนะนำ (ตาม Scenario ข้อ 17)
1. Login → บุคลากร ณัฐธิดา → **My WorkDNA** (Readiness 78%, งานนอก JD 31%)
2. **งานและโครงการ** → **AI Work Mapping** (ยอมรับ / แก้ไข / ปฏิเสธผล AI)
3. **งานนอก JD** — 31% และ Hidden Capability: Senior BA, UX/UI, Project Management
4. **Capability & Evidence** — Wireframe, Figma, UAT, Project Plan
5. **Career Navigator** — Senior BA 78%, Gap: Leadership, Project Management
6. **AI Development Plan** — ยอมรับงาน Project Planning / Weekly Coordination / Risk Tracking แล้วส่งให้หัวหน้า
7. สลับเป็นหัวหน้า ธนากร → **Team Workforce Intelligence** → **รายการรอรับรอง** รับรอง Dashboard → Readiness เพิ่มเป็น 81%
