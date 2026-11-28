"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Check,
  Flame,
  HeartHandshake,
  KeyRound,
  Languages,
  Loader2,
  LogOut,
  Palette,
  ShieldCheck,
  Sparkles,
  UserCircle2,
} from "lucide-react";
import { AppNav } from "@/components/AppNav";
import { StudySpiritSvg } from "@/components/CornerBuddy";
import { Skeleton } from "@/components/Skeleton";
import type { BuddyCharacter, BuddyLanguage, BuddyMode } from "@/lib/frustration";
import { THEMES, applyTheme, getStoredTheme, type ThemeId } from "@/lib/theme";

interface SettingsData {
  name: string;
  email: string;
  hasPassword: boolean;
  buddyCharacter: BuddyCharacter;
  buddyMode: BuddyMode;
  buddyLanguage: BuddyLanguage;
}

const MASCOT_OPTIONS: Array<{
  id: BuddyCharacter;
  name: string;
  tagline: string;
  image?: string;
}> = [
  {
    id: "pip",
    name: "Pip",
    tagline: "Playful study spirit who cheers you on and sweats when you miss.",
  },
  {
    id: "nanay",
    name: "Nanay",
    tagline: "Warm mother mentor — calm guidance or dramatic broom-waving comedy.",
    image: "/mascots/nanay/nanay-default.webp",
  },
  {
    id: "tatay",
    name: "Tatay",
    tagline: "Steady father mentor — patient coaching or classic leather-belt comedy.",
    image: "/mascots/tatay/tatay-default.webp",
  },
];

const MODE_OPTIONS: Array<{
  id: BuddyMode;
  title: string;
  subtitle: string;
  detail: string;
}> = [
  {
    id: "patient",
    title: "Patient (Relaxed)",
    subtitle: "Gentle pacing · +10 frustration on misses",
    detail: "Calm, encouraging explanations that walk you through every answer.",
  },
  {
    id: "extreme",
    title: "Extreme (Unfiltered Comedy)",
    subtitle: "Fast escalation · +25 frustration on misses",
    detail: "Dramatic, playful comedy energy — always classroom-safe with full explanations.",
  },
];

const LANGUAGE_OPTIONS: Array<{
  id: BuddyLanguage;
  title: string;
  subtitle: string;
  detail: string;
}> = [
  {
    id: "en",
    title: "English",
    subtitle: "Pure English commentary & voice",
    detail: "Natural English reactions paired with English neural voices.",
  },
  {
    id: "tl",
    title: "Tagalog",
    subtitle: "Fluent Tagalog commentary & voice",
    detail: "Pure, natural Tagalog reactions paired with Filipino neural voices.",
  },
];

export default function SettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [savingField, setSavingField] = useState<
    "character" | "mode" | "language" | null
  >(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeId>("violet");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [settingPassword, setSettingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [signingOut, setSigningOut] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);

  useEffect(() => {
    const saved = getStoredTheme();
    setTheme(saved);
    document.documentElement.dataset.theme = saved;
  }, []);

  useEffect(() => {
    if (!confirmSignOutOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !signingOut) {
        setConfirmSignOutOpen(false);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [confirmSignOutOpen, signingOut]);

  async function loadSettings() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/settings", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Unable to load your settings.");
      }
      setSettings((await res.json()) as SettingsData);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Failed to load settings."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadSettings();
  }, []);

  async function updateBuddySetting(
    patch: {
      buddyCharacter?: BuddyCharacter;
      buddyMode?: BuddyMode;
      buddyLanguage?: BuddyLanguage;
    },
    field: "character" | "mode" | "language"
  ) {
    if (!settings || savingField) return;
    setSavingField(field);
    setSaveError(null);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<SettingsData> & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? "Could not save your preference.");
      }
      setSettings({
        name: body.name ?? settings.name,
        email: body.email ?? settings.email,
        hasPassword: body.hasPassword ?? settings.hasPassword,
        buddyCharacter: body.buddyCharacter ?? settings.buddyCharacter,
        buddyMode: body.buddyMode ?? settings.buddyMode,
        buddyLanguage: body.buddyLanguage ?? settings.buddyLanguage,
      });
      setSaveMessage("Preferences saved.");
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Could not save your preference."
      );
    } finally {
      setSavingField(null);
    }
  }

  function handleSelectTheme(next: ThemeId) {
    setTheme(next);
    applyTheme(next);
  }

  async function handleSetPassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (password.length < 8) {
      setPasswordError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }

    setSettingPassword(true);
    try {
      const res = await fetch("/api/auth/set-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        hasPassword?: boolean;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(body.error ?? "Could not set local password.");
      }
      setPassword("");
      setConfirmPassword("");
      setSettings((prev) => (prev ? { ...prev, hasPassword: true } : prev));
      setPasswordSuccess("Local password saved. You can now sign in with email and password.");
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Could not set local password."
      );
    } finally {
      setSettingPassword(false);
    }
  }

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setConfirmSignOutOpen(false);
      router.push("/auth");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav userName={settings?.name} userEmail={settings?.email} />

      <main className="mx-auto w-full max-w-[1600px] px-4 pt-4 pb-12 sm:px-6 sm:pt-6 lg:px-10">
        <div className="mx-auto w-full max-w-4xl space-y-6">
          <div className="flex min-w-0 flex-col items-start gap-2">
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-1 text-sm font-semibold text-primary transition hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              Back to Dashboard
            </Link>
            <div className="min-w-0 space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Settings
              </h1>
              <p className="text-sm text-muted-foreground">
                Pick your study buddy, dial in their personality, choose your color scheme, and manage your account.
              </p>
            </div>
          </div>

          {loading && (
            <div role="status" aria-label="Loading settings" className="space-y-6">
              <span className="sr-only">Loading your settings...</span>
              <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="mt-2 h-4 w-72 max-w-full" />
                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="flex flex-col items-center rounded-2xl border border-border bg-background p-4"
                    >
                      <Skeleton className="mb-3 h-20 w-20 rounded-full" />
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="mt-2 h-3 w-4/5" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <Skeleton className="h-5 w-40" />
                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {[0, 1].map((i) => (
                    <Skeleton key={i} className="h-28 w-full rounded-2xl" />
                  ))}
                </div>
              </div>
              <div className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <Skeleton className="h-5 w-36" />
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-2xl" />
                  ))}
                </div>
              </div>
            </div>
          )}

          {loadError && !loading && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-destructive/30 bg-destructive/10 p-5 text-sm font-semibold text-destructive"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadSettings()}
                className="min-h-11 rounded-xl bg-destructive px-4 py-2 text-xs font-bold text-on-destructive cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {settings && !loading && (
            <div className="space-y-6">
              {/* Study Buddy Mascot */}
              <section
                aria-labelledby="settings-mascot-heading"
                className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2
                      id="settings-mascot-heading"
                      className="flex items-center gap-2 text-lg font-bold text-foreground"
                    >
                      <Sparkles className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                      Study Buddy Mascot
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      Choose who reacts to your quiz answers and coaches you through misses.
                    </p>
                  </div>
                  {saveMessage && (
                    <span
                      role="status"
                      aria-live="polite"
                      className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {saveMessage}
                    </span>
                  )}
                </div>

                {saveError && (
                  <p
                    role="alert"
                    className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-semibold text-destructive"
                  >
                    {saveError}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  {MASCOT_OPTIONS.map((option) => {
                    const active = settings.buddyCharacter === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        aria-pressed={active}
                        disabled={savingField !== null}
                        onClick={() =>
                          void updateBuddySetting(
                            { buddyCharacter: option.id },
                            "character"
                          )
                        }
                        className={`relative flex min-h-44 touch-manipulation flex-col items-center rounded-2xl border-2 p-4 text-center transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-70 ${
                          active
                            ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                            : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"
                        }`}
                      >
                        {active && (
                          <span className="absolute top-3 right-3 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary text-on-primary">
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        )}
                        <div
                          className={`mb-3 flex h-20 w-20 items-center justify-center rounded-full p-1 ${
                            option.image
                              ? "bg-transparent ring-2 ring-primary/25"
                              : "bg-card shadow-xs ring-1 ring-border"
                          }`}
                        >
                          {option.image ? (
                            <img
                              src={option.image}
                              alt={`${option.name} mascot preview`}
                              className="h-full w-full rounded-full bg-transparent object-cover"
                            />
                          ) : (
                            <StudySpiritSvg
                              mood="chill"
                              isSpeaking={false}
                              className="h-18 w-18"
                            />
                          )}
                        </div>
                        <span className="text-base font-bold text-foreground">
                          {option.name}
                        </span>
                        <span className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {option.tagline}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Personality Mode */}
              <section
                aria-labelledby="settings-mode-heading"
                className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6"
              >
                <h2
                  id="settings-mode-heading"
                  className="flex items-center gap-2 text-lg font-bold text-foreground"
                >
                  <Flame className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  Personality Mode
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Control how quickly your buddy gets fired up and how dramatic their commentary gets.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {MODE_OPTIONS.map((mode) => {
                    const active = settings.buddyMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        aria-pressed={active}
                        disabled={savingField !== null}
                        onClick={() =>
                          void updateBuddySetting({ buddyMode: mode.id }, "mode")
                        }
                        className={`flex min-h-28 touch-manipulation flex-col items-start justify-between gap-2 rounded-2xl border-2 p-4 text-left transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-70 ${
                          active
                            ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                            : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 text-base font-bold text-foreground">
                            {mode.id === "patient" ? (
                              <HeartHandshake
                                className="h-4 w-4 shrink-0 text-primary"
                                aria-hidden="true"
                              />
                            ) : (
                              <Flame
                                className="h-4 w-4 shrink-0 text-rose-600"
                                aria-hidden="true"
                              />
                            )}
                            {mode.title}
                          </span>
                          {active && (
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-primary">
                          {mode.subtitle}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {mode.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Buddy Language */}
              <section
                aria-labelledby="settings-language-heading"
                className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6"
              >
                <h2
                  id="settings-language-heading"
                  className="flex items-center gap-2 text-lg font-bold text-foreground"
                >
                  <Languages className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  Buddy Language
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Choose whether your study buddy speaks in pure English or fluent Tagalog.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {LANGUAGE_OPTIONS.map((lang) => {
                    const active = settings.buddyLanguage === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        aria-pressed={active}
                        disabled={savingField !== null}
                        onClick={() =>
                          void updateBuddySetting(
                            { buddyLanguage: lang.id },
                            "language"
                          )
                        }
                        className={`flex min-h-24 touch-manipulation flex-col items-start justify-between gap-1.5 rounded-2xl border-2 p-4 text-left transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-70 ${
                          active
                            ? "border-primary bg-primary/10 ring-2 ring-primary/20"
                            : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-base font-bold text-foreground">
                            {lang.title}
                          </span>
                          {active && (
                            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-primary">
                          {lang.subtitle}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {lang.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Appearance */}
              <section
                aria-labelledby="settings-appearance-heading"
                className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6"
              >
                <h2
                  id="settings-appearance-heading"
                  className="flex items-center gap-2 text-lg font-bold text-foreground"
                >
                  <Palette className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  Appearance
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Switch color schemes instantly on this device.
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {THEMES.map((item) => {
                    const active = theme === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectTheme(item.id)}
                        className={`flex min-h-12 touch-manipulation items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer ${
                          active
                            ? "border-primary bg-primary/10 text-foreground ring-2 ring-primary/20"
                            : "border-border bg-background text-foreground hover:bg-muted"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className="inline-block h-4 w-4 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: item.swatch }}
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                        </span>
                        {active && (
                          <Check
                            className="h-4 w-4 shrink-0 text-primary"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Account */}
              <section
                aria-labelledby="settings-account-heading"
                className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6"
              >
                <h2
                  id="settings-account-heading"
                  className="flex items-center gap-2 text-lg font-bold text-foreground"
                >
                  <UserCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                  Account
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-border bg-background p-4">
                    <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                      Name
                    </p>
                    <p className="mt-1 truncate text-base font-bold text-foreground">
                      {settings.name}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-border bg-background p-4">
                    <p className="text-xs font-bold tracking-wide text-muted-foreground uppercase">
                      Email
                    </p>
                    <p className="mt-1 truncate text-base font-bold text-foreground">
                      {settings.email}
                    </p>
                  </div>
                </div>

                {passwordSuccess && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mt-4 flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                {!settings.hasPassword ? (
                  <form
                    onSubmit={handleSetPassword}
                    className="mt-5 rounded-2xl border border-border bg-background p-4 sm:p-5"
                  >
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                      <h3 className="text-base font-bold text-foreground">
                        Set Local Password
                      </h3>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      You signed in with Google. Add a password (8+ characters) if you also want to sign in with email and password.
                    </p>

                    {passwordError && (
                      <p
                        role="alert"
                        className="mt-3 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-semibold text-destructive"
                      >
                        {passwordError}
                      </p>
                    )}

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="new-local-password"
                          className="mb-1.5 block text-xs font-bold text-foreground"
                        >
                          New Password
                        </label>
                        <input
                          id="new-local-password"
                          type="password"
                          autoComplete="new-password"
                          minLength={8}
                          maxLength={128}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="At least 8 characters"
                          className="min-h-11 w-full rounded-xl border border-border bg-card px-3.5 py-2 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="confirm-local-password"
                          className="mb-1.5 block text-xs font-bold text-foreground"
                        >
                          Confirm Password
                        </label>
                        <input
                          id="confirm-local-password"
                          type="password"
                          autoComplete="new-password"
                          minLength={8}
                          maxLength={128}
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="min-h-11 w-full rounded-xl border border-border bg-card px-3.5 py-2 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={settingPassword}
                      className="mt-4 inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-on-primary shadow-sm transition hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
                    >
                      {settingPassword && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      {settingPassword ? "Saving..." : "Set Local Password"}
                    </button>
                  </form>
                ) : (
                  <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-border bg-muted/60 px-3.5 py-2 text-xs font-semibold text-muted-foreground">
                    <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                    Local password sign-in is enabled for this account.
                  </div>
                )}

                <div className="mt-5 border-t border-border pt-5">
                  <button
                    type="button"
                    onClick={() => setConfirmSignOutOpen(true)}
                    disabled={signingOut}
                    className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm font-bold text-destructive transition-all duration-200 hover:bg-destructive/15 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    <span>Sign out</span>
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>

      {confirmSignOutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!signingOut) setConfirmSignOutOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="signout-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-2xl"
          >
            <h2
              id="signout-modal-title"
              className="text-lg font-bold text-foreground"
            >
              Sign out of StudyBuddy?
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              You can sign back in anytime to access your saved decks and quiz history.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={signingOut}
                onClick={() => setConfirmSignOutOpen(false)}
                className="inline-flex min-h-11 touch-manipulation items-center justify-center rounded-xl border border-border bg-background px-4 py-2 text-sm font-bold text-foreground transition-all duration-200 hover:bg-muted active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleLogout()}
                className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-xl bg-destructive px-4 py-2 text-sm font-bold text-on-destructive shadow-sm transition-all duration-200 hover:opacity-90 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
              >
                {signingOut && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>{signingOut ? "Signing out..." : "Sign out"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
