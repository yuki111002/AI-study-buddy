"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  formatSpeechText,
  getVoiceProfile,
  type BuddyCharacter,
  type BuddyLanguage,
  type BuddyMode,
  type BuddyVisualMood,
} from "@/lib/frustration";

export { formatSpeechText };

const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
const VOICE_FETCH_TIMEOUT_MS = 12000;
const SPEECH_CHUNK_MAX_CHARS = 180;
const SPEECH_KEEP_ALIVE_MS = 10000;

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
            if (audio.src === SILENT_WAV_DATA_URI) {
              audio.pause();
              audio.currentTime = 0;
            }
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

function splitSpeechChunks(text: string, maxLen = SPEECH_CHUNK_MAX_CHARS): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxLen) return [trimmed];

  const sentences = trimmed.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let current = "";

  const pushOversized = (segment: string) => {
    let remaining = segment.trim();
    while (remaining.length > maxLen) {
      const cutAt = remaining.lastIndexOf(" ", maxLen);
      const splitIdx = cutAt > 0 ? cutAt : maxLen;
      chunks.push(remaining.slice(0, splitIdx).trim());
      remaining = remaining.slice(splitIdx).trim();
    }
    if (remaining) {
      current = remaining;
    }
  };

  for (const sentence of sentences) {
    if (!sentence) continue;
    if (!current) {
      if (sentence.length <= maxLen) {
        current = sentence;
      } else {
        pushOversized(sentence);
      }
      continue;
    }

    if (current.length + 1 + sentence.length <= maxLen) {
      current = `${current} ${sentence}`;
    } else {
      chunks.push(current);
      current = "";
      if (sentence.length <= maxLen) {
        current = sentence;
      } else {
        pushOversized(sentence);
      }
    }
  }

  if (current) {
    chunks.push(current);
  }
  return chunks;
}

function isNotAllowedError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === "NotAllowedError" ||
    /notallowed|autoplay|user.*gesture|interact/i.test(err.message)
  );
}

export interface SpeakOptions {
  preview?: boolean;
  buddyMode?: BuddyMode;
}

export interface UseBuddyVoiceReturn {
  speak: (
    text: string,
    frustrationScore: number,
    mood: BuddyVisualMood,
    buddyCharacter?: BuddyCharacter,
    buddyLanguage?: BuddyLanguage,
    options?: SpeakOptions
  ) => Promise<void>;
  stop: () => void;
  unlockAudio: () => void;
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
  const fetchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const keepAliveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const utterancesRef = useRef<SpeechSynthesisUtterance[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  const supported =
    typeof window !== "undefined" &&
    typeof window.speechSynthesis !== "undefined" &&
    typeof SpeechSynthesisUtterance !== "undefined";

  const clearTimers = useCallback(() => {
    if (fetchTimeoutRef.current !== null) {
      clearTimeout(fetchTimeoutRef.current);
      fetchTimeoutRef.current = null;
    }
    if (keepAliveRef.current !== null) {
      clearInterval(keepAliveRef.current);
      keepAliveRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    requestIdRef.current += 1;
    clearTimers();
    utterancesRef.current = [];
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
  }, [clearTimers]);

  const stopRef = useRef(stop);
  stopRef.current = stop;

  useEffect(() => {
    return () => {
      stopRef.current();
    };
  }, []);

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
      buddyLanguage: BuddyLanguage = "en",
      options?: SpeakOptions
    ) => {
      if (mutedRef.current || !text.trim()) return;
      const spokenText = formatSpeechText(text, buddyLanguage);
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
        fetchTimeoutRef.current = setTimeout(() => {
          controller.abort();
        }, VOICE_FETCH_TIMEOUT_MS);

        const res = await fetch("/api/voice", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: spokenText,
            character: buddyCharacter,
            language: buddyLanguage,
            mood,
            rate: clampedRate,
            pitch: profile.pitch,
            ...(options?.buddyMode ? { buddyMode: options.buddyMode } : {}),
            ...(options?.preview ? { preview: true } : {}),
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
          if (fetchTimeoutRef.current !== null) {
            clearTimeout(fetchTimeoutRef.current);
            fetchTimeoutRef.current = null;
          }
          if (mutedRef.current || requestIdRef.current !== currentId) return;

          const url = URL.createObjectURL(blob);
          audioUrlRef.current = url;
          audio.pause();
          audio.muted = false;
          audio.src = url;
          audio.preservesPitch = true;
          // Pip English SSML already encodes mood-reactive rate (+18%..+28%), so keep client playbackRate at 1x
          audio.playbackRate =
            buddyCharacter === "pip" && buddyLanguage === "en" ? 1 : clampedRate;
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
      } finally {
        if (fetchTimeoutRef.current !== null) {
          clearTimeout(fetchTimeoutRef.current);
          fetchTimeoutRef.current = null;
        }
      }

      if (mutedRef.current || requestIdRef.current !== currentId) return;

      if (
        typeof window === "undefined" ||
        !window.speechSynthesis ||
        typeof SpeechSynthesisUtterance === "undefined"
      ) {
        return;
      }

      const chunks = splitSpeechChunks(spokenText);
      if (chunks.length === 0) return;

      window.speechSynthesis.resume?.();
      const utterances = chunks.map((chunk, index) => {
        const utterance = new SpeechSynthesisUtterance(chunk);
        utterance.lang = buddyLanguage === "tl" ? "fil-PH" : "en-US";
        utterance.pitch = profile.pitch;
        utterance.rate = clampedRate;
        utterance.onstart = () => {
          if (requestIdRef.current !== currentId) return;
          setAutoplayBlocked(false);
          setIsSpeaking(true);
        };
        utterance.onend = () => {
          if (requestIdRef.current !== currentId) return;
          if (index === chunks.length - 1) {
            clearTimers();
            utterancesRef.current = [];
            setIsSpeaking(false);
          }
        };
        utterance.onerror = () => {
          if (requestIdRef.current !== currentId) return;
          clearTimers();
          utterancesRef.current = [];
          setIsSpeaking(false);
        };
        return utterance;
      });

      utterancesRef.current = utterances;
      keepAliveRef.current = setInterval(() => {
        if (window.speechSynthesis?.speaking) {
          window.speechSynthesis.resume?.();
        }
      }, SPEECH_KEEP_ALIVE_MS);

      for (const utterance of utterances) {
        window.speechSynthesis.speak(utterance);
      }
    },
    [clearTimers, stop]
  );

  return {
    speak,
    stop,
    unlockAudio: unlockBuddyAudio,
    isSpeaking,
    muted,
    toggleMute,
    supported,
    autoplayBlocked,
  };
}
