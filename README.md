# AI Study & Quiz Buddy (10-Question Pilot)

A full-stack, Vercel-ready **Next.js (App Router, TypeScript, Tailwind CSS)** study quiz app with Prisma ORM (PostgreSQL), custom HTTP-only JWT cookie authentication (`bcryptjs` + `jose`), server-side AI quiz generation (strictly 10 questions), live per-question frustration tracking (`0–100`), a customizable bottom-right animated study-spirit mascot (`CornerBuddy`), and spoken AI reactions via Web Speech API (with optional ElevenLabs TTS).

## Features
- **6 Routes:** `/` (Landing + mascot mood preview), `/auth` (Login & Signup), `/dashboard` (stats, saved decks, recent attempts), `/create` (paste notes or upload `.txt`/`.pdf` in memory), `/quiz/[sessionId]` (1-at-a-time 10-question quiz + Frustration Meter + spoken Pip reactions), and `/results/[sessionId]` (final score, peak frustration, closing reaction, full 10-question review).
- **Frustration Engine:** Starts at `0` (`chill`), `+20` on wrong answers, `-10` on right answers (clamped `0–100`), mapping across `chill`, `annoyed`, `stressed`, `frustrated`, `meltdown` (+ `happy` on right answers).
- **Server-Only Secrets:** `GEMINI_API_KEY` (primary), `GROQ_API_KEY` (fallback), `ELEVENLABS_API_KEY` (optional), and `JWT_SECRET` are strictly server-side — never exposed in client bundles.
- **Zero Local Disk Writes:** `.txt` and `.pdf` uploads are parsed in memory (`unpdf`) and voice synthesis uses browser `window.speechSynthesis` (or streamed ElevenLabs audio), making it fully compatible with Vercel Serverless Functions.

---

## Local Development

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Create `.env` from `.env.example`:**
   ```bash
   cp .env.example .env
   ```
   Fill in:
   - `DATABASE_URL` — Pooled PostgreSQL connection string (`-pooler` endpoint from Neon)
   - `DATABASE_URL_UNPOOLED` — Direct PostgreSQL connection string (used by Prisma `directUrl` for schema pushes & migrations)
   - `JWT_SECRET` — Any random 32+ character string
   - `GEMINI_API_KEY` — Free API key from [Google AI Studio](https://aistudio.google.com/apikey) *(or set `GROQ_API_KEY` as fallback)*
   - `ELEVENLABS_API_KEY` *(optional)* — Leave blank to use the browser Web Speech API automatically
   - `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET` *(optional)* — Server-only Google OAuth 2.0 Web Client credentials for **Continue with Google** on `/auth`

   *(If using Neon CLI, run `neon deploy` to pull `DATABASE_URL` and `DATABASE_URL_UNPOOLED` into `.env.local` automatically.)*

   **Google OAuth Redirect URIs:** In Google Cloud Console (**APIs & Services → Credentials → OAuth 2.0 Client IDs**), add these **Authorized redirect URIs**:
   - Local: `http://localhost:3000/api/auth/google/callback`
   - Production: `https://<your-app>.vercel.app/api/auth/google/callback`

3. **Push the Prisma schema to PostgreSQL:**
   ```bash
   npx prisma db push
   ```
   *(If your Neon variables live in `.env.local`, load them first or run via `npx neon-env run -- npx prisma db push`.)*

4. **Start the dev server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

5. **Run tests & production build check:**
   ```bash
   npm test
   npm run build
   ```

---

## Deploy to Vercel (Free Tier + Neon or Supabase)

### Step 1: Provision a Free PostgreSQL Database
- **Option A — Neon:** Create a free project at [neon.tech](https://neon.tech) and copy the pooled **Connection String** (`postgresql://...?sslmode=require`).
- **Option B — Supabase:** Create a free project at [supabase.com](https://supabase.com), go to **Project Settings → Database**, and copy the **Connection string (URI)**.

Push the schema once from your local machine (pointing `DATABASE_URL` to your Neon/Supabase database):
```bash
npx prisma db push
```

### Step 2: Deploy on Vercel
1. Push this repository to GitHub/GitLab/Bitbucket.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Add these **Environment Variables** in Vercel Project Settings:
   | Variable | Required | Notes |
   | --- | --- | --- |
   | `DATABASE_URL` | Yes | Pooled PostgreSQL URI (`-pooler` endpoint on Neon) |
   | `DATABASE_URL_UNPOOLED` | Yes | Direct (unpooled) PostgreSQL URI for Prisma migrations / `db push` |
   | `JWT_SECRET` | Yes | Random 32+ character secret for signing auth cookies |
   | `GEMINI_API_KEY` | Yes* | Primary AI provider (*or provide `GROQ_API_KEY`) |
   | `GROQ_API_KEY` | Optional | Automatic fallback if `GEMINI_API_KEY` is unset |
   | `ELEVENLABS_API_KEY` | Optional | Enables server-streamed ElevenLabs voice; falls back to Web Speech API when unset |
   | `GOOGLE_CLIENT_ID` | Optional | Google OAuth 2.0 Web Client ID (add `https://<your-app>.vercel.app/api/auth/google/callback` in Google Cloud Console) |
   | `GOOGLE_CLIENT_SECRET` | Optional | Server-only Google OAuth 2.0 Web Client Secret (never prefix with `NEXT_PUBLIC_`) |
4. Click **Deploy**. `package.json` runs `prisma generate` on `postinstall` and `prisma generate && next build` during build automatically.

---

## Customizing the Corner Mascot

To swap in your own character artwork later, edit `StudySpiritSvg` inside [`src/components/CornerBuddy.tsx`](src/components/CornerBuddy.tsx). Keep the `{ mood, isSpeaking }` props signature intact (`chill | annoyed | stressed | frustrated | meltdown | happy`) and all animations, speech bubbles, and voice controls will keep working automatically.
