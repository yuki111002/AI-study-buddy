import { describe, expect, it } from "vitest";
import {
  QUIZ_QUESTION_COUNT,
  calculateNextFrustration,
  getClosingReaction,
  getFallbackBuddyReaction,
  getVoiceProfile,
  mapMoodState,
} from "@/lib/frustration";

describe("frustration engine", () => {
  it("caps pilot quizzes strictly at 10 questions", () => {
    expect(QUIZ_QUESTION_COUNT).toBe(10);
  });

  it("increments frustration by +20 on wrong answers and clamps at 100", () => {
    expect(calculateNextFrustration(0, false)).toBe(20);
    expect(calculateNextFrustration(45, false)).toBe(65);
    expect(calculateNextFrustration(90, false)).toBe(100);
    expect(calculateNextFrustration(100, false)).toBe(100);
  });

  it("decrements frustration by -10 on correct answers and clamps at 0", () => {
    expect(calculateNextFrustration(0, true)).toBe(0);
    expect(calculateNextFrustration(5, true)).toBe(0);
    expect(calculateNextFrustration(25, true)).toBe(15);
    expect(calculateNextFrustration(100, true)).toBe(90);
  });

  it("maps frustration scores across all five mood thresholds", () => {
    expect(mapMoodState(0)).toBe("chill");
    expect(mapMoodState(19)).toBe("chill");
    expect(mapMoodState(20)).toBe("annoyed");
    expect(mapMoodState(39)).toBe("annoyed");
    expect(mapMoodState(40)).toBe("stressed");
    expect(mapMoodState(59)).toBe("stressed");
    expect(mapMoodState(60)).toBe("frustrated");
    expect(mapMoodState(79)).toBe("frustrated");
    expect(mapMoodState(80)).toBe("meltdown");
    expect(mapMoodState(100)).toBe("meltdown");
  });

  it("scales voice pitch and keeps speech rate in a natural 0.90–1.02 range even at max frustration", () => {
    const chill = getVoiceProfile(0, "chill");
    const meltdown = getVoiceProfile(90, "meltdown");
    const maxMeltdown = getVoiceProfile(100, "meltdown");
    const happy = getVoiceProfile(10, "happy");

    for (const profile of [chill, meltdown, maxMeltdown, happy]) {
      expect(profile.rate).toBeGreaterThanOrEqual(0.9);
      expect(profile.rate).toBeLessThanOrEqual(1.02);
    }
    expect(meltdown.rate).toBeGreaterThan(chill.rate);
    expect(meltdown.pitch).toBeGreaterThan(chill.pitch);
    expect(happy.pitch).toBeGreaterThanOrEqual(1.1);
  });

  it("generates closing reactions based on final score and peak frustration", () => {
    const ace = getClosingReaction(9, 10, 20);
    const rough = getClosingReaction(3, 10, 90);

    expect(ace.mood).toBe("happy");
    expect(ace.line.length).toBeGreaterThan(10);
    expect(rough.mood).toBe("meltdown");
    expect(rough.line.length).toBeGreaterThan(10);
  });

  it("rotates varied fallback reactions during meltdown and always names the wrong choice, correct answer, and explanation", () => {
    const first = getFallbackBuddyReaction({
      isCorrect: false,
      moodState: "meltdown",
      selectedOption: "Madrid",
      correctOption: "Ghent",
      baseExplanation: "Jose Rizal published El Filibusterismo in Ghent in 1891.",
      variantSeed: 0,
    });
    const second = getFallbackBuddyReaction({
      isCorrect: false,
      moodState: "meltdown",
      selectedOption: "Padre Damaso",
      correctOption: "Simoun",
      baseExplanation: "Crisostomo Ibarra returns disguised as the jeweler Simoun.",
      variantSeed: 1,
    });

    expect(first.buddyLine).not.toBe(second.buddyLine);
    expect(first.buddyLine).toContain("Madrid");
    expect(first.buddyLine).toContain("Ghent");
    expect(first.buddyLine).toContain("1891");
    expect(second.buddyLine).toContain("Padre Damaso");
    expect(second.buddyLine).toContain("Simoun");
    expect(second.buddyLine).toContain("jeweler");
  });

  it("includes the correct answer and explanation in fallback reactions for correct answers too", () => {
    const right = getFallbackBuddyReaction({
      isCorrect: true,
      moodState: "chill",
      selectedOption: "Ghent",
      correctOption: "Ghent",
      baseExplanation: "Jose Rizal published El Filibusterismo in Ghent in 1891.",
      variantSeed: 0,
    });

    expect(right.buddyLine).toContain("Ghent");
    expect(right.buddyLine).toContain("1891");
  });
});
