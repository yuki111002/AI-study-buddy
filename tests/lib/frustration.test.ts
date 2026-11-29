import { describe, expect, it } from "vitest";
import {
  QUIZ_QUESTION_COUNT,
  calculateNextFrustration,
  formatSpeechText,
  getClosingReaction,
  getFallbackBuddyReaction,
  getVoiceProfile,
  mapMoodState,
} from "@/lib/frustration";

describe("frustration engine", () => {
  it("caps pilot quizzes strictly at 10 questions", () => {
    expect(QUIZ_QUESTION_COUNT).toBe(10);
  });

  it("increments frustration slower (+10) in patient mode and faster (+25) in extreme mode, clamping at 100", () => {
    expect(calculateNextFrustration(0, false, "patient")).toBe(10);
    expect(calculateNextFrustration(45, false, "patient")).toBe(55);
    expect(calculateNextFrustration(95, false, "patient")).toBe(100);
    expect(calculateNextFrustration(0, false)).toBe(10);

    expect(calculateNextFrustration(0, false, "extreme")).toBe(25);
    expect(calculateNextFrustration(50, false, "extreme")).toBe(75);
    expect(calculateNextFrustration(75, false, "extreme")).toBe(100);
    expect(calculateNextFrustration(90, false, "extreme")).toBe(100);
  });

  it("decrements frustration by -10 on correct answers in both modes and clamps at 0", () => {
    expect(calculateNextFrustration(0, true, "patient")).toBe(0);
    expect(calculateNextFrustration(5, true, "patient")).toBe(0);
    expect(calculateNextFrustration(25, true, "patient")).toBe(15);
    expect(calculateNextFrustration(100, true, "extreme")).toBe(90);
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

  it("uses +0.2 voice speed (1.10–1.22) and keeps Nanay in a warm soothing 0.86–0.92 pitch range", () => {
    const pipChill = getVoiceProfile(0, "chill", "pip");
    const pipMeltdown = getVoiceProfile(90, "meltdown", "pip");
    const pipMax = getVoiceProfile(100, "meltdown", "pip");
    const pipHappy = getVoiceProfile(10, "happy", "pip");
    const nanayChill = getVoiceProfile(0, "chill", "nanay");
    const nanayHappy = getVoiceProfile(10, "happy", "nanay");
    const nanayMeltdown = getVoiceProfile(100, "meltdown", "nanay");
    const tatayChill = getVoiceProfile(0, "chill", "tatay");
    const tatayMeltdown = getVoiceProfile(100, "meltdown", "tatay");

    for (const profile of [
      pipChill,
      pipMeltdown,
      pipMax,
      pipHappy,
      nanayChill,
      nanayHappy,
      nanayMeltdown,
      tatayChill,
      tatayMeltdown,
    ]) {
      expect(profile.rate).toBeGreaterThanOrEqual(1.1);
      expect(profile.rate).toBeLessThanOrEqual(1.22);
    }

    expect(pipMeltdown.rate).toBeGreaterThan(pipChill.rate);
    expect(pipMeltdown.pitch).toBeGreaterThan(pipChill.pitch);
    expect(pipChill.pitch).toBeGreaterThanOrEqual(0.98);
    expect(pipMax.pitch).toBeLessThanOrEqual(1.05);

    for (const nanay of [nanayChill, nanayHappy, nanayMeltdown]) {
      expect(nanay.pitch).toBeGreaterThanOrEqual(0.86);
      expect(nanay.pitch).toBeLessThanOrEqual(0.92);
    }
    expect(tatayChill.pitch).toBeGreaterThanOrEqual(0.82);
    expect(tatayMeltdown.pitch).toBeLessThanOrEqual(0.9);
  });

  it("generates closing reactions based on final score and peak frustration in pure English or pure Tagalog", () => {
    const ace = getClosingReaction(9, 10, 20);
    const rough = getClosingReaction(3, 10, 90);
    const nanayEn = getClosingReaction(3, 10, 90, "nanay", "extreme", "en");
    const nanayTl = getClosingReaction(3, 10, 90, "nanay", "extreme", "tl");

    expect(ace.mood).toBe("happy");
    expect(ace.line.length).toBeGreaterThan(10);
    expect(rough.mood).toBe("meltdown");
    expect(rough.line.length).toBeGreaterThan(10);
    expect(nanayEn.mood).toBe("meltdown");
    expect(nanayEn.line.toLowerCase()).not.toMatch(/anak|walis|nag-aral/);
    expect(nanayTl.mood).toBe("meltdown");
    expect(nanayTl.line.toLowerCase()).toContain("anak");
    expect(nanayTl.line.toLowerCase()).not.toMatch(/blood pressure|notes|review|safe/);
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

  it("tailors Nanay and Tatay fallback reactions in pure English (en) or pure Tagalog (tl) without Taglish", () => {
    const nanayEnPatient = getFallbackBuddyReaction({
      isCorrect: false,
      moodState: "annoyed",
      selectedOption: "Madrid",
      correctOption: "Ghent",
      baseExplanation: "Rizal published it in Ghent in 1891.",
      buddyCharacter: "nanay",
      buddyMode: "patient",
      buddyLanguage: "en",
      variantSeed: 0,
    });
    const nanayEnExtreme = getFallbackBuddyReaction({
      isCorrect: false,
      moodState: "meltdown",
      selectedOption: "Madrid",
      correctOption: "Ghent",
      baseExplanation: "Rizal published it in Ghent in 1891.",
      buddyCharacter: "nanay",
      buddyMode: "extreme",
      buddyLanguage: "en",
      variantSeed: 0,
    });
    const tatayEnExtreme = getFallbackBuddyReaction({
      isCorrect: false,
      moodState: "meltdown",
      selectedOption: "Madrid",
      correctOption: "Ghent",
      baseExplanation: "Rizal published it in Ghent in 1891.",
      buddyCharacter: "tatay",
      buddyMode: "extreme",
      buddyLanguage: "en",
      variantSeed: 0,
    });
    const nanayTlExtreme = getFallbackBuddyReaction({
      isCorrect: false,
      moodState: "meltdown",
      selectedOption: "Madrid",
      correctOption: "Ghent",
      baseExplanation: "Inilathala ito ni Rizal sa Ghent noong 1891.",
      buddyCharacter: "nanay",
      buddyMode: "extreme",
      buddyLanguage: "tl",
      variantSeed: 0,
    });
    const tatayTlExtreme = getFallbackBuddyReaction({
      isCorrect: false,
      moodState: "meltdown",
      selectedOption: "Madrid",
      correctOption: "Ghent",
      baseExplanation: "Inilathala ito ni Rizal sa Ghent noong 1891.",
      buddyCharacter: "tatay",
      buddyMode: "extreme",
      buddyLanguage: "tl",
      variantSeed: 0,
    });

    for (const reaction of [
      nanayEnPatient,
      nanayEnExtreme,
      tatayEnExtreme,
      nanayTlExtreme,
      tatayTlExtreme,
    ]) {
      expect(reaction.buddyLine).toContain("Madrid");
      expect(reaction.buddyLine).toContain("Ghent");
      expect(reaction.buddyLine).toContain("1891");
    }

    // Pure English has zero Tagalog/Taglish terms
    for (const enReaction of [nanayEnPatient, nanayEnExtreme, tatayEnExtreme]) {
      expect(enReaction.buddyLine.toLowerCase()).not.toMatch(
        /\banak\b|walis|nag-aral|sinturon|jusko|kundi|tamang sagot/
      );
    }
    expect(nanayEnExtreme.buddyLine.toLowerCase()).toMatch(/broom|study/);
    expect(tatayEnExtreme.buddyLine.toLowerCase()).toMatch(/belt|study/);

    // Pure Tagalog has fluent Tagalog without English mixing
    expect(nanayTlExtreme.buddyLine.toLowerCase()).toContain("anak");
    expect(nanayTlExtreme.buddyLine.toLowerCase()).toMatch(/walis|nag-aral/);
    expect(nanayTlExtreme.buddyLine.toLowerCase()).not.toMatch(/leather belt|notes|focus|safe/);
    expect(tatayTlExtreme.buddyLine.toLowerCase()).toContain("anak");
    expect(tatayTlExtreme.buddyLine.toLowerCase()).toMatch(/sinturon|nag-aral/);
    expect(tatayTlExtreme.buddyLine.toLowerCase()).not.toMatch(/leather belt|notes|focus|safe/);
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

  it("normalizes score fractions into spoken words for English and Tagalog TTS without altering full dates", () => {
    expect(formatSpeechText("1/10", "en")).toBe("1 out of 10");
    expect(formatSpeechText("1/10", "tl")).toBe("1 sa 10");
    expect(formatSpeechText("Only 1/10?! Review your notes!", "en")).toBe(
      "Only 1 out of 10?! Review your notes!"
    );
    expect(formatSpeechText("Anak, 1/10?! Basahin mo ang aralin!", "tl")).toBe(
      "Anak, 1 sa 10?! Basahin mo ang aralin!"
    );
    expect(formatSpeechText("Score: 0 / 10 then 10/10", "en")).toBe(
      "Score: 0 out of 10 then 10 out of 10"
    );
    expect(formatSpeechText("Exam date is 12/25/2026.", "en")).toBe(
      "Exam date is 12/25/2026."
    );
  });
});
