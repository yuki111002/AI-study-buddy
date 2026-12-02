// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const pushMock = vi.fn();
const replaceMock = vi.fn();
const refreshMock = vi.fn();
const routerMock = {
  push: pushMock,
  replace: replaceMock,
  refresh: refreshMock,
};
let mockSearchParams = new URLSearchParams();
let mockPathname = "/create";

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
  useSearchParams: () => mockSearchParams,
  usePathname: () => mockPathname,
  useParams: () => ({ sessionId: "sess_1" }),
}));

const voiceMock = {
  speak: vi.fn(),
  stop: vi.fn(),
  isSpeaking: false,
  muted: false,
  toggleMute: vi.fn(),
  autoplayBlocked: false,
};

vi.mock("@/hooks/useBuddyVoice", () => ({
  useBuddyVoice: () => voiceMock,
  unlockBuddyAudio: vi.fn(),
}));

import CreateQuizPage from "@/app/create/page";
import AuthPage from "@/app/auth/page";
import DashboardPage from "@/app/dashboard/page";
import DecksPage from "@/app/decks/page";
import ResultsPage from "@/app/results/[sessionId]/page";
import QuizPage from "@/app/quiz/[sessionId]/page";
import SettingsPage from "@/app/settings/page";
import nextConfig from "../../next.config";

describe("Vibe-coded app resilience regressions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchParams = new URLSearchParams();
    mockPathname = "/create";
    window.sessionStorage.clear();
    Object.defineProperty(window.navigator, "onLine", {
      configurable: true,
      value: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("[Save is lost / Back wipes it] persists CreateQuizPage draft across unmount/remount and clears on success", async () => {
    const { unmount } = render(<CreateQuizPage />);

    fireEvent.change(screen.getByLabelText(/Topic Title/i), {
      target: { value: "Organic Chemistry" },
    });
    fireEvent.change(screen.getByLabelText(/Paste Study Notes/i), {
      target: { value: "Alkanes are saturated hydrocarbons with single bonds." },
    });

    // User refreshes or hits Back and returns
    unmount();
    render(<CreateQuizPage />);

    expect(screen.getByLabelText(/Topic Title/i)).toHaveValue(
      "Organic Chemistry"
    );
    expect(screen.getByLabelText(/Paste Study Notes/i)).toHaveValue(
      "Alkanes are saturated hydrocarbons with single bonds."
    );

    // Successful submit clears the draft
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ sessionId: "sess_new" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      })
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Generate 10-Question Quiz/i })
    );
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/quiz/sess_new");
    });
    expect(window.sessionStorage.getItem("studybuddy_create_draft")).toBeNull();
  });

  it("[Changed twice] blocks rapid double-submit on CreateQuizPage with synchronous lock", async () => {
    let resolveFetch!: (res: Response) => void;
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockReturnValue(
      new Promise<Response>((resolve) => {
        resolveFetch = resolve;
      })
    );

    render(<CreateQuizPage />);
    fireEvent.change(screen.getByLabelText(/Topic Title/i), {
      target: { value: "Biology" },
    });
    fireEvent.change(screen.getByLabelText(/Paste Study Notes/i), {
      target: { value: "DNA replicates semi-conservatively." },
    });

    const form = screen
      .getByRole("button", { name: /Generate 10-Question Quiz/i })
      .closest("form")!;

    // Fire two synchronous submits before React re-renders disabled state
    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(fetchSpy).toHaveBeenCalledTimes(1);

    resolveFetch(
      new Response(JSON.stringify({ sessionId: "sess_once" }), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      })
    );
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/quiz/sess_once");
    });
  });

  it("[Changed twice] blocks rapid double-tap on DashboardPage Retake button", async () => {
    mockPathname = "/dashboard";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: "u1", name: "Alex", email: "alex@example.com" },
            stats: {
              quizzesCompleted: 1,
              averageScore: 80,
              peakFrustrationSurvived: 20,
            },
            decks: [
              {
                id: "deck_1",
                title: "Physics",
                questionCount: 10,
                attemptCount: 1,
                hasSourceText: true,
                activeSession: null,
                createdAt: "2026-11-28T10:00:00Z",
              },
            ],
            recentSessions: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockReturnValue(new Promise(() => {}));

    render(<DashboardPage />);
    const retakeBtn = await screen.findByRole("button", { name: /Retake/i });

    // Double-click synchronously
    fireEvent.click(retakeBtn);
    fireEvent.click(retakeBtn);

    // 1 initial GET + only 1 POST
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("[Bad connection] AuthPage network failure shows error without counting toward 5-try lockout", async () => {
    mockPathname = "/auth";
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new TypeError("Failed to fetch")
    );

    render(<AuthPage />);
    fireEvent.change(screen.getByLabelText(/^email$/i), {
      target: { value: "student@example.com" },
    });
    fireEvent.change(screen.getByLabelText(/^password$/i), {
      target: { value: "StudyPass123!" },
    });
    await act(async () => {
      fireEvent.submit(
        screen.getByRole("button", { name: /^sign in$/i }).closest("form")!
      );
    });

    expect(screen.getByRole("alert")).toHaveTextContent(/connection|network/i);
    expect(screen.getByTestId("auth-try-meter")).toHaveAttribute(
      "data-tries",
      "0"
    );
  });

  it("[Bad connection] ResultsPage and QuizPage expose a Retry button when initial load fails", async () => {
    mockPathname = "/results/sess_1";
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("Network down"))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sessionId: "sess_1",
            deckId: "deck_1",
            deckTitle: "History",
            status: "completed",
            score: 9,
            wrongCount: 1,
            totalQuestions: 10,
            frustrationScore: 10,
            peakFrustration: 10,
            moodState: "chill",
            closingReaction: { mood: "happy", line: "Awesome!" },
            attempts: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const { unmount } = render(<ResultsPage />);
    const retryBtn = await screen.findByRole("button", { name: /^Retry$/i });
    fireEvent.click(retryBtn);
    await screen.findByText(/You scored 9\/10/i);
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    unmount();

    mockPathname = "/quiz/sess_1";
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(
      new TypeError("Network down")
    );
    render(<QuizPage />);
    expect(
      await screen.findByRole("button", { name: /^Retry$/i })
    ).toBeInTheDocument();
  });

  it("[Back wipes it] DecksPage preserves search filter across unmount/Back navigation", async () => {
    mockPathname = "/decks";
    const decksResponse = () =>
      new Response(
        JSON.stringify({
          user: { id: "u1", name: "Alex", email: "alex@example.com" },
          decks: [
            {
              id: "d1",
              title: "Cell Biology",
              questionCount: 10,
              attemptCount: 1,
              activeSession: null,
              createdAt: "2026-11-28T10:00:00Z",
            },
            {
              id: "d2",
              title: "World History",
              questionCount: 10,
              attemptCount: 1,
              activeSession: null,
              createdAt: "2026-11-27T10:00:00Z",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(decksResponse())
      .mockResolvedValueOnce(decksResponse());

    const { unmount } = render(<DecksPage />);
    await screen.findByText("Cell Biology");

    fireEvent.change(
      screen.getByRole("searchbox", { name: /filter saved decks/i }),
      { target: { value: "biology" } }
    );
    expect(screen.queryByText("World History")).not.toBeInTheDocument();

    // Navigate away and come Back
    unmount();
    render(<DecksPage />);
    await screen.findByText("Cell Biology");
    expect(
      screen.getByRole("searchbox", { name: /filter saved decks/i })
    ).toHaveValue("biology");
    expect(screen.queryByText("World History")).not.toBeInTheDocument();
  });

  it("[Long name] protects layout against extremely long user names & deck titles and caps AuthPage inputs", async () => {
    mockPathname = "/dashboard";
    const longName = "A".repeat(80);
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          user: { id: "u1", name: longName, email: `${"e".repeat(60)}@example.com` },
          stats: {
            quizzesCompleted: 0,
            averageScore: 0,
            peakFrustrationSurvived: 0,
          },
          decks: [],
          recentSessions: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const { unmount } = render(<DashboardPage />);
    const signedIn = await screen.findByText(new RegExp(longName));
    expect(signedIn.className).toMatch(/truncate|overflow-wrap:anywhere|break-words/);
    unmount();

    // SettingsPage Account cards have min-w-0 so truncate works in CSS grid
    mockPathname = "/settings";
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          name: longName,
          email: "long@example.com",
          hasPassword: true,
          buddyCharacter: "pip",
          buddyMode: "patient",
          buddyLanguage: "en",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );
    const { unmount: unmountSettings } = render(<SettingsPage />);
    const nameValue = await screen.findByText(longName);
    expect(nameValue.parentElement?.className).toContain("min-w-0");
    unmountSettings();

    // AuthPage register name input enforces maxLength=80
    mockPathname = "/auth";
    mockSearchParams = new URLSearchParams("mode=register");
    render(<AuthPage />);
    expect(screen.getByLabelText(/^name$/i)).toHaveAttribute("maxlength", "80");
  });

  it("[Big text, Dark mode, Rotate, Script] includes OS text-scale, color-scheme, Tailwind dark custom-variant, landscape rotation rules, and security headers", async () => {
    const layoutSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/layout.tsx"),
      "utf8"
    );
    const cssSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/globals.css"),
      "utf8"
    );

    expect(layoutSource).toContain('name="text-scale"');
    expect(layoutSource).toContain('name="color-scheme"');
    expect(layoutSource).toContain("prefers-color-scheme: dark");

    expect(cssSource).toContain("@custom-variant dark");
    expect(cssSource).toContain("max-height: 500px");
    expect(cssSource).toContain("orientation: landscape");

    expect(typeof nextConfig.headers).toBe("function");
    const headerRules = await nextConfig.headers!();
    const headerKeys = headerRules.flatMap((r) =>
      r.headers.map((h) => h.key.toLowerCase())
    );
    expect(headerKeys).toContain("x-content-type-options");
    expect(headerKeys).toContain("x-frame-options");
    expect(headerKeys).toContain("referrer-policy");
  });

  it("[Script in name] sanitizes ?error= query param on AuthPage", () => {
    mockPathname = "/auth";
    mockSearchParams = new URLSearchParams(
      "error=<script>alert(1)</script>Sign-in+cancelled"
    );
    render(<AuthPage />);
    const alert = screen.getByRole("alert");
    expect(alert.textContent).toContain("Sign-in cancelled");
    expect(alert.textContent).not.toContain("<script>");
    expect(alert.textContent).not.toContain("alert(1)");
  });
});
