# AI Study & Quiz Buddy (10-Question Pilot) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify a Vercel-ready, full-stack Next.js (App Router, TypeScript, Tailwind CSS) AI Study & Quiz Buddy (10-question pilot) with Prisma/PostgreSQL, custom JWT cookie auth, server-side AI quiz generation & frustration reactions, a voice hook, a customizable corner mascot, and all 6 frontend pages.

**Architecture:** Single Next.js 15 App Router monolith so frontend pages and backend API routes deploy together on Vercel with zero CORS friction and strict server-side secret isolation. Prisma ORM (`prisma@^6`) defines `User`, `StudyDeck`, `Question`, `QuizSession`, and `QuestionAttempt` for PostgreSQL (Neon/Supabase). Domain logic (`frustration.ts`, `auth.ts`, `note-parser.ts`, `ai.ts`) is isolated in `src/lib/` for clean unit testing with Vitest, and API route handlers consume Prisma via `src/lib/prisma.ts` so every route is TDD-tested without requiring a live Postgres database during local build.

**Architecture Diagram:**

```mermaid
graph TD
    subgraph "Client (Next.js App Router + Tailwind)"
        P1["/ Landing"] --> P2["/auth Login & Signup"]
        P2 --> P3["/dashboard Stats & Decks"]
        P3 --> P4["/create Notes & .txt/.pdf"]
        P4 --> P5["/quiz/[sessionId]"]
        P5 --> P6["/results/[sessionId]"]
        P5 --> CB["CornerBuddy.tsx (Customizable SVG)"]
        P5 --> BV["useBuddyVoice (SpeechSynthesis + /api/voice)"]
    end

    subgraph "Middleware & API Route Handlers (Server-Only)"
        MW["middleware.ts (jose JWT check)"]
        A1["/api/auth/* (register, login, logout, me)"]
        A2["/api/dashboard"]
        A3["/api/quiz/generate"]
        A4["/api/quiz/[sessionId] & /answer & /results"]
        A5["/api/voice (optional ElevenLabs)"]
    end

    subgraph "Services & Data"
        LIB["src/lib/ (auth, frustration, note-parser, ai)"]
        AI["Gemini API (primary) / Groq API (fallback)"]
        DB["PostgreSQL via Prisma ORM"]
    end

    P2 --> A1
    P3 --> A2
    P4 --> A3
    P5 --> A4
    P6 --> A4
    BV -. optional .-> A5
    A1 --> LIB
    A2 --> DB
    A3 --> LIB
    A4 --> LIB
    LIB --> AI
    LIB --> DB
```

**Tech Stack:** Next.js 15 (App Router, TypeScript), React 19, Tailwind CSS v4, Prisma 6 (`@prisma/client`), PostgreSQL, `bcryptjs`, `jose`, `unpdf`, `zod`, `lucide-react`, Vitest, React Testing Library.

**Spec:** [2026-11-28-ai-study-buddy-design.md](file:///c:/AIStudyBuddy/docs/superpowers/specs/2026-11-28-ai-study-buddy-design.md)

## Global Constraints

- Quiz generation is strictly capped at **10 questions** per deck (`orderIndex` `0..9`).
- Frustration score starts at `0`, adds `+20` on wrong answer, subtracts `-10` on correct answer, clamped to `[0, 100]`.
- Mood states: `0–19` = `chill`, `20–39` = `annoyed`, `40–59` = `stressed`, `60–79` = `frustrated`, `80–100` = `meltdown` (plus `happy` visual state for correct answers / low-frustration completion).
- Track `peakFrustration` on `QuizSession` so dashboard ("peak frustration survived") and results ("peak frustration reached") stay accurate even after frustration drops on later right answers.
- Never expose `GEMINI_API_KEY`, `GROQ_API_KEY`, `ELEVENLABS_API_KEY`, or `JWT_SECRET` in client code or `NEXT_PUBLIC_*` env vars.
- No payment gateways, no SMS verification, no local filesystem writes for uploads or audio (all note/PDF parsing in memory).
- `CornerBuddy.tsx` is a clean, easily swappable placeholder SVG mascot supporting all 6 moods and `isSpeaking` (user will customize artwork later).
- Visual tokens (from `ui-ux-pro-max`): primary `#7C3AED`, secondary `#8B5CF6`, accent `#059669`, background `#FAF5FF`, foreground `#0F172A`, card `#FFFFFF`, muted `#F7F3FD`, muted-foreground `#475569`, border `#EFE7FC`, destructive `#DC2626`, fonts `Fredoka` (heading) + `Nunito` (body).
- `package.json` must include `"postinstall": "prisma generate"` and `"build": "prisma generate && next build"`.
- Strict TDD: write failing tests first, watch them fail, then implement minimal code to pass.

## Review Focus

1. **Duplicate / out-of-order answer submission** on `POST /api/quiz/[sessionId]/answer` (double-click or answering a completed session or wrong `questionId`) → return `409 Conflict` / `400 Bad Request` without mutating frustration or score. (Pinned in Task 5 tests.)
2. **Cross-user session access** on `GET /api/quiz/[sessionId]`, `POST /api/quiz/[sessionId]/answer`, and `GET /api/quiz/[sessionId]/results` → enforce `session.userId === authUser.userId` and return `404` when owned by another user. (Pinned in Task 5 tests.)
3. **Malformed or non-10 AI JSON output** (markdown fences, wrong count, missing options, out-of-range `correctIndex`) → strip fences, validate strictly with Zod, reject with `502` and write zero partial DB rows. (Pinned in Task 3 & Task 5 tests.)
4. **Empty, oversized (>5 MB), or unsupported `.txt`/`.pdf` uploads** on `POST /api/quiz/generate` → reject cleanly with `400` using pure in-memory parsing. (Pinned in Task 2 & Task 5 tests.)
5. **Tampered/expired JWT cookies & missing Web Speech API / ElevenLabs key** → reject invalid tokens with `401` (never accepting unsigned or wrong-secret JWTs), and degrade gracefully in `useBuddyVoice` when `ELEVENLABS_API_KEY` or `window.speechSynthesis` is absent. (Pinned in Task 2, Task 4 & Task 6 tests.)

---

### Task 1: Project Scaffold, Design Tokens & Prisma Schema

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `.env.example`, `.gitignore`
- Create: `prisma/schema.prisma`
- Create: `src/lib/prisma.ts`
- Create: `src/app/globals.css`, `src/app/layout.tsx`
- Test: `tests/smoke.test.ts`

**Interfaces:**
- Produces:
  - Prisma models: `User`, `StudyDeck`, `Question`, `QuizSession` (with `currentIndex`, `frustrationScore`, `peakFrustration`, `moodState`, `wrongCount`, `score`, `status`), `QuestionAttempt`
  - `prisma` singleton exported from `src/lib/prisma.ts`
  - Design tokens CSS variables in `src/app/globals.css` and `Fredoka` + `Nunito` Google Fonts in `src/app/layout.tsx`

- [ ] **Step 1: Initialize git repo and scaffold project files**
  Create `package.json` with dependencies (`next`, `react`, `react-dom`, `prisma@^6.6.0`, `@prisma/client@^6.6.0`, `bcryptjs`, `jose`, `unpdf`, `zod`, `lucide-react`) and devDependencies (`typescript`, `vitest`, `@vitejs/plugin-react`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `tailwindcss`, `@tailwindcss/postcss`, `@types/node`, `@types/react`, `@types/react-dom`, `@types/bcryptjs`). Include scripts: `"dev": "next dev"`, `"build": "prisma generate && next build"`, `"start": "next start"`, `"lint": "next lint"`, `"postinstall": "prisma generate"`, `"test": "vitest run"`.
  Create `tsconfig.json` (with `@/*` → `./src/*`), `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts` (alias `@` → `src`, environment `node` default with per-file `// @vitest-environment jsdom` for React tests), `.gitignore`, and `.env.example` documenting `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `ELEVENLABS_API_KEY`.

- [ ] **Step 2: Write `prisma/schema.prisma` and `src/lib/prisma.ts`**
  Define PostgreSQL datasource (`env("DATABASE_URL")`) and models:
  - `User`: `id` (cuid), `email` (unique), `name`, `passwordHash`, `createdAt`, relations `decks`, `sessions`.
  - `StudyDeck`: `id` (cuid), `userId`, `title`, `sourceSnippet`, `createdAt`, relations `user`, `questions`, `sessions`.
  - `Question`: `id` (cuid), `deckId`, `orderIndex` (Int, 0..9), `prompt`, `options` (String[]), `correctIndex` (Int), `explanation`, unique `[deckId, orderIndex]`.
  - `QuizSession`: `id` (cuid), `userId`, `deckId`, `currentIndex` (Int @default(0)), `frustrationScore` (Int @default(0)), `peakFrustration` (Int @default(0)), `moodState` (String @default("chill")), `wrongCount` (Int @default(0)), `score` (Int @default(0)), `status` (String @default("in_progress")), `closingReaction` (String?), `startedAt`, `completedAt` (DateTime?).
  - `QuestionAttempt`: `id` (cuid), `sessionId`, `questionId`, `selectedIndex` (Int), `isCorrect` (Boolean), `frustrationAfter` (Int), `moodAfter` (String), `buddyLine` (String), `explanation` (String), `createdAt`, unique `[sessionId, questionId]`.
  Create `src/lib/prisma.ts` using globalThis singleton pattern for Next.js hot-reload safety.

- [ ] **Step 3: Write `src/app/globals.css` and `src/app/layout.tsx`**
  Import Tailwind v4 (`@import "tailwindcss";`), add the `ui-ux-pro-max` `:root` semantic tokens and `@theme inline` mappings, plus keyframes for `buddy-bounce`, `buddy-shake`, `buddy-talk`, and `prefers-reduced-motion` support. Load `Fredoka` (`--font-heading`) and `Nunito` (`--font-body`) via `next/font/google` in `src/app/layout.tsx`.

- [ ] **Step 4: Install dependencies, validate Prisma, and verify Vitest harness**
  Write `tests/smoke.test.ts` asserting `QUIZ_QUESTION_COUNT` / Vitest runner executes cleanly.
  Run: `npm install && npx prisma validate && npx prisma generate && npm test`
  Expected: All packages installed, Prisma schema valid, Prisma client generated, smoke test passes.

- [ ] **Step 5: Commit Task 1**
  Commit scaffold, config, tokens, and Prisma schema.

---

### Task 2: Domain Logic — Frustration Engine, Auth Helpers & Note Parser (TDD)

**Files:**
- Create: `src/lib/frustration.ts`
- Create: `src/lib/auth.ts`
- Create: `src/lib/note-parser.ts`
- Test: `tests/lib/frustration.test.ts`
- Test: `tests/lib/auth.test.ts`
- Test: `tests/lib/note-parser.test.ts`

**Interfaces:**
- Produces:
  - `src/lib/frustration.ts`:
    - `export type MoodState = "chill" | "annoyed" | "stressed" | "frustrated" | "meltdown";`
    - `export type BuddyVisualMood = MoodState | "happy";`
    - `export const QUIZ_QUESTION_COUNT = 10;`
    - `export function calculateNextFrustration(current: number, isCorrect: boolean): number`
    - `export function mapMoodState(frustrationScore: number): MoodState`
    - `export function getVoiceProfile(frustrationScore: number, mood: BuddyVisualMood): { pitch: number; rate: number }`
    - `export function getClosingReaction(score: number, total: number, peakFrustration: number): { mood: BuddyVisualMood; line: string }`
  - `src/lib/auth.ts`:
    - `export const SESSION_COOKIE_NAME = "studybuddy_session";`
    - `export interface SessionPayload { userId: string; email: string; name: string }`
    - `export function hashPassword(password: string): Promise<string>`
    - `export function verifyPassword(password: string, hash: string): Promise<boolean>`
    - `export function signSessionToken(payload: SessionPayload): Promise<string>`
    - `export function verifySessionToken(token: string): Promise<SessionPayload | null>`
    - `export function getSessionCookieOptions(): { httpOnly: true; sameSite: "lax"; secure: boolean; path: "/"; maxAge: number }`
    - `export function getAuthenticatedUser(): Promise<SessionPayload | null>`
  - `src/lib/note-parser.ts`:
    - `export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;`
    - `export function extractStudyText(input: { notes?: string; file?: { name: string; bytes: Uint8Array; type?: string } }): Promise<string>`

- [ ] **Step 1: Write failing unit tests for `frustration.ts`, `auth.ts`, and `note-parser.ts`**
  - `tests/lib/frustration.test.ts`:
    - Wrong answer increments by +20 and clamps at 100 (`0 -> 20`, `90 -> 100`).
    - Correct answer decrements by -10 and clamps at 0 (`0 -> 0`, `25 -> 15`).
    - `mapMoodState` boundary checks: `0 -> chill`, `19 -> chill`, `20 -> annoyed`, `39 -> annoyed`, `40 -> stressed`, `59 -> stressed`, `60 -> frustrated`, `79 -> frustrated`, `80 -> meltdown`, `100 -> meltdown`.
    - `getVoiceProfile` increases rate/pitch tension as frustration rises and uses upbeat profile for `happy`.
  - `tests/lib/auth.test.ts`:
    - `hashPassword` + `verifyPassword` succeeds for matching password and rejects wrong password.
    - `signSessionToken` + `verifySessionToken` round-trips `{ userId, email, name }`.
    - `verifySessionToken` returns `null` for tampered, expired, or empty tokens.
  - `tests/lib/note-parser.test.ts`:
    - Returns trimmed pasted notes.
    - Decodes `.txt` file bytes in memory.
    - Rejects files > 5 MB (`MAX_UPLOAD_BYTES`) with error.
    - Rejects unsupported file extensions (e.g., `.exe`, `.png`) with error.
    - Rejects empty notes + empty file with error.
    - Extracts text from a `.pdf` buffer via `unpdf` (verified with a mocked or minimal PDF buffer).

- [ ] **Step 2: Run tests to verify RED**
  Run: `npx vitest run tests/lib/frustration.test.ts tests/lib/auth.test.ts tests/lib/note-parser.test.ts`
  Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `src/lib/frustration.ts`, `src/lib/auth.ts`, and `src/lib/note-parser.ts`**
  Keep implementations concise and strictly validated. `auth.ts` reads `process.env.JWT_SECRET` (with a clear error if unset in production, and a test-only fallback only when `NODE_ENV !== "production"` — `shortcut: dev/test fallback secret when JWT_SECRET is unset locally, enforce required secret in production`).

- [ ] **Step 4: Run tests to verify GREEN**
  Run: `npx vitest run tests/lib/frustration.test.ts tests/lib/auth.test.ts tests/lib/note-parser.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit Task 2**

---

### Task 3: Server-Side AI Service — 10-Question Generator & Mood-Aware Reactions (TDD)

**Files:**
- Create: `src/lib/ai.ts`
- Test: `tests/lib/ai.test.ts`

**Interfaces:**
- Consumes: `MoodState`, `QUIZ_QUESTION_COUNT` from `src/lib/frustration.ts`
- Produces:
  - `export interface GeneratedQuestion { prompt: string; options: [string, string, string, string]; correctIndex: number; explanation: string }`
  - `export interface BuddyReactionResult { buddyLine: string; explanation: string }`
  - `export function parseQuizQuestionsJson(raw: string): GeneratedQuestion[]`
  - `export function generateQuizQuestions(input: { topic: string; sourceText: string }): Promise<GeneratedQuestion[]>`
  - `export function generateBuddyReaction(input: { questionText: string; selectedOption: string; correctOption: string; isCorrect: boolean; moodState: MoodState; frustrationScore: number; baseExplanation: string }): Promise<BuddyReactionResult>`

- [ ] **Step 1: Write failing tests in `tests/lib/ai.test.ts`**
  - `parseQuizQuestionsJson` accepts valid 10-question JSON array and markdown-fenced ` ```json ... ``` ` output.
  - `parseQuizQuestionsJson` throws when count != 10 (e.g., 9 or 11), when options length != 4, or when `correctIndex` is outside `0..3`.
  - `generateQuizQuestions` calls Gemini REST API when `GEMINI_API_KEY` is set and returns 10 validated questions.
  - `generateQuizQuestions` falls back to Groq OpenAI-compatible chat completions endpoint when `GEMINI_API_KEY` is unset and `GROQ_API_KEY` is set.
  - `generateQuizQuestions` throws a clear configuration error when neither key is set.
  - `generateBuddyReaction` sends `moodState` and `frustrationScore` in the prompt and returns `{ buddyLine, explanation }`, falling back gracefully to a mood-specific built-in friend line + `baseExplanation` if the LLM call fails or returns invalid JSON (so answering a question never crashes the quiz).

- [ ] **Step 2: Run tests to verify RED**
  Run: `npx vitest run tests/lib/ai.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement `src/lib/ai.ts`**
  Use native `fetch` (zero extra SDK bloat per `/ponytail`) calling Gemini `gemini-2.0-flash` (`generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent`) with `responseMimeType: "application/json"`, and Groq (`api.groq.com/openai/v1/chat/completions`, `llama-3.3-70b-versatile`) as fallback. Validate output with Zod (`z.array(...).length(10)`).

- [ ] **Step 4: Run tests to verify GREEN**
  Run: `npx vitest run tests/lib/ai.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit Task 3**

---

### Task 4: Auth API Routes & Route-Protection Middleware (TDD)

**Files:**
- Create: `src/app/api/auth/register/route.ts`
- Create: `src/app/api/auth/login/route.ts`
- Create: `src/app/api/auth/logout/route.ts`
- Create: `src/app/api/auth/me/route.ts`
- Create: `src/middleware.ts`
- Test: `tests/api/auth.test.ts`
- Test: `tests/middleware.test.ts`

**Interfaces:**
- Consumes: `src/lib/auth.ts`, `src/lib/prisma.ts`
- Produces:
  - `POST /api/auth/register`: `{ name, email, password }` → `201 { user: { id, name, email } }` + `Set-Cookie: studybuddy_session`
  - `POST /api/auth/login`: `{ email, password }` → `200 { user: { id, name, email } }` + `Set-Cookie: studybuddy_session`
  - `POST /api/auth/logout` → `200 { ok: true }` + clears cookie
  - `GET /api/auth/me` → `200 { user }` or `401 { error }`
  - `middleware.ts`: protects `/dashboard`, `/create`, `/quiz/:path*`, `/results/:path*`

- [ ] **Step 1: Write failing tests in `tests/api/auth.test.ts` and `tests/middleware.test.ts`**
  - Register rejects invalid email / password < 8 chars (`400`), rejects duplicate email (`409`), creates user with hashed password (`201`), sets HTTP-only cookie.
  - Login rejects wrong password or unknown email (`401`), succeeds with valid credentials (`200`) and sets HTTP-only cookie.
  - Logout clears `studybuddy_session` cookie (`maxAge=0`).
  - `/api/auth/me` returns `401` without valid cookie and `200 { user }` with valid JWT cookie.
  - Middleware redirects unauthenticated requests to `/dashboard`, `/create`, `/quiz/abc`, `/results/abc` to `/auth?next=...`, allows authenticated requests through, and leaves `/` and `/auth` public.

- [ ] **Step 2: Run tests to verify RED**
  Run: `npx vitest run tests/api/auth.test.ts tests/middleware.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement all 4 auth route handlers and `src/middleware.ts`**
  Validate request bodies with `zod`, normalize emails to lowercase trimmed, never return `passwordHash`.

- [ ] **Step 4: Run tests to verify GREEN**
  Run: `npx vitest run tests/api/auth.test.ts tests/middleware.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit Task 4**

---

### Task 5: Dashboard, Quiz Lifecycle & Voice API Routes (TDD)

**Files:**
- Create: `src/app/api/dashboard/route.ts`
- Create: `src/app/api/quiz/generate/route.ts`
- Create: `src/app/api/quiz/[sessionId]/route.ts`
- Create: `src/app/api/quiz/[sessionId]/answer/route.ts`
- Create: `src/app/api/quiz/[sessionId]/results/route.ts`
- Create: `src/app/api/voice/route.ts`
- Test: `tests/api/dashboard.test.ts`
- Test: `tests/api/quiz.test.ts`
- Test: `tests/api/voice.test.ts`

**Interfaces:**
- Consumes: `src/lib/prisma.ts`, `src/lib/auth.ts`, `src/lib/frustration.ts`, `src/lib/note-parser.ts`, `src/lib/ai.ts`
- Produces:
  - `GET /api/dashboard` → `200 { user, stats: { quizzesCompleted, averageScore, peakFrustrationSurvived }, decks, recentSessions }`
  - `POST /api/quiz/generate` (JSON or `multipart/form-data` with `topic`, `notes`, optional `file`) → `201 { sessionId, deckId, questionCount: 10 }`
  - `GET /api/quiz/[sessionId]` → `200 { session, deckTitle, totalQuestions: 10, currentQuestion: { id, orderIndex, prompt, options } | null }` (NO `correctIndex`, NO `explanation`)
  - `POST /api/quiz/[sessionId]/answer` (`{ questionId, selectedIndex }`) → `200 { isCorrect, correctIndex, explanation, buddyLine, frustrationScore, peakFrustration, moodState, visualMood, score, wrongCount, currentIndex, isCompleted }`
  - `GET /api/quiz/[sessionId]/results` → `200 { session, deckTitle, score, totalQuestions: 10, peakFrustration, closingReaction: { mood, line }, attempts }`
  - `POST /api/voice` (`{ text, frustrationScore }`) → streams `audio/mpeg` when `ELEVENLABS_API_KEY` is configured, else `501 { fallback: "speechSynthesis" }`

- [ ] **Step 1: Write failing tests in `tests/api/dashboard.test.ts`, `tests/api/quiz.test.ts`, and `tests/api/voice.test.ts`**
  Cover all Review Focus cases:
  - Unauthenticated requests return `401`.
  - Dashboard computes `quizzesCompleted`, `averageScore` (rounded percentage), and `peakFrustrationSurvived` accurately (including 0 completed quizzes).
  - `/api/quiz/generate` accepts JSON and multipart `.txt` upload, rejects empty notes (`400`), rejects AI failure with `502` and zero DB writes, creates deck + 10 questions + initial session (`frustrationScore: 0`, `moodState: "chill"`) and returns `sessionId`.
  - `GET /api/quiz/[sessionId]` enforces ownership (`404` for another user's session) and never leaks `correctIndex` or `explanation`.
  - `POST /api/quiz/[sessionId]/answer` grades wrong answer (`+20` frustration, `wrongCount + 1`, mood update, AI reaction), grades right answer (`-10` clamped at `0`, `score + 1`, `visualMood: "happy"`), rejects duplicate answer for same question or already-completed session (`409`), marks session `"completed"` with `completedAt` and `closingReaction` on question 10 (`orderIndex === 9`), and enforces ownership (`404`).
  - `GET /api/quiz/[sessionId]/results` enforces ownership and returns score, peakFrustration, closingReaction, and ordered attempts with explanations.
  - `POST /api/voice` returns `501 { fallback: "speechSynthesis" }` when `ELEVENLABS_API_KEY` is unset, and proxies audio bytes when set.

- [ ] **Step 2: Run tests to verify RED**
  Run: `npx vitest run tests/api/dashboard.test.ts tests/api/quiz.test.ts tests/api/voice.test.ts`
  Expected: FAIL.

- [ ] **Step 3: Implement all 6 route handlers**
  Use `prisma.$transaction` on quiz creation and answer grading so partial state is impossible.

- [ ] **Step 4: Run tests to verify GREEN**
  Run: `npx vitest run tests/api/dashboard.test.ts tests/api/quiz.test.ts tests/api/voice.test.ts`
  Expected: PASS.

- [ ] **Step 5: Commit Task 5**

---

### Task 6: Customizable Corner Mascot, Voice Hook & Shared UI Components (TDD)

**Files:**
- Create: `src/hooks/useBuddyVoice.ts`
- Create: `src/components/CornerBuddy.tsx`
- Create: `src/components/FrustrationMeter.tsx`
- Create: `src/components/AppNav.tsx`
- Test: `tests/components/useBuddyVoice.test.ts`
- Test: `tests/components/CornerBuddy.test.tsx`

**Interfaces:**
- Consumes: `BuddyVisualMood`, `getVoiceProfile` from `src/lib/frustration.ts`
- Produces:
  - `useBuddyVoice()`: `{ speak: (text: string, frustrationScore: number, mood: BuddyVisualMood) => Promise<void>; stop: () => void; isSpeaking: boolean; muted: boolean; toggleMute: () => void; supported: boolean }`
  - `<CornerBuddy mood={...} isSpeaking={...} dialogue={...} frustrationScore={...} muted={...} onToggleMute={...} variant="fixed" | "inline" />`
  - `<FrustrationMeter score={number} mood={MoodState} />`
  - `<AppNav userName?: string />`

- [ ] **Step 1: Write failing tests in `tests/components/useBuddyVoice.test.ts` and `tests/components/CornerBuddy.test.tsx`**
  - `useBuddyVoice` (jsdom):
    - Falls back to `window.speechSynthesis.speak` when `/api/voice` returns 501, setting dynamic `pitch` and `rate` from `getVoiceProfile`.
    - Sets `isSpeaking = true` on `onstart` and `false` on `onend`.
    - Does not speak when `muted` is `true` and cancels active speech when toggled to mute.
    - Degrades gracefully without throwing when `window.speechSynthesis` is undefined.
  - `CornerBuddy` (jsdom):
    - Renders distinct accessible mood labels/expressions for all 6 moods (`chill`, `annoyed`, `stressed`, `frustrated`, `meltdown`, `happy`).
    - Applies speaking animation class when `isSpeaking` is `true`, renders dialogue speech bubble, and exposes mute toggle button with accessible `aria-label`.

- [ ] **Step 2: Run tests to verify RED**
  Run: `npx vitest run tests/components/useBuddyVoice.test.ts tests/components/CornerBuddy.test.tsx`
  Expected: FAIL.

- [ ] **Step 3: Implement `useBuddyVoice.ts`, `CornerBuddy.tsx`, `FrustrationMeter.tsx`, and `AppNav.tsx`**
  Keep `CornerBuddy.tsx` cleanly structured with an isolated `<MascotSvg mood={mood} isSpeaking={isSpeaking} />` subcomponent and a concise comment marking where the user can swap in their custom mascot artwork later. Ensure all buttons meet ≥44×44px touch target, visible focus rings, and accessible contrast.

- [ ] **Step 4: Run tests to verify GREEN**
  Run: `npx vitest run tests/components/useBuddyVoice.test.ts tests/components/CornerBuddy.test.tsx`
  Expected: PASS.

- [ ] **Step 5: Commit Task 6**

---

### Task 7: All 6 Frontend Pages, Deployment README & Full Verification

**Files:**
- Create: `src/app/page.tsx`
- Create: `src/app/auth/page.tsx`
- Create: `src/app/dashboard/page.tsx`
- Create: `src/app/create/page.tsx`
- Create: `src/app/quiz/[sessionId]/page.tsx`
- Create: `src/app/results/[sessionId]/page.tsx`
- Create: `README.md`

**Interfaces:**
- Consumes: All API routes from Tasks 4–5 and UI components/hooks from Task 6.

- [ ] **Step 1: Implement `/` (Landing) and `/auth` (Login & Signup)**
  - `/` introduces the 10-question AI Study & Quiz Buddy pilot, includes an interactive mood-switcher preview of `CornerBuddy` (inline variant), explains the frustration & voice mechanic, and links to `/auth`.
  - `/auth` provides a clean toggleable Sign In / Create Account form calling `/api/auth/login` and `/api/auth/register`, inline field/server error feedback, loading states, and redirect to `/dashboard` (or `?next=...`).

- [ ] **Step 2: Implement `/dashboard` and `/create`**
  - `/dashboard` fetches `/api/dashboard`, renders 3 stat cards (Quizzes Completed, Average Score, Peak Frustration Survived), saved study decks (with quick retake / create), recent quiz attempts (linking to `/quiz/[id]` if in progress or `/results/[id]` if completed), empty states, and prominent "Create New Quiz" CTA.
  - `/create` offers Topic input, Paste Study Notes textarea, and `.txt`/`.pdf` file upload dropzone (5 MB limit), clearly badges "10-Question Pilot", submits `FormData` to `POST /api/quiz/generate`, displays clear generating spinner + errors, and navigates to `/quiz/[sessionId]`.

- [ ] **Step 3: Implement `/quiz/[sessionId]` and `/results/[sessionId]`**
  - `/quiz/[sessionId]` shows 1 question at a time (`Question X of 10`), progress bar, live `FrustrationMeter` (`0–100`), 4 accessible answer option buttons, immediate server-graded feedback + AI explanation card, "Next Question" / "See Results" button, and bottom-right fixed `CornerBuddy` driven by `useBuddyVoice` (auto-speaks each AI reaction line aloud with mute toggle).
  - `/results/[sessionId]` displays final score (`X / 10`), peak frustration reached, closing buddy reaction (with `CornerBuddy` inline + replay voice button), and a question-by-question review of all 10 attempts showing user pick, correct answer, and AI explanation, plus CTAs back to `/dashboard` and `/create`.

- [ ] **Step 4: Write concise `README.md` for one-click Vercel deployment**
  Document local setup, creating a free Neon or Supabase PostgreSQL database, running `npx prisma db push`, configuring Vercel environment variables (`DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY` or `GROQ_API_KEY`, optional `ELEVENLABS_API_KEY`), deploying to Vercel, and where to customize `src/components/CornerBuddy.tsx`.

- [ ] **Step 5: Run full verification suite (Tests + Prisma Validate + Production Build)**
  Run: `npx prisma validate && npm test && npm run build`
  Expected: Prisma schema valid, 100% of Vitest tests pass with 0 failures, and `next build` exits 0 with zero TypeScript or lint/build errors.

- [ ] **Step 6: Commit Task 7**
