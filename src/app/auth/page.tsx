"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { StudySpiritSvg } from "@/components/CornerBuddy";
import {
  fetchWithTimeout,
  getFriendlyFetchError,
  isNetworkOrTimeoutError,
} from "@/lib/fetch-with-timeout";
import type { BuddyVisualMood } from "@/lib/frustration";
import { sanitizePlainText } from "@/lib/sanitize";
import { getStoredTheme, subscribeSystemTheme } from "@/lib/theme";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  return raw;
}

const TRY_SLOTS = [0, 1, 2, 3, 4] as const;
const MAX_TRIES = 5;
const COOLDOWN_SECONDS = 60;
const COOLDOWN_STORAGE_KEY = "studybuddy_auth_cooldown_until";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const MOOD_AURA_CLASS: Record<BuddyVisualMood, string> = {
  chill: "bg-violet-500/18",
  happy: "bg-emerald-500/18",
  annoyed: "bg-amber-500/20",
  stressed: "bg-orange-500/22",
  frustrated: "bg-rose-500/24",
  meltdown: "bg-red-500/24",
};

function getPipAuthMood(
  failedTries: number,
  submitting: boolean,
  isRegister: boolean
): BuddyVisualMood {
  if (failedTries >= 5) return "frustrated";
  if (failedTries >= 3) return "stressed";
  if (failedTries >= 1) return "annoyed";
  return submitting || isRegister ? "happy" : "chill";
}

function formatCountdown(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function readStoredCooldownUntil(): number | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage?.getItem(COOLDOWN_STORAGE_KEY);
    if (!raw) return null;
    const until = Number(raw);
    if (!Number.isFinite(until) || until <= Date.now()) {
      window.sessionStorage?.removeItem(COOLDOWN_STORAGE_KEY);
      return null;
    }
    return until;
  } catch {
    return null;
  }
}

function writeStoredCooldownUntil(until: number | null): void {
  if (typeof window === "undefined") return;
  try {
    if (until === null) {
      window.sessionStorage?.removeItem(COOLDOWN_STORAGE_KEY);
    } else {
      window.sessionStorage?.setItem(COOLDOWN_STORAGE_KEY, String(until));
    }
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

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
  const rawInitialError = searchParams.get("error");
  const initialError = rawInitialError
    ? sanitizePlainText(rawInitialError, 240) || null
    : null;

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [invalidField, setInvalidField] = useState<
    "name" | "email" | "password" | null
  >(null);
  const [failedTries, setFailedTries] = useState<number>(initialError ? 1 : 0);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);

  const cooldownUntilRef = useRef<number | null>(null);
  const submitLockRef = useRef(false);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = getStoredTheme();
    return subscribeSystemTheme();
  }, []);

  useEffect(() => {
    const storedUntil = readStoredCooldownUntil();
    if (storedUntil !== null) {
      const remaining = Math.ceil((storedUntil - Date.now()) / 1000);
      if (remaining > 0) {
        cooldownUntilRef.current = storedUntil;
        setCooldownSeconds(remaining);
        setFailedTries(MAX_TRIES);
        setError(null);
      }
    }
  }, []);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;

    const timer = window.setInterval(() => {
      const until = cooldownUntilRef.current;
      const remaining =
        until !== null
          ? Math.ceil((until - Date.now()) / 1000)
          : cooldownSeconds - 1;

      if (remaining <= 0) {
        cooldownUntilRef.current = null;
        writeStoredCooldownUntil(null);
        setCooldownSeconds(0);
        setFailedTries(0);
        setError(null);
        setInvalidField(null);
      } else {
        setCooldownSeconds(remaining);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const isRegister = mode === "register";
  const isCoolingDown = cooldownSeconds > 0;
  const buddyMood = getPipAuthMood(failedTries, submitting, isRegister);
  const auraClass = MOOD_AURA_CLASS[buddyMood];

  function recordFailure(
    message: string,
    field: "name" | "email" | "password" | null = null
  ) {
    const nextTries = Math.min(MAX_TRIES, failedTries + 1);
    setFailedTries(nextTries);
    setInvalidField(field);

    if (nextTries >= MAX_TRIES) {
      const until = Date.now() + COOLDOWN_SECONDS * 1000;
      cooldownUntilRef.current = until;
      writeStoredCooldownUntil(until);
      setCooldownSeconds(COOLDOWN_SECONDS);
      setError(null);
      return;
    }

    setError(message);
    if (field === "name") nameInputRef.current?.focus();
    else if (field === "email") emailInputRef.current?.focus();
    else if (field === "password") passwordInputRef.current?.focus();
  }

  function switchMode(nextMode: "login" | "register") {
    setMode(nextMode);
    setInvalidField(null);
    if (!isCoolingDown) {
      setError(null);
      setFailedTries(0);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting || isCoolingDown || submitLockRef.current) return;
    setError(null);
    setInvalidField(null);

    if (isRegister && name.trim().length < 2) {
      recordFailure("Tell me your name first (at least 2 characters).", "name");
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      recordFailure("Enter a valid email address with an @ symbol.", "email");
      return;
    }

    if (isRegister && password.length < 8) {
      recordFailure("Your password needs at least 8 characters.", "password");
      return;
    }

    if (!isRegister && password.length === 0) {
      recordFailure(
        "Enter your password so I can unlock your decks.",
        "password"
      );
      return;
    }

    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name: name.trim(), email: trimmedEmail, password }
        : { email: trimmedEmail, password };

      const res = await fetchWithTimeout(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };

      if (!res.ok) {
        recordFailure(
          data.error ?? "Authentication failed. Double-check your details."
        );
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch (err) {
      if (isNetworkOrTimeoutError(err)) {
        setError(getFriendlyFetchError(err, "Network error. Please try again."));
      } else {
        recordFailure("Network error. Please try again.");
      }
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  }

  const bubbleMessage = isCoolingDown
    ? `5 tries already! Take a breather and try again in ${formatCountdown(cooldownSeconds)}.`
    : error;

  const meterSegmentColor =
    failedTries >= 5
      ? "bg-destructive"
      : failedTries >= 3
        ? "bg-orange-500"
        : "bg-amber-500";

  return (
    <div className="study-sheet-surface flex min-h-dvh w-full flex-col overflow-x-clip text-foreground">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-8">
        <Link
          href="/"
          className="inline-flex min-h-11 items-center text-[0.9375rem] leading-none font-semibold tracking-normal text-foreground transition-colors duration-150 ease-out hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
        >
          StudyBuddy
        </Link>
        <span className="inline-flex items-center rounded-full border border-border bg-card/90 px-3 py-1 text-xs font-medium text-muted-foreground tabular-nums shadow-xs">
          Q00 / 10
        </span>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-start justify-center px-4 pt-4 pb-[calc(3rem+env(safe-area-inset-bottom))] sm:items-center sm:px-8 sm:py-12">
        <div className="relative w-full max-w-[460px]">
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-3 rounded-3xl blur-2xl transition-colors duration-300 ${auraClass}`}
          />

          <section className="animate-card-enter relative w-full rounded-2xl border border-border bg-card shadow-lg">
            {/* 5-segment Pip try meter */}
            <div className="rounded-t-2xl border-b border-border bg-muted/50 px-6 py-3 sm:px-8">
              <div
                data-testid="auth-try-meter"
                data-tries={failedTries}
                aria-label={`Failed sign-in attempts: ${failedTries} of ${MAX_TRIES}`}
                className="grid grid-cols-5 gap-1.5"
              >
                {TRY_SLOTS.map((slot) => (
                  <span
                    key={slot}
                    className={`h-1.5 rounded-full transition-colors duration-200 ease-out ${
                      slot < failedTries ? meterSegmentColor : "bg-border"
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="p-6 sm:p-8">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="text-[1.75rem] leading-[1.15] font-medium tracking-[-0.01em] text-foreground">
                    {isRegister ? "Start your first deck" : "Sign in to your decks"}
                  </h1>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {isRegister
                      ? "Create an account to save quizzes and track your streak."
                      : "Pick up right where you left off."}
                  </p>
                </div>

                <StudySpiritSvg
                  mood={buddyMood}
                  isSpeaking={submitting}
                  className="-mt-1 h-14 w-14 shrink-0 !drop-shadow-none"
                />
              </div>

              {/* Pip speech bubble: inline on mobile (<md), floats outside right edge on md+ so card height stays fixed */}
              {bubbleMessage && (
                <div
                  key={isCoolingDown ? "cooldown" : `${failedTries}-${error}`}
                  id="pip-error-bubble"
                  data-testid="pip-error-bubble"
                  role="alert"
                  className="pip-error-bubble animate-error-shake relative mt-5 break-words [overflow-wrap:anywhere] rounded-2xl border border-destructive-border bg-destructive-surface px-4 py-3 text-sm font-medium text-destructive shadow-md md:absolute md:top-8 md:left-[calc(100%+14px)] md:z-20 md:mt-0 md:w-64"
                >
                  {/* Mobile top-pointing tail */}
                  <span
                    aria-hidden="true"
                    className="pip-error-tail-mobile absolute -top-1.5 right-6 h-3 w-3 rotate-45 border-t border-l border-destructive-border bg-destructive-surface md:hidden"
                  />
                  {/* Desktop left-pointing tail aimed at Pip */}
                  <span
                    aria-hidden="true"
                    className="pip-error-tail-desktop hidden h-3 w-3 rotate-45 border-b border-l border-destructive-border bg-destructive-surface md:absolute md:top-6 md:-left-1.5 md:block"
                  />
                  <span className="text-xs font-semibold uppercase tracking-wide tabular-nums opacity-85">
                    Pip ({failedTries}/{MAX_TRIES})
                  </span>
                  <p className="mt-0.5 leading-snug tabular-nums">
                    {isCoolingDown ? (
                      <>
                        5 tries already! Take a breather and try again in{" "}
                        <span
                          data-testid="cooldown-timer-pill"
                          className="mx-0.5 inline-flex items-center rounded-md bg-red-600 px-2 py-0.5 font-semibold text-white tabular-nums shadow-xs"
                        >
                          {formatCountdown(cooldownSeconds)}
                        </span>
                        .
                      </>
                    ) : (
                      error
                    )}
                  </p>
                </div>
              )}

              <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
                {isRegister && (
                  <div>
                    <label
                      htmlFor="auth-name"
                      className="mb-2 block text-sm font-medium text-foreground"
                    >
                      Name
                    </label>
                    <input
                      ref={nameInputRef}
                      id="auth-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={80}
                      autoComplete="name"
                      aria-invalid={invalidField === "name" ? "true" : "false"}
                      aria-describedby={
                        invalidField === "name" && bubbleMessage
                          ? "pip-error-bubble"
                          : undefined
                      }
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (invalidField === "name") setInvalidField(null);
                      }}
                      placeholder="Mikaela Santos"
                      className="min-h-11 w-full rounded-xl border border-border bg-background px-3.5 py-2 text-base font-normal text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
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
                    ref={emailInputRef}
                    id="auth-email"
                    type="email"
                    inputMode="email"
                    required
                    maxLength={254}
                    autoComplete="email"
                    aria-invalid={invalidField === "email" ? "true" : "false"}
                    aria-describedby={
                      invalidField === "email" && bubbleMessage
                        ? "pip-error-bubble"
                        : undefined
                    }
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (invalidField === "email") setInvalidField(null);
                    }}
                    placeholder="mikaela@up.edu.ph"
                    className="min-h-11 w-full rounded-xl border border-border bg-background px-3.5 py-2 text-base font-normal text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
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
                      ref={passwordInputRef}
                      id="auth-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={isRegister ? 8 : 1}
                      maxLength={128}
                      autoComplete={
                        isRegister ? "new-password" : "current-password"
                      }
                      aria-invalid={
                        invalidField === "password" ? "true" : "false"
                      }
                      aria-describedby={
                        invalidField === "password" && bubbleMessage
                          ? "pip-error-bubble"
                          : undefined
                      }
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (invalidField === "password") setInvalidField(null);
                      }}
                      placeholder={isRegister ? "At least 8 characters" : ""}
                      className="min-h-11 w-full rounded-xl border border-border bg-background py-2 pr-12 pl-3.5 text-base font-normal text-foreground placeholder:text-muted-foreground/70 transition-colors duration-150 ease-out focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      className="absolute top-1/2 right-1 inline-flex h-10 w-10 -translate-y-1/2 touch-manipulation items-center justify-center rounded-lg text-muted-foreground transition duration-150 ease-out hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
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
                    disabled={submitting || isCoolingDown}
                    className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-medium text-on-primary shadow-xs transition-all duration-150 ease-out hover:-translate-y-0.5 hover:bg-secondary hover:shadow-sm enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                  >
                    {submitting && (
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                    )}
                    <span className="tabular-nums">
                      {isCoolingDown
                        ? `Wait ${formatCountdown(cooldownSeconds)}`
                        : submitting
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
                    className="inline-flex min-h-11 w-full touch-manipulation items-center justify-center gap-2 rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm font-medium text-foreground transition-all duration-150 ease-out hover:-translate-y-0.5 hover:border-primary/40 hover:bg-muted hover:shadow-sm active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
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
        </div>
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
