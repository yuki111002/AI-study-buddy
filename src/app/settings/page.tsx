"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  Check,
  Loader2,
  LogOut,
  ShieldCheck,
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
  const [saveNonce, setSaveNonce] = useState(0);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [theme, setTheme] = useState<ThemeId>("violet");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [settingPassword, setSettingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [signingOut, setSigningOut] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const [closingSignOut, setClosingSignOut] = useState(false);
  const signOutCloseTimerRef = useRef<number | null>(null);
  const cancelSignOutBtnRef = useRef<HTMLButtonElement | null>(null);

  const openSignOutModal = useCallback(() => {
    if (signOutCloseTimerRef.current !== null) {
      window.clearTimeout(signOutCloseTimerRef.current);
      signOutCloseTimerRef.current = null;
    }
    setClosingSignOut(false);
    setConfirmSignOutOpen(true);
  }, []);

  const closeSignOutModal = useCallback(() => {
    if (signingOut || !confirmSignOutOpen) return;
    setConfirmSignOutOpen(false);
    setClosingSignOut(true);
    if (signOutCloseTimerRef.current !== null) {
      window.clearTimeout(signOutCloseTimerRef.current);
    }
    signOutCloseTimerRef.current = window.setTimeout(() => {
      setClosingSignOut(false);
      signOutCloseTimerRef.current = null;
    }, 160);
  }, [confirmSignOutOpen, signingOut]);

  useEffect(() => {
    return () => {
      if (signOutCloseTimerRef.current !== null) {
        window.clearTimeout(signOutCloseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const saved = getStoredTheme();
    setTheme(saved);
    document.documentElement.dataset.theme = saved;
  }, []);

  useEffect(() => {
    if (!confirmSignOutOpen) return;
    cancelSignOutBtnRef.current?.focus();
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !signingOut) {
        closeSignOutModal();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [closeSignOutModal, confirmSignOutOpen, signingOut]);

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
    const previousSettings = settings;
    setSettings({ ...settings, ...patch });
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
        name: body.name ?? previousSettings.name,
        email: body.email ?? previousSettings.email,
        hasPassword: body.hasPassword ?? previousSettings.hasPassword,
        buddyCharacter:
          body.buddyCharacter ?? patch.buddyCharacter ?? previousSettings.buddyCharacter,
        buddyMode: body.buddyMode ?? patch.buddyMode ?? previousSettings.buddyMode,
        buddyLanguage:
          body.buddyLanguage ?? patch.buddyLanguage ?? previousSettings.buddyLanguage,
      });
      setSaveMessage("Preferences saved.");
      setSaveNonce((n) => n + 1);
    } catch (err) {
      setSettings(previousSettings);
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
      setClosingSignOut(false);
      router.push("/auth");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-background">
      <AppNav userName={settings?.name} userEmail={settings?.email} />

      <main className="mx-auto w-full max-w-[1600px] px-4 pt-5 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6 sm:pt-6 lg:px-10">
        <div className="mx-auto w-full max-w-4xl space-y-6">
          <div className="flex min-w-0 flex-col items-start gap-2">
            <Link
              href="/dashboard"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[8px] px-2 py-1 text-sm font-medium text-muted-foreground transition duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              Dashboard
            </Link>
            <div className="min-w-0 space-y-1">
              <h1 className="text-balance text-[28px] leading-[1.15] font-medium tracking-[-0.01em] text-foreground sm:text-[32px]">
                Settings
              </h1>
              <p className="max-w-[65ch] text-pretty text-sm leading-relaxed text-muted-foreground">
                Pick your study buddy, tone, language, color theme, and account preferences.
              </p>
            </div>
          </div>

          {loading && (
            <div role="status" aria-label="Loading settings" className="space-y-6">
              <span className="sr-only">Loading your settings...</span>
              <div className="rounded-[12px] border border-border bg-card p-5 sm:p-6">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="mt-2 h-4 w-72 max-w-full" />
                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="flex min-h-44 flex-col items-center rounded-[8px] border border-border bg-background p-4"
                    >
                      <Skeleton className="mb-3 h-20 w-20 shrink-0 rounded-full" />
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="mt-2 h-3 w-4/5" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="rounded-[12px] border border-border bg-card p-5 sm:p-6">
                <Skeleton className="h-5 w-40" />
                <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  {[0, 1].map((i) => (
                    <Skeleton key={i} className="h-28 w-full rounded-[8px]" />
                  ))}
                </div>
              </div>
              <div className="rounded-[12px] border border-border bg-card p-5 sm:p-6">
                <Skeleton className="h-5 w-36" />
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-[8px]" />
                  ))}
                </div>
              </div>
            </div>
          )}

          {loadError && !loading && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-4 rounded-[12px] border border-destructive/30 bg-destructive/10 p-5 text-sm font-medium text-destructive"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadSettings()}
                className="min-h-11 rounded-[8px] bg-destructive px-4 py-2 text-xs font-medium text-on-destructive transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer"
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
                style={{ "--stagger-index": 0 } as CSSProperties}
                className="animate-list-item rounded-[12px] border border-border bg-card p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2
                      id="settings-mascot-heading"
                      className="text-base font-semibold tracking-[-0.01em] text-foreground sm:text-lg"
                    >
                      Study buddy mascot
                    </h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      Choose who reacts to your quiz answers and coaches you through misses.
                    </p>
                  </div>
                  {saveMessage && (
                    <span
                      key={saveNonce}
                      role="status"
                      aria-live="polite"
                      className="animate-success-pulse-in inline-flex items-center gap-1.5 rounded-[6px] border border-success-border bg-success-surface px-2.5 py-1 text-xs font-medium text-success"
                    >
                      <Check className="animate-icon-swap h-3.5 w-3.5" aria-hidden="true" />
                      {saveMessage}
                    </span>
                  )}
                </div>

                {saveError && (
                  <p
                    role="alert"
                    className="animate-bubble-in mt-3 rounded-[8px] border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
                  >
                    {saveError}
                  </p>
                )}

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                        className={`relative flex min-h-44 touch-manipulation flex-col items-center rounded-[8px] border p-4 text-center transition duration-150 ease-out enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-70 ${
                          active
                            ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                            : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"
                        }`}
                      >
                        {active && (
                          <span className="animate-icon-swap absolute top-3 right-3 inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary text-on-primary">
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                        <div
                          className={`mb-3 flex h-20 w-20 shrink-0 items-center justify-center rounded-full p-1 ${
                            option.image
                              ? "bg-transparent ring-1 ring-border"
                              : "bg-card ring-1 ring-border"
                          }`}
                        >
                          {option.image ? (
                            <img
                              width={80}
                              height={80}
                              src={option.image}
                              alt={`${option.name} mascot preview`}
                              className="h-full w-full rounded-full bg-transparent object-cover"
                            />
                          ) : (
                            <StudySpiritSvg
                              mood="chill"
                              isSpeaking={false}
                              className="h-18 w-18 !drop-shadow-none"
                            />
                          )}
                        </div>
                        <span className="text-base font-medium text-foreground">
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
                style={{ "--stagger-index": 1 } as CSSProperties}
                className="animate-list-item rounded-[12px] border border-border bg-card p-5 sm:p-6"
              >
                <h2
                  id="settings-mode-heading"
                  className="text-base font-semibold tracking-[-0.01em] text-foreground sm:text-lg"
                >
                  Personality mode
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Control how quickly your buddy gets fired up and how dramatic their commentary gets.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                        className={`flex min-h-28 touch-manipulation flex-col items-start justify-between gap-2 rounded-[8px] border p-4 text-left transition duration-150 ease-out enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-70 ${
                          active
                            ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                            : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-base font-medium text-foreground">
                            {mode.title}
                          </span>
                          {active && (
                            <span className="animate-icon-swap inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                              <Check className="h-3 w-3" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-primary tabular-nums">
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
                style={{ "--stagger-index": 2 } as CSSProperties}
                className="animate-list-item rounded-[12px] border border-border bg-card p-5 sm:p-6"
              >
                <h2
                  id="settings-language-heading"
                  className="text-base font-semibold tracking-[-0.01em] text-foreground sm:text-lg"
                >
                  Buddy language
                </h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Choose whether your study buddy speaks in pure English or fluent Tagalog.
                </p>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                        className={`flex min-h-24 touch-manipulation flex-col items-start justify-between gap-1.5 rounded-[8px] border p-4 text-left transition duration-150 ease-out enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-70 ${
                          active
                            ? "border-primary bg-primary/10 ring-1 ring-primary/30"
                            : "border-border bg-background hover:border-primary/40 hover:bg-muted/60"
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-base font-medium text-foreground">
                            {lang.title}
                          </span>
                          {active && (
                            <span className="animate-icon-swap inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary">
                              <Check className="h-3 w-3" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-primary">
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
                style={{ "--stagger-index": 3 } as CSSProperties}
                className="animate-list-item rounded-[12px] border border-border bg-card p-5 sm:p-6"
              >
                <h2
                  id="settings-appearance-heading"
                  className="text-base font-semibold tracking-[-0.01em] text-foreground sm:text-lg"
                >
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
                        className={`flex min-h-12 touch-manipulation items-center justify-between gap-2 rounded-[8px] border px-3.5 py-2.5 text-sm font-medium transition duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer ${
                          active
                            ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary/30"
                            : "border-border bg-background text-foreground hover:bg-muted"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: item.swatch }}
                            aria-hidden="true"
                          />
                          <span>{item.label}</span>
                        </span>
                        {active && (
                          <Check
                            className="animate-icon-swap h-4 w-4 shrink-0 text-primary"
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
                style={{ "--stagger-index": 4 } as CSSProperties}
                className="animate-list-item rounded-[12px] border border-border bg-card p-5 sm:p-6"
              >
                <h2
                  id="settings-account-heading"
                  className="text-base font-semibold tracking-[-0.01em] text-foreground sm:text-lg"
                >
                  Account
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-[8px] border border-border bg-background p-4">
                    <p className="text-xs font-normal text-muted-foreground">
                      Name
                    </p>
                    <p className="mt-1 truncate text-base font-medium text-foreground">
                      {settings.name}
                    </p>
                  </div>
                  <div className="rounded-[8px] border border-border bg-background p-4">
                    <p className="text-xs font-normal text-muted-foreground">
                      Email
                    </p>
                    <p className="mt-1 truncate text-base font-medium text-foreground">
                      {settings.email}
                    </p>
                  </div>
                </div>

                {passwordSuccess && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="animate-success-pulse-in mt-4 flex items-center gap-2 rounded-[8px] border border-success-border bg-success-surface px-4 py-3 text-sm font-medium text-success"
                  >
                    <ShieldCheck className="animate-icon-swap h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{passwordSuccess}</span>
                  </div>
                )}

                {!settings.hasPassword ? (
                  <form
                    onSubmit={handleSetPassword}
                    className="mt-5 rounded-[8px] border border-border bg-background p-4 sm:p-5"
                  >
                    <h3 className="text-base font-medium text-foreground">
                      Set Local Password
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      You signed in with Google. Add a password (8+ characters) if you also want to sign in with email and password.
                    </p>

                    {passwordError && (
                      <p
                        role="alert"
                        className="animate-bubble-in mt-3 rounded-[8px] border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
                      >
                        {passwordError}
                      </p>
                    )}

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="new-local-password"
                          className="mb-1.5 block text-xs font-medium text-foreground"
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
                          className="min-h-11 w-full rounded-[8px] border border-border bg-card px-3 py-2 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="confirm-local-password"
                          className="mb-1.5 block text-xs font-medium text-foreground"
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
                          className="min-h-11 w-full rounded-[8px] border border-border bg-card px-3 py-2 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/25"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={settingPassword}
                      className="mt-4 inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-[8px] bg-primary px-4 py-2.5 text-sm font-medium text-on-primary transition duration-150 ease-out hover:bg-secondary enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
                    >
                      {settingPassword && (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      )}
                      {settingPassword ? "Saving..." : "Set Local Password"}
                    </button>
                  </form>
                ) : (
                  <div className="mt-4 inline-flex items-center gap-2 rounded-[8px] border border-border bg-muted/50 px-3.5 py-2 text-xs font-medium text-muted-foreground">
                    <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                    Local password sign-in is enabled for this account.
                  </div>
                )}

                <div className="mt-5 border-t border-border pt-5">
                  <button
                    type="button"
                    onClick={openSignOutModal}
                    disabled={signingOut}
                    className="inline-flex min-h-11 touch-manipulation items-center gap-2 rounded-[8px] border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm font-medium text-destructive transition duration-150 ease-out hover:bg-destructive/15 enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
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

      {(confirmSignOutOpen || closingSignOut) && (
        <div
          aria-hidden={confirmSignOutOpen ? undefined : true}
          inert={confirmSignOutOpen ? undefined : true}
          className={`fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs ${
            confirmSignOutOpen
              ? "animate-backdrop-in"
              : "animate-backdrop-out pointer-events-none"
          }`}
          onClick={closeSignOutModal}
        >
          <div
            role={confirmSignOutOpen ? "dialog" : undefined}
            aria-modal={confirmSignOutOpen ? true : undefined}
            aria-labelledby={confirmSignOutOpen ? "signout-modal-title" : undefined}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-sm origin-bottom rounded-[12px] border border-border bg-card p-6 shadow-lg sm:origin-bottom-left ${
              confirmSignOutOpen ? "animate-modal-in" : "animate-modal-out"
            }`}
          >
            <h2
              id="signout-modal-title"
              className="text-lg font-semibold tracking-[-0.01em] text-foreground"
            >
              Sign out of StudyBuddy?
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              You can sign back in anytime to access your saved decks and quiz history.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                ref={cancelSignOutBtnRef}
                type="button"
                disabled={signingOut}
                onClick={closeSignOutModal}
                className="inline-flex min-h-11 touch-manipulation items-center justify-center rounded-[8px] border border-border bg-background px-4 py-2 text-sm font-medium text-foreground transition duration-150 ease-out hover:bg-muted enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleLogout()}
                className="inline-flex min-h-11 touch-manipulation items-center justify-center gap-2 rounded-[8px] bg-destructive px-4 py-2 text-sm font-medium text-on-destructive transition duration-150 ease-out hover:opacity-90 enabled:active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring cursor-pointer disabled:opacity-60"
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
