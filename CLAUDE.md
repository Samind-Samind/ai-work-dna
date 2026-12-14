# CLAUDE.md — AI WorkDNA Demo Project Rules

## Project Overview
Build an interactive MVP Demo for **AI WorkDNA** ("Understand the Work. Discover the Potential.") based on `docs/AI_WorkDNA_Requirement_Reference_TH.md`.
Target timeline: Rapid 1-2 day functional prototype for AI Innovation Challenge 2026.

## Tech Stack & Standards
- Next.js 14+ (App Router), TypeScript, Tailwind CSS, Lucide React, Recharts.
- Firebase: Authentication (Google Sign-In) + Cloud Firestore. Config comes from `NEXT_PUBLIC_FIREBASE_*` in `.env.local` (see `.env.example`). Never commit `.env.local`.
- All UI text, labels, seed data, and AI explanations MUST be in natural, professional Thai.
- Visual Style: Clean enterprise modern UI — Deep Navy (`#0F172A`), Royal Blue (`#1E40AF`), White cards with subtle borders, Emerald for strengths/approved, Amber for Out-of-JD/developing, Rose for capability gaps.

## Strict Domain & Business Rules (Must Enforce)
1. **Work-First Approach:** Capabilities are derived from actual completed/ongoing work items and verified evidence, never self-rating alone.
2. **Human-in-the-Loop & Non-Punitive AI:** NEVER display text saying AI recommends promoting or grading an employee. Always frame AI output as decision support (e.g., "จากหลักฐานที่พบ งาน X รายการสอดคล้องกับ Competency ของ Senior BA...").
3. **Explainability (AI-006):** Every AI mapping or recommendation MUST show: (a) What was found, (b) Reasoning, (c) Linked Work & Evidence, and (d) Confidence/Alignment %.
4. **Login with Google (FR-000):** A Login screen uses Firebase Authentication Google Sign-In. After sign-in, look up the employee by email to resolve who the user is, their position and role (`บุคลากร` / `หัวหน้างาน`), show it in the top bar, and route by role. All pages are protected. If the email is not linked to an employee, show a polite Thai notice and, in Demo mode only, let the user pick a demo persona (`ณัฐธิดา (Business Analyst)` or `ธนากร (IT Manager)`). Keep a `Reset Demo` action that re-seeds Firestore.
5. **AI Results from Seed Data (MVP Phase 1):** Do not call an LLM yet. AI analyses (work→JD/competency mapping, Out-of-JD, capability, readiness, gap, development recommendations) are precomputed records in `src/data/seedData.ts`, stored in the `aiAnalyses` collection with `modelVersion: "seed-v1"`. Derived numbers (Out-of-JD %, Career Readiness %, gap status) are computed by a deterministic analysis module from Firestore data, so approvals/new Evidence visibly change results. Keep AI access behind one service interface so a real provider (Gemini/Anthropic, server-side only) can be swapped in later.
6. **State Persistence:** All data lives in Cloud Firestore (one collection per entity in requirement §11, plus `users` mapping Auth UID → employee/role). Seed initial data from `src/data/seedData.ts`. Access control (BR-012) is enforced with Firestore Security Rules: employees read/write only their own data; managers read their team and approve Evidence/plans.