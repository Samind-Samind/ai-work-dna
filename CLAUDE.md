# CLAUDE.md — AI WorkDNA Demo Project Rules

## Project Overview
Build an interactive MVP Demo for **AI WorkDNA** ("Understand the Work. Discover the Potential.") based on `docs/AI_WorkDNA_Requirement_Reference_TH.md`.
Target timeline: Rapid 1-2 day functional prototype for AI Innovation Challenge 2026.

## Tech Stack & Standards
- Next.js 14+ (App Router), TypeScript, Tailwind CSS, Lucide React, Recharts.
- All UI text, labels, seed data, and AI explanations MUST be in natural, professional Thai.
- Visual Style: Clean enterprise modern UI — Deep Navy (`#0F172A`), Royal Blue (`#1E40AF`), White cards with subtle borders, Emerald for strengths/approved, Amber for Out-of-JD/developing, Rose for capability gaps.

## Strict Domain & Business Rules (Must Enforce)
1. **Work-First Approach:** Capabilities are derived from actual completed/ongoing work items and verified evidence, never self-rating alone.
2. **Human-in-the-Loop & Non-Punitive AI:** NEVER display text saying AI recommends promoting or grading an employee. Always frame AI output as decision support (e.g., "จากหลักฐานที่พบ งาน X รายการสอดคล้องกับ Competency ของ Senior BA...").
3. **Explainability (AI-006):** Every AI mapping or recommendation MUST show: (a) What was found, (b) Reasoning, (c) Linked Work & Evidence, and (d) Confidence/Alignment %.
4. **No Auth Friction:** Use a top-bar **Role Switcher** (`บุคลากร: ณัฐธิดา (Business Analyst)` vs `หัวหน้างาน: ธนากร (IT Manager)`) plus a `Reset Demo` button.
5. **State Persistence:** Store working state in React Context backed by `localStorage`, initialized from `src/data/seedData.ts`.