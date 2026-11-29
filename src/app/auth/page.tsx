"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { StudySpiritSvg } from "@/components/CornerBuddy";
import type { BuddyVisualMood } from "@/lib/frustration";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

const QUIZ_SLOTS = Array.from({ length: 10 }, (_, idx) => idx);

function AuthFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode =
    searchParams.get("mode") === "register" ? "register" : "login";
  const rawNext = searchParams.get("next");
  const nextPath = safeNextPath(rawNext);
  const googleHref =
    rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? `/api/auth/google?next=${encodeURIComponent(rawNext)}`
      : "/api/auth/google";
  const initialError = searchParams.get("error");

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [submitting, setSubmitting] = useState(false);

  const isRegister = mode === "register";
  const isFormFilled =
    email.trim().length > 0 &&
    password.length > 0 &&
    (!isRegister || name.trim().length > 0);
  const buddyMood: BuddyVisualMood = error
    ? "annoyed"
    : submitting || isRegister
      ? "happy"
      : "chill";

  function switchMode(nextMode: "login" | "register") {
    setMode(nextMode);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name, email, password }
        : { email, password };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };

      if (!res.ok) {
        setError(data.error ?? "Authentication failed. Please try again.");
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="study-sheet-surface flex min-h-dvh w-full flex-col overflow-x-clip text-foreground">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-8">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-[15px] leading-none font-semibold tracking-normal text-foreground transition-colors duration-150 ease-out hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          StudyBuddy
        </Link>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          Q00 / 10
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-start justify-center px-4 pt-4 pb-[calc(3rem+env(safe-area-inset-bottom))] sm:items-center sm:px-8 sm:py-12">
        <section className="animate-card-enter w-full max-w-[460px] overflow-hidden rounded-[12px] border border-border bg-card">
          {/* 10-question quiz sheet progress bar */}
          <div
            aria-hidden="true"
            className="grid grid-cols-10 gap-1 border-b border-border bg-muted/50 px-6 py-3 sm:px-8"
          >
            {QUIZ_SLOTS.map((slot) => (
              <span
                key={slot}
                className={`h-1 rounded-[2px] transition-colors duration-200 ease-out ${
                  slot === 0
                    ? error
                      ? "bg-destructive"
                      : "bg-primary"
                    : slot === 1 && isFormFilled
                      ? "bg-primary/60"
                      : "bg-border"
                }`}
              />
            ))}
          </div>

          <div className="p-6 sm:p-8">
            <div className="flex items-start justify-between gap-4">
              <h1 className="min-w-0 text-[28px] leading-[1.15] font-medium tracking-[-0.01em] text-foreground">
                {isRegister ? "Start your first deck" : "Sign in to your decks"}
              </h1>

              <StudySpiritSvg
                mood={buddyMood}
                isSpeaking={submitting}
                className="-mt-1 h-14 w-14 shrink-0 !drop-shadow-none"
              />
            </div>

            {error && (
              <div
                key={error}
                role="alert"
                className="animate-error-shake mt-5 rounded-[8px] border border-destructive/30 bg-destructive/10 px-3 py-3 text-sm font-medium text-destructive"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {isRegister && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-2 block text-sm font-medium text-foreground"
                  >
                    Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Mikaela Santos"
                    className="min-h-11 w-full rounded-[8px] border border-border bg-background px-3 py-2 text-base font-normal text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-2 block text-sm font-medium text-foreground"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  inputMode="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="mikaela@up.edu.ph"
                  className="min-h-11 w-full rounded-[8px] border border-border bg-background px-3 py-2 text-base font-normal text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-2 block text-sm font-medium text-foreground"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={isRegister ? 8 : 1}
                    autoComplete={
                      isRegister ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isRegister ? "At least 8 characters" : ""}
                    className="min-h-11 w-full rounded-[8px] border border-border bg-background py-2 pr-12 pl-3 text-base font-normal text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute top-1/2 right-1 inline-flex h-10 w-10 -translate-y-1/2 touch-manipulation items-center justify-center rounded-[6px] text-muted-foreground transition duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
                  >
                    <span className="relative inline-flex h-4 w-4 items-center justify-center">
                      <EyeOff
                        className={`icon-crossfade-layer h-4 w-4 ${
                          showPassword
                            ? "icon-crossfade-active"
                            : "icon-crossfade-inactive"
                        }`}
                        aria-hidden="true"
                      />
                      <Eye
                        className={`icon-crossfade-layer h-4 w-4 ${
                          !showPassword
                            ? "icon-crossfade-active"
                            : "icon-crossfade-inactive"
                        }`}
                        aria-hidden="true"
                      />
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-[8px] bg-primary px-4 py-3 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting && (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {submitting
                      ? isRegister
                        ? "Creating account..."
                        : "Signing in..."
                      : isRegister
                        ? "Create account"
                        : "Sign in"}
                  </span>
                </button>

                <a
                  href={googleHref}
                  className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-[8px] border border-border bg-background px-4 py-3 text-sm font-medium text-foreground transition duration-150 ease-out hover:bg-muted active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
                >
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    focusable="false"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3.02h3.88c2.27-2.09 3.54-5.17 3.54-8.89Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3.02c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.12A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.6H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.4l4.01-3.12Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.6l4.01 3.12c.95-2.84 3.6-4.95 6.72-4.95Z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </a>
              </div>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
              {isRegister ? "Already have an account?" : "No account yet?"}
              <button
                type="button"
                onClick={() => switchMode(isRegister ? "login" : "register")}
                className="ml-2 font-medium text-primary underline-offset-4 transition-colors duration-150 ease-out hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
              >
                {isRegister ? "Sign in" : "Create account"}
              </button>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function AuthPage() {
  return (
    <Suspense
      fallback={
        <div className="study-sheet-surface flex min-h-dvh items-center justify-center text-sm text-muted-foreground">
          Loading...
        </div>
      }
    >
      <AuthFormContent />
    </Suspense>
  );
}
