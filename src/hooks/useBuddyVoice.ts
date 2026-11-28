"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getVoiceProfile,
  type BuddyCharacter,
  type BuddyLanguage,
  type BuddyVisualMood,
} from "@/lib/frustration";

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
}

export function useBuddyVoice(): UseBuddyVoiceReturn {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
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

        if (
          res.ok &&
          res.headers.get("content-type")?.includes("audio/") &&
          typeof Audio !== "undefined"
        ) {
          const blob = await res.blob();
          if (mutedRef.current || requestIdRef.current !== currentId) return;

          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audio.preservesPitch = true;
          audio.playbackRate = clampedRate;
          audioRef.current = audio;
          audio.onplay = () => setIsSpeaking(true);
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
      } catch {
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
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [stop]
  );

  return { speak, stop, isSpeaking, muted, toggleMute, supported };
}
