# AIStudyBuddy Project Rules

## Stack & Deployment
- **Framework:** Next.js App Router (React 19) with TypeScript
- **Styling:** Tailwind CSS v4 (mobile-first `<sm` vs `sm+`; preserve existing `sm+` desktop layouts when making mobile adjustments)
- **Database:** Neon Postgres with Prisma (`@prisma/client`)
- **Testing:** Vitest (`npm test`)
- **Deployment:** Vercel auto-deploys from `main` — treat every push to `origin main` as a production release.

## Required Verification & Ship Sequence
Before committing and pushing any code change to `main`, execute these steps in exact order:

1. **Clear locked Node ports (3000 / 3001):** If a dev server or Node process is holding port `3000` or `3001` (or locking `.next` / Prisma files on Windows), stop it first:
   ```powershell
   Get-NetTCPConnection -LocalPort 3000,3001 -ErrorAction SilentlyContinue |
     Select-Object -ExpandProperty OwningProcess -Unique |
     ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
   ```
2. **Typecheck:**
   ```powershell
   npx tsc --noEmit
   ```
3. **Run tests:**
   ```powershell
   npm test
   ```
4. **Production build:**
   ```powershell
   npm run build
   ```
5. **Verify `.env` is ignored and untracked:**
   ```powershell
   git status
   git check-ignore -v .env
   ```
   Never stage, commit, or log `.env`, API keys, or secrets. Stage only the intended files explicitly (avoid committing unrelated dirty files such as `tsconfig.tsbuildinfo`).
6. **Commit & Push:**
   Commit with a clear, imperative message and push to `origin main` (never force-push):
   ```powershell
   git add <files>
   git commit -m "<imperative summary>"
   git push origin main
   ```
