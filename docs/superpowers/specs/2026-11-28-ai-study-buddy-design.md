# AI Study & Quiz Buddy (10-Question Pilot) — Approved Short Design

**Date:** 2026-11-28  
**Status:** Approved

## Intent & Goal
Build a Vercel-ready, full-stack **AI Study & Quiz Buddy** web application (10-question pilot) where students sign up, paste study notes or upload `.txt`/`.pdf` files, generate exactly 10 multiple-choice questions on the server via AI, and take the quiz one question at a time while tracking frustration (`0–100`), updating a corner mascot's mood state, and speaking AI-generated friend frustration lines aloud.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Single Next.js App Router (TypeScript + Tailwind CSS) repository ready for one-click Vercel deployment.
  - PostgreSQL schema via Prisma ORM (`User`, `StudyDeck`, `Question`, `QuizSession`, `QuestionAttempt`), verified locally with `prisma validate` and `prisma generate`.
  - Custom HTTP-only JWT cookie authentication (`bcryptjs` + `jose`) with Next.js route protection (`middleware.ts`).
  - Server-side AI generation and mood-aware frustration dialogue (`GEMINI_API_KEY` primary, `GROQ_API_KEY` fallback), never exposed to the client.
  - Voice engine (`useBuddyVoice`) using Web Speech API (`window.speechSynthesis`) with dynamic pitch/rate tied to frustration, plus optional `/api/voice` route (`ELEVENLABS_API_KEY`) with automatic fallback to `speechSynthesis`.
  - Clean, easily replaceable `CornerBuddy.tsx` placeholder SVG mascot supporting all 6 mood states (`chill`, `annoyed`, `stressed`, `frustrated`, `meltdown`, `happy`) and `isSpeaking` animation (user will customize the mascot artwork later).
  - All 6 pages: `/`, `/auth`, `/dashboard`, `/create`, `/quiz/[sessionId]`, `/results/[sessionId]`.
  - Strict TDD with Vitest for business logic and API route handlers, plus clean `npm run build`.
- **Non-Goals:**
  - No payment gateways (GCash, Stripe) or SMS verification.
  - No OAuth/third-party auth providers.
  - No local filesystem writes for uploads or audio (all note/PDF parsing in memory; serverless read-only safe).
  - No live PostgreSQL `db push` during local build (user will supply Neon/Supabase `DATABASE_URL` per README).
- **Anti-Goals:**
  - Leaking correct answers in `GET /api/quiz/[sessionId]` before answering.
  - Exposing AI or voice API keys to the client bundle (`NEXT_PUBLIC_*`).
  - Generating more or fewer than 10 questions per deck.

## Constraints
- Quiz decks strictly capped at **10 questions** (`0` to `9` index).
- Frustration score starts at `0`, increments `+20` on wrong answer, decrements `-10` on correct answer, clamped `[0, 100]`.
- Mood states mapped from frustration score:
  - `0–19`: `chill`
  - `20–39`: `annoyed`
  - `40–59`: `stressed`
  - `60–79`: `frustrated`
  - `80–100`: `meltdown`
  - Plus transient/results `happy` state on correct answers or low-frustration completion.
- `package.json` includes `"postinstall": "prisma generate"` and `"build": "prisma generate && next build"`.
- `.env.example` documents `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `GROQ_API_KEY` (optional fallback), and `ELEVENLABS_API_KEY` (optional voice).

## Approaches Considered
1. **Single Next.js App Router Full-Stack Monolith (Picked):** Frontend pages + Route Handlers + Prisma ORM in one Vercel project. Zero CORS complexity, one-click deploy, strict server-side secret isolation.
2. **Separate Frontend + Express/FastAPI Backend (Rejected):** Breaks one-click Vercel deployment and doubles auth/cookie/CORS wiring with no benefit for a 10-question pilot.
3. **Managed Auth Provider like Clerk/Auth0 (Rejected):** Contradicts explicit custom `bcryptjs` + `jose` HTTP-only cookie auth requirement.

## Decisions Made
- **Database verification:** Validate and generate Prisma client locally; unit/API tests run against an isolated repository/Prisma mock harness; `README.md` documents Neon/Supabase setup + `npx prisma db push`.
- **Mascot:** Minimal, cleanly structured SVG `CornerBuddy.tsx` component with a single props contract (`mood`, `isSpeaking`, `dialogue`, `frustrationScore`) so the user can swap the SVG artwork later without touching quiz or voice logic.
- **File uploads:** In-memory `.txt` (UTF-8 decode) and `.pdf` (using `unpdf`) extraction inside `POST /api/quiz/generate` supporting both JSON and `multipart/form-data`.
