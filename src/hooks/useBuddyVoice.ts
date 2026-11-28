"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getVoiceProfile, type BuddyVisualMood } from "@/lib/frustration";

export interface UseBuddyVoiceReturn {
  speak: (
    text: string,
    frustrationScore: number,
    mood: BuddyVisualMood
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
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const supported =
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const stop = useCallback(() => {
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
    async (text: string, frustrationScore: number, mood: BuddyVisualMood) => {
      if (mutedRef.current || !text.trim()) return;
      stop();

      // Try optional server-side ElevenLabs TTS first; seamlessly fall back to Web Speech API
      try {
        const res = await fetch("/api/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, frustrationScore }),
        });

        if (
          res.ok &&
          res.headers.get("content-type")?.includes("audio/") &&
          typeof Audio !== "undefined"
        ) {
          const blob = await res.blob();
          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          const audio = new Audio(url);
          audioRef.current = audio;
          audio.onplay = () => setIsSpeaking(true);
          audio.onended = () => {
            setIsSpeaking(false);
            if (audioUrlRef.current) {
              URL.revokeObjectURL(audioUrlRef.current);
              audioUrlRef.current = null;
            }
          };
          audio.onerror = () => setIsSpeaking(false);
          await audio.play();
          return;
        }
      } catch {
        // Fall through to browser Web Speech API
      }

      if (
        typeof window === "undefined" ||
        !window.speechSynthesis ||
        typeof SpeechSynthesisUtterance === "undefined"
      ) {
        return;
      }

      const utterance = new SpeechSynthesisUtterance(text);
      const profile = getVoiceProfile(frustrationScore, mood);
      utterance.pitch = profile.pitch;
      utterance.rate = profile.rate;
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
    },
    [stop]
  );

  return { speak, stop, isSpeaking, muted, toggleMute, supported };
}
