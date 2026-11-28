"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getVoiceProfile,
  type BuddyCharacter,
  type BuddyLanguage,
  type BuddyVisualMood,
} from "@/lib/frustration";

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

// Module-level Audio element reused across client-side route transitions so iOS Safari keeps user-gesture unlock
let sharedAudio: HTMLAudioElement | null = null;

function getOrCreateSharedAudio(): HTMLAudioElement | null {
  if (typeof Audio === "undefined") return null;
  if (!sharedAudio || !(sharedAudio instanceof Audio)) {
    sharedAudio = new Audio();
  }
  return sharedAudio;
}

export function unlockBuddyAudio(): void {
  if (typeof window === "undefined") return;

  try {
    const audio = getOrCreateSharedAudio();
    if (audio) {
      audio.muted = true;
      audio.src = SILENT_WAV_DATA_URI;
      const playResult = audio.play();
      if (playResult && typeof playResult.then === "function") {
        void playResult
          .then(() => {
            audio.pause();
            audio.currentTime = 0;
            audio.muted = false;
          })
          .catch(() => {
            audio.muted = false;
          });
      } else {
        audio.muted = false;
      }
    }
  } catch {
    // Ignore unlock failures on restricted browsers
  }

  try {
    if (window.speechSynthesis && typeof SpeechSynthesisUtterance !== "undefined") {
      window.speechSynthesis.resume?.();
      const primer = new SpeechSynthesisUtterance("");
      primer.volume = 0;
      window.speechSynthesis.speak(primer);
    }
  } catch {
    // Ignore speechSynthesis primer errors
  }
}

function isNotAllowedError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === "NotAllowedError" ||
    /notallowed|autoplay|user.*gesture|interact/i.test(err.message)
  );
}

export interface UseBuddyVoiceReturn {
  speak: (
    text: string,
    frustrationScore: number,
    mood: BuddyVisualMood,
    buddyCharacter?: BuddyCharacter,
    buddyLanguage?: BuddyLanguage
  ) => Promise<void>;
  stop: () => void;
  isSpeaking: boolean;
  muted: boolean;
  toggleMute: () => void;
  supported: boolean;
  autoplayBlocked: boolean;
}

export function useBuddyVoice(): UseBuddyVoiceReturn {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const mutedRef = useRef(false);
  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const supported =
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const stop = useCallback(() => {
    requestIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setAutoplayBlocked(false);
  }, []);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      mutedRef.current = next;
      if (next) {
        stop();
      }
      return next;
    });
  }, [stop]);

  const speak = useCallback(
    async (
      text: string,
      frustrationScore: number,
      mood: BuddyVisualMood,
      buddyCharacter: BuddyCharacter = "pip",
      buddyLanguage: BuddyLanguage = "en"
    ) => {
      if (mutedRef.current || !text.trim()) return;
      stop();
      const currentId = requestIdRef.current;
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const profile = getVoiceProfile(frustrationScore, mood, buddyCharacter);
      const clampedRate = Number(
        Math.max(1.1, Math.min(1.22, profile.rate)).toFixed(2)
      );

      // Try server-side TTS (Google TTS for tl, Edge Neural TTS for en); seamlessly fall back to Web Speech API
      try {
        const res = await fetch("/api/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            character: buddyCharacter,
            language: buddyLanguage,
            mood,
            rate: clampedRate,
            pitch: profile.pitch,
          }),
          signal: controller.signal,
        });

        if (mutedRef.current || requestIdRef.current !== currentId) return;

        const audio = getOrCreateSharedAudio();
        if (
          res.ok &&
          res.headers.get("content-type")?.includes("audio/") &&
          audio
        ) {
          const blob = await res.blob();
          if (mutedRef.current || requestIdRef.current !== currentId) return;

          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          audio.pause();
          audio.muted = false;
          audio.src = url;
          audio.preservesPitch = true;
          audio.playbackRate = clampedRate;
          audioRef.current = audio;
          audio.onplay = () => {
            setAutoplayBlocked(false);
            setIsSpeaking(true);
          };
          audio.onended = () => {
            setIsSpeaking(false);
            if (audioUrlRef.current) {
              URL.revokeObjectURL(audioUrlRef.current);
              audioUrlRef.current = null;
            }
          };
          audio.onerror = () => {
            setIsSpeaking(false);
            if (audioUrlRef.current) {
              URL.revokeObjectURL(audioUrlRef.current);
              audioUrlRef.current = null;
            }
          };
          await audio.play();
          return;
        }
      } catch (err) {
        if (audioUrlRef.current) {
          URL.revokeObjectURL(audioUrlRef.current);
          audioUrlRef.current = null;
        }
        setIsSpeaking(false);
        if (isNotAllowedError(err)) {
          setAutoplayBlocked(true);
        }
        // Fall through to browser Web Speech API unless canceled/muted
      }

      if (mutedRef.current || requestIdRef.current !== currentId) return;

      if (
        typeof window === "undefined" ||
        !window.speechSynthesis ||
        typeof SpeechSynthesisUtterance === "undefined"
      ) {
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = buddyLanguage === "tl" ? "fil-PH" : "en-US";
      utterance.pitch = profile.pitch;
      utterance.rate = clampedRate;
      utterance.onstart = () => {
        setAutoplayBlocked(false);
        setIsSpeaking(true);
      };
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [stop]
  );

  return {
    speak,
    stop,
    isSpeaking,
    muted,
    toggleMute,
    supported,
    autoplayBlocked,
  };
}
