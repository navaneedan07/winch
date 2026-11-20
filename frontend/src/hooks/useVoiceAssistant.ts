/**
 * Strictly opt-in customer-initiated SpeechRecognition & SpeechSynthesis hook
 * supporting Indian BCP-47 locales (`en-IN`, `hi-IN`, `ta-IN`, `te-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `bn-IN`).
 * Never activates on its own or runs during background phone detection.
 */

import { useCallback, useEffect, useRef, useState } from "react";

interface MinimalSpeechRecognition extends EventTarget {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

interface SpeechRecognitionResultEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

type SpeechCtor = new () => MinimalSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

/**
 * Manage strictly customer-triggered speech input and spoken voice output.
 */
export function useVoiceAssistant() {
  const [isListening, setIsListening] = useState<boolean>(false);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const recognitionRef = useRef<MinimalSpeechRecognition | null>(null);

  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;

  const stopSpeaking = useCallback(() => {
    if (ttsSupported) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, [ttsSupported]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped recognizer
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    (locale: string, onTranscript: (text: string) => void) => {
      const Ctor = getSpeechRecognitionCtor();
      if (!Ctor) return;
      stopListening();
      stopSpeaking();

      const recognizer = new Ctor();
      recognizer.lang = locale || "en-IN";
      recognizer.interimResults = false;
      recognizer.continuous = false;
      recognizer.maxAlternatives = 1;

      recognizer.onresult = (event) => {
        const firstResult = event.results?.[0]?.[0]?.transcript;
        if (firstResult && firstResult.trim()) {
          onTranscript(firstResult.trim());
        }
      };
      recognizer.onerror = () => setIsListening(false);
      recognizer.onend = () => setIsListening(false);

      recognitionRef.current = recognizer;
      setIsListening(true);
      try {
        recognizer.start();
      } catch {
        setIsListening(false);
      }
    },
    [stopListening, stopSpeaking]
  );

  const speakText = useCallback(
    (text: string, locale = "en-IN") => {
      if (!ttsSupported || !text.trim()) return;
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = locale;
      utterance.rate = 0.96;

      const voices = window.speechSynthesis.getVoices();
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(locale.split("-")[0].toLowerCase()));
      if (matchedVoice) {
        utterance.voice = matchedVoice;
      }

      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      setIsSpeaking(true);
      window.speechSynthesis.speak(utterance);
    },
    [ttsSupported]
  );

  useEffect(() => {
    return () => {
      stopListening();
      stopSpeaking();
    };
  }, [stopListening, stopSpeaking]);

  return {
    speechSupported,
    ttsSupported,
    isListening,
    isSpeaking,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  };
}
