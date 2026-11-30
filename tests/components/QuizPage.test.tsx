// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import QuizPage from "@/app/quiz/[sessionId]/page";

const pushMock = vi.fn();
const replaceMock = vi.fn();
const routerMock = { push: pushMock, replace: replaceMock };
const speakMock = vi.fn();
const stopMock = vi.fn();
const toggleMuteMock = vi.fn();
const unlockAudioMock = vi.fn();
const voiceMock = {
  speak: speakMock,
  stop: stopMock,
  isSpeaking: false,
  muted: false,
  toggleMute: toggleMuteMock,
  autoplayBlocked: false,
};

vi.mock("next/navigation", () => ({
  useParams: () => ({ sessionId: "sess_1" }),
  useRouter: () => routerMock,
  usePathname: () => "/quiz/sess_1",
}));

vi.mock("@/hooks/useBuddyVoice", () => ({
  useBuddyVoice: () => voiceMock,
  unlockBuddyAudio: () => unlockAudioMock(),
}));

const INITIAL_QUIZ_RESPONSE = {
  session: {
    id: "sess_1",
    deckId: "deck_1",
    currentIndex: 0,
    frustrationScore: 0,
    peakFrustration: 0,
    moodState: "chill",
    wrongCount: 0,
    score: 0,
    status: "in_progress",
  },
  deckTitle: "El Filibusterismo",
  totalQuestions: 10,
  currentQuestion: {
    id: "q_1",
    orderIndex: 0,
    prompt: "Where was El Filibusterismo published?",
    options: ["Madrid", "Ghent", "Manila", "Paris"],
  },
};

describe("QuizPage fast feedback & instant next question", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("highlights clicked option immediately, distinguishes wrong vs correct after grading, and advances to next question without refetching", async () => {
    let resolveAnswer!: (res: Response) => void;
    const answerPromise = new Promise<Response>((resolve) => {
      resolveAnswer = resolve;
    });

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(INITIAL_QUIZ_RESPONSE), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockReturnValueOnce(answerPromise);

    render(<QuizPage />);

    const madridBtn = await screen.findByRole("button", { name: /Madrid/i });
    const ghentBtn = screen.getByRole("button", { name: /Ghent/i });

    // Click wrong answer (Madrid) — unlocks mobile audio synchronously and highlights immediately while in flight
    unlockAudioMock.mockClear();
    fireEvent.click(madridBtn);
    expect(unlockAudioMock).toHaveBeenCalledTimes(1);
    expect(madridBtn).toHaveAttribute("data-state", "checking");
    const optionSpinner = madridBtn.querySelector("svg");
    expect(optionSpinner).toBeInTheDocument();
    expect(optionSpinner?.getAttribute("class")).toContain("animate-spin");
    expect(optionSpinner?.getAttribute("class")).not.toContain("animate-icon-swap");
    expect(screen.getByText(/Pip is checking your answer/i)).toBeInTheDocument();

    // Resolve grading with nextQuestion bundled
    resolveAnswer(
      new Response(
        JSON.stringify({
          isCorrect: false,
          correctIndex: 1,
          explanation: "El Filibusterismo was published in Ghent in 1891.",
          buddyLine: "Not Madrid—Rizal printed it in Ghent!",
          frustrationScore: 20,
          peakFrustration: 20,
          moodState: "annoyed",
          visualMood: "annoyed",
          score: 0,
          wrongCount: 1,
          currentIndex: 1,
          isCompleted: false,
          nextQuestion: {
            id: "q_2",
            orderIndex: 1,
            prompt: "Who is the wealthy jeweler in the novel?",
            options: ["Basilio", "Simoun", "Isagani", "Padre Damaso"],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    await waitFor(() => {
      expect(madridBtn).toHaveAttribute("data-state", "wrong");
      expect(ghentBtn).toHaveAttribute("data-state", "correct-answer");
    });
    expect(madridBtn.className).toContain("animate-error-shake");
    expect(screen.getByLabelText("Wrong answer")).toBeInTheDocument();
    expect(screen.getByLabelText("Correct answer")).toBeInTheDocument();

    // "Your answer" and "Correct" text badges are hidden on mobile (<sm) and shown on sm+
    const yourAnswerBadge = screen.getByText("Your answer");
    const correctBadge = screen.getByText("Correct");
    expect(yourAnswerBadge.className).toContain("hidden");
    expect(yourAnswerBadge.className).toContain("sm:inline-flex");
    expect(correctBadge.className).toContain("hidden");
    expect(correctBadge.className).toContain("sm:inline-flex");

    // Reaction appears only once (inside Pip's speech bubble), not duplicated under the options
    expect(
      screen.getAllByText("Not Madrid—Rizal printed it in Ghent!")
    ).toHaveLength(1);
    expect(
      screen.queryByText("El Filibusterismo was published in Ghent in 1891.")
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Not quite!/i)).toBeInTheDocument();
    expect(screen.queryByText(/Frustration \+20/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/frustration meter/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/20%/)).not.toBeInTheDocument();
    const promptEl = screen.getByText("Where was El Filibusterismo published?");
    expect(promptEl.className).toContain("text-left");
    expect(promptEl.className).toContain("max-w-[65ch]");
    expect(promptEl.className).not.toContain("text-justify");

    // Click Next Question — transitions immediately, clears Pip's speech bubble, stops voice, and keeps Pip's mood
    fireEvent.click(screen.getByRole("button", { name: /Next Question/i }));

    expect(
      screen.getByText("Who is the wealthy jeweler in the novel?")
    ).toBeInTheDocument();
    expect(screen.getByText("Question 2 of 10")).toBeInTheDocument();
    expect(stopMock).toHaveBeenCalled();
    expect(
      screen.queryByText("Not Madrid—Rizal printed it in Ghent!")
    ).not.toBeInTheDocument();
    expect(screen.getByTestId("corner-buddy-svg")).toHaveAttribute(
      "data-mood",
      "annoyed"
    );
    expect(fetchMock).toHaveBeenCalledTimes(2); // 1 initial GET + 1 POST answer, ZERO refetch
  });

  it("marks selected correct option with green correct state and check icon", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(INITIAL_QUIZ_RESPONSE), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            isCorrect: true,
            correctIndex: 1,
            explanation: "Published in Ghent in 1891.",
            buddyLine: "Clean hit!",
            frustrationScore: 0,
            peakFrustration: 0,
            moodState: "chill",
            visualMood: "happy",
            score: 1,
            wrongCount: 0,
            currentIndex: 1,
            isCompleted: false,
            nextQuestion: {
              id: "q_2",
              orderIndex: 1,
              prompt: "Next prompt",
              options: ["A", "B", "C", "D"],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<QuizPage />);
    const ghentBtn = await screen.findByRole("button", { name: /Ghent/i });
    fireEvent.click(ghentBtn);

    await waitFor(() => {
      expect(ghentBtn).toHaveAttribute("data-state", "correct");
    });
    expect(screen.getByLabelText("Correct answer")).toBeInTheDocument();
    expect(screen.queryByLabelText("Wrong answer")).not.toBeInTheDocument();
  });

  it("opens Leave Quiz confirmation modal when clicking top-bar nav links or Exit Quiz during an active quiz", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(INITIAL_QUIZ_RESPONSE), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );

    render(<QuizPage />);
    await screen.findByText("Where was El Filibusterismo published?");

    // Clicking Settings nav link opens Leave Quiz modal portaled to document.body and locks scroll
    fireEvent.click(screen.getByRole("link", { name: /Settings/i }));
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent(/Leave Quiz\?/i);
    expect(dialog).toHaveTextContent(
      /Your progress \(Question 1 of 10\) is saved as a draft\. You can continue anytime from your Saved Study Decks\./i
    );
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe("hidden");
    expect(pushMock).not.toHaveBeenCalled();

    // Stay in Quiz closes modal and restores body scroll
    fireEvent.click(screen.getByRole("button", { name: /Stay in Quiz/i }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");

    // Exit Quiz button opens modal targeting /dashboard and Escape dismisses it
    fireEvent.click(screen.getByRole("button", { name: /Exit Quiz/i }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");

    // Backdrop click dismisses modal and restores body scroll
    fireEvent.click(screen.getByRole("button", { name: /Exit Quiz/i }));
    const backdropDialog = screen.getByRole("dialog");
    fireEvent.click(backdropDialog.parentElement!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe("");

    // Clicking Settings and confirming Save Draft & Exit stops voice and navigates to /settings
    fireEvent.click(screen.getByRole("link", { name: /Settings/i }));
    fireEvent.click(screen.getByRole("button", { name: /Save Draft & Exit/i }));
    expect(stopMock).toHaveBeenCalled();
    expect(pushMock).toHaveBeenCalledWith("/settings");
  });

  it("unlocks mobile audio inside the See Final Results click before navigating to /results", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(INITIAL_QUIZ_RESPONSE), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            isCorrect: true,
            correctIndex: 1,
            explanation: "Published in Ghent in 1891.",
            buddyLine: "Great job!",
            frustrationScore: 0,
            peakFrustration: 0,
            moodState: "chill",
            visualMood: "happy",
            score: 10,
            wrongCount: 0,
            currentIndex: 10,
            isCompleted: true,
            nextQuestion: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<QuizPage />);
    const ghentBtn = await screen.findByRole("button", { name: /Ghent/i });
    fireEvent.click(ghentBtn);

    const resultsBtn = await screen.findByRole("button", {
      name: /See Final Results/i,
    });
    unlockAudioMock.mockClear();
    fireEvent.click(resultsBtn);

    expect(unlockAudioMock).toHaveBeenCalledTimes(1);
    expect(pushMock).toHaveBeenCalledWith("/results/sess_1");
  });

  it("staggers options by 30ms index, uses 0.97 press feedback, pulses once on correct answer, and plays modal exit animation on dismiss", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(INITIAL_QUIZ_RESPONSE), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            isCorrect: true,
            correctIndex: 1,
            explanation: "Published in Ghent in 1891.",
            buddyLine: "Clean hit!",
            frustrationScore: 0,
            peakFrustration: 0,
            moodState: "chill",
            visualMood: "happy",
            score: 1,
            wrongCount: 0,
            currentIndex: 1,
            isCompleted: false,
            nextQuestion: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const { container } = render(<QuizPage />);
    const madridBtn = await screen.findByRole("button", { name: /Madrid/i });
    const ghentBtn = screen.getByRole("button", { name: /Ghent/i });

    expect(madridBtn.className).toContain("animate-list-item");
    expect(madridBtn.style.getPropertyValue("--stagger-index")).toBe("0");
    expect(ghentBtn.style.getPropertyValue("--stagger-index")).toBe("1");
    expect(ghentBtn.className).toContain("active:scale-[0.97]");
    expect(ghentBtn.className).toContain("duration-150");

    // Open Leave Quiz modal from Exit Quiz button -> portaled to document.body, origin-top-right, safe default focus on Stay in Quiz, inert exit on dismiss
    fireEvent.click(screen.getByRole("button", { name: /Exit Quiz/i }));
    const dialog = screen.getByRole("dialog");
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(dialog.className).toContain("origin-top-right");
    const stayBtn = screen.getByRole("button", { name: /Stay in Quiz/i });
    expect(document.activeElement).toBe(stayBtn);
    fireEvent.click(stayBtn);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const exitingCard = document.body.querySelector(".animate-modal-out");
    expect(exitingCard).toBeInTheDocument();
    expect(exitingCard?.parentElement).toHaveAttribute("inert");

    // Correct answer triggers single success pulse + icon swap
    fireEvent.click(ghentBtn);
    await waitFor(() => {
      expect(ghentBtn).toHaveAttribute("data-state", "correct");
    });
    expect(ghentBtn.className).toContain("bg-success-surface");
    expect(ghentBtn.className).toContain("animate-success-pulse");
    expect(screen.getByLabelText("Correct answer").getAttribute("class")).toContain(
      "animate-icon-swap"
    );
  });

  it("auto-scrolls to CornerBuddy on phone (<768px) after answering and back to top on Next Question, without scrolling on tablet/desktop", async () => {
    const scrollIntoViewMock = vi.fn();
    const scrollToMock = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoViewMock,
    });
    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: scrollToMock,
    });

    const makeAnswerResponse = () =>
      new Response(
        JSON.stringify({
          isCorrect: true,
          correctIndex: 1,
          explanation: "Published in Ghent in 1891.",
          buddyLine: "Clean hit!",
          frustrationScore: 0,
          peakFrustration: 0,
          moodState: "chill",
          visualMood: "happy",
          score: 1,
          wrongCount: 0,
          currentIndex: 1,
          isCompleted: false,
          nextQuestion: {
            id: "q_2",
            orderIndex: 1,
            prompt: "Who is the wealthy jeweler in the novel?",
            options: ["Basilio", "Simoun", "Isagani", "Padre Damaso"],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );

    // 1. Phone viewport (<768px) -> auto-scrolls to CornerBuddy on feedback and back to top on Next Question
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: query === "(max-width: 767px)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(INITIAL_QUIZ_RESPONSE), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(makeAnswerResponse());

    const { unmount } = render(<QuizPage />);
    const ghentBtn = await screen.findByRole("button", { name: /Ghent/i });
    fireEvent.click(ghentBtn);

    await waitFor(() => {
      expect(scrollIntoViewMock).toHaveBeenCalledWith({
        behavior: "smooth",
        block: "center",
      });
    });

    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((cb) => {
        cb(0);
        return 1;
      });
    document.documentElement.scrollTop = 420;

    fireEvent.click(screen.getByRole("button", { name: /Next Question/i }));
    expect(rafSpy).toHaveBeenCalled();
    expect(scrollToMock).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
    expect(document.documentElement.scrollTop).toBe(0);
    unmount();

    // 2. Tablet / desktop viewport (>=768px) -> NO auto-scroll
    scrollIntoViewMock.mockClear();
    scrollToMock.mockClear();
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(INITIAL_QUIZ_RESPONSE), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(makeAnswerResponse());

    render(<QuizPage />);
    const ghentDesktopBtn = await screen.findByRole("button", { name: /Ghent/i });
    fireEvent.click(ghentDesktopBtn);

    await waitFor(() => {
      expect(ghentDesktopBtn).toHaveAttribute("data-state", "correct");
    });
    expect(scrollIntoViewMock).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /Next Question/i }));
    expect(scrollToMock).not.toHaveBeenCalled();
  });

  it("uses instant auto-scroll instead of smooth scrolling on phone when prefers-reduced-motion is enabled", async () => {
    const scrollIntoViewMock = vi.fn();
    const scrollToMock = vi.fn();
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: scrollIntoViewMock,
    });
    Object.defineProperty(window, "scrollTo", {
      configurable: true,
      value: scrollToMock,
    });
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches:
          query === "(max-width: 767px)" ||
          query === "(prefers-reduced-motion: reduce)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });

    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(INITIAL_QUIZ_RESPONSE), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            isCorrect: true,
            correctIndex: 1,
            explanation: "Published in Ghent in 1891.",
            buddyLine: "Clean hit!",
            frustrationScore: 0,
            peakFrustration: 0,
            moodState: "chill",
            visualMood: "happy",
            score: 1,
            wrongCount: 0,
            currentIndex: 1,
            isCompleted: false,
            nextQuestion: {
              id: "q_2",
              orderIndex: 1,
              prompt: "Next prompt",
              options: ["A", "B", "C", "D"],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    render(<QuizPage />);
    const ghentBtn = await screen.findByRole("button", { name: /Ghent/i });
    fireEvent.click(ghentBtn);

    await waitFor(() => {
      expect(scrollIntoViewMock).toHaveBeenCalledWith({
        behavior: "auto",
        block: "center",
      });
    });

    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0);
      return 1;
    });
    fireEvent.click(screen.getByRole("button", { name: /Next Question/i }));
    expect(scrollToMock).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
  });

  it("renders a neutral circular shimmer skeleton instead of Pip while quiz session is loading, then reveals the loaded buddy", async () => {
    let resolveQuiz!: (res: Response) => void;
    const quizPromise = new Promise<Response>((resolve) => {
      resolveQuiz = resolve;
    });

    vi.spyOn(globalThis, "fetch").mockReturnValueOnce(quizPromise);

    render(<QuizPage />);

    // While loading, Pip's SVG must NOT be shown; a neutral circular shimmer skeleton + speech bubble lines must render
    expect(screen.queryByTestId("corner-buddy-svg")).not.toBeInTheDocument();
    expect(screen.queryByTestId("corner-buddy-image")).not.toBeInTheDocument();

    const buddyLoadingAside = screen.getByLabelText("Loading study buddy");
    const buddySkeletons = buddyLoadingAside.querySelectorAll(
      '[data-testid="skeleton"]'
    );
    expect(buddySkeletons.length).toBeGreaterThanOrEqual(3);

    const avatarSkeleton = Array.from(buddySkeletons).find((el) =>
      el.className.includes("rounded-full") &&
      el.className.includes("h-[108px]") &&
      el.className.includes("w-[108px]")
    );
    expect(avatarSkeleton).toBeTruthy();
    expect(avatarSkeleton?.className).toContain("skeleton-shimmer");
    expect(avatarSkeleton?.className).not.toContain("rounded-xl");

    // Once session loads with Nanay, skeleton disappears and Nanay renders directly without flashing Pip
    resolveQuiz(
      new Response(
        JSON.stringify({
          ...INITIAL_QUIZ_RESPONSE,
          buddyCharacter: "nanay",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const nanayImg = await screen.findByTestId("corner-buddy-image");
    expect(nanayImg).toHaveAttribute("data-character", "nanay");
    expect(screen.queryByLabelText("Loading study buddy")).not.toBeInTheDocument();
    expect(screen.queryByTestId("corner-buddy-svg")).not.toBeInTheDocument();
  });
});
