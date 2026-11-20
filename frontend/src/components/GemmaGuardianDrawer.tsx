/**
 * Human-like, pan-India 8-language Gemma 4 Guardian slide-over drawer with opt-in
 * two-way Web Speech voice input/output, active interrogation follow-up chips, post-loss
 * Golden-Hour recovery guidance (1930 / cybercrime.gov.in), and item inspection hand-off.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Mic,
  MicOff,
  PhoneCall,
  Send,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  apiCall,
  AssistantChatResponse,
  AssistantHistoryMessage,
  AssistantLanguageCode,
  InspectedContextItem,
} from "../api";
import { useVoiceAssistant } from "../hooks/useVoiceAssistant";
import { formatModelDisplayName } from "../utils/formatters";
import WinchLogo from "./WinchLogo";

export interface GemmaGuardianDrawerProps {
  /** Whether the slide-over Gemma 4 drawer is visible. */
  readonly open: boolean;
  /** Callback to collapse the drawer. */
  readonly onClose: () => void;
  /** Optional clicked transaction/beneficiary/metric item pre-loaded for explanation. */
  readonly inspectedItem: InspectedContextItem | null;
  /** Optional auto-question to submit right when an inspected item opens the drawer. */
  readonly pendingQuestion: string | null;
  /** Clear pending question after firing so reopening doesn't re-submit accidentally. */
  readonly onClearPendingQuestion: () => void;
  /** Optional active case ID for richer SQL-backed context. */
  readonly activeCaseId?: string | null;
  /** Optional active transaction ID for richer SQL-backed context. */
  readonly activeTransactionId?: string | null;
}

interface ChatTurn {
  readonly id: string;
  readonly role: "user" | "assistant";
  readonly text: string;
  readonly structured?: AssistantChatResponse;
}

const LANGUAGE_PILLS: readonly {
  readonly code: AssistantLanguageCode;
  readonly label: string;
  readonly locale: string;
}[] = [
  { code: "auto", label: "Auto", locale: "en-IN" },
  { code: "en", label: "EN", locale: "en-IN" },
  { code: "hi", label: "हिंदी", locale: "hi-IN" },
  { code: "ta", label: "தமிழ்", locale: "ta-IN" },
  { code: "te", label: "తెలుగు", locale: "te-IN" },
  { code: "kn", label: "ಕನ್ನಡ", locale: "kn-IN" },
  { code: "ml", label: "മലയാളം", locale: "ml-IN" },
  { code: "mr", label: "मराठी", locale: "mr-IN" },
  { code: "bn", label: "বাংলা", locale: "bn-IN" },
];

const QUICK_SCENARIO_CHIPS: readonly string[] = [
  "I already lost ₹45,000 on a fake CBI call — help me recover!",
  "They asked me to install AnyDesk / TeamViewer for KYC",
  "मेरा पैसा कट गया, तुरंत क्या करूं?",
  "போலீஸ் என்று கூறி பணம் அனுப்ப சொல்கிறார்கள்",
];

/**
 * Render the multi-turn conversational Voice & Multilingual Gemma 4 Guardian drawer.
 */
export default function GemmaGuardianDrawer({
  open,
  onClose,
  inspectedItem,
  pendingQuestion,
  onClearPendingQuestion,
  activeCaseId,
  activeTransactionId,
}: GemmaGuardianDrawerProps) {
  const [selectedLang, setSelectedLang] = useState<AssistantLanguageCode>("auto");
  const [autoSpeak, setAutoSpeak] = useState<boolean>(false);
  const [inputText, setInputText] = useState<string>("");
  const [sending, setSending] = useState<boolean>(false);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: "welcome-turn",
      role: "assistant",
      text: "Namaste — I'm WINCH Guardian. Speak or type in any Indian language. Whether someone is pressuring you on a call right now, you clicked a flagged transaction to ask what happened, or money already moved and you need urgent 1930 recovery steps—tell me calmly.",
    },
  ]);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const voice = useVoiceAssistant();

  const activeSpeechLocale = useMemo(
    () => LANGUAGE_PILLS.find((p) => p.code === selectedLang)?.locale || "en-IN",
    [selectedLang]
  );

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, sending]);

  const sendMessage = async (
    rawMessage: string,
    overrideItem?: InspectedContextItem | null
  ) => {
    const clean = rawMessage.trim();
    if (!clean || sending) return;

    const userTurnId = `usr-${Date.now()}`;
    const nextHistory: AssistantHistoryMessage[] = turns
      .filter((t) => t.id !== "welcome-turn")
      .slice(-6)
      .map((t) => ({ role: t.role, content: t.text }));

    setTurns((prev) => [...prev, { id: userTurnId, role: "user", text: clean }]);
    setInputText("");
    setSending(true);

    const activeContext = overrideItem ?? inspectedItem;

    try {
      const response = await apiCall<AssistantChatResponse>("/api/v1/assistant/chat", {
        method: "POST",
        body: JSON.stringify({
          message: clean,
          language: selectedLang,
          history: nextHistory,
          context_type: activeContext?.item_type,
          context_data: activeContext?.item_data,
          case_id: activeCaseId || undefined,
          transaction_id: activeTransactionId || undefined,
        }),
      });

      setTurns((prev) => [
        ...prev,
        {
          id: `ast-${Date.now()}`,
          role: "assistant",
          text: response.reply,
          structured: response,
        },
      ]);

      if (autoSpeak && voice.ttsSupported) {
        voice.speakText(response.spoken_summary || response.reply, response.speech_locale);
      }
    } catch (err) {
      setTurns((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text: `Could not reach WINCH backend right now (${
            err instanceof Error ? err.message : "offline"
          }). If this is an emergency, hang up any active call immediately, dial 1930, and report at https://cybercrime.gov.in.`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (open && pendingQuestion) {
      const q = pendingQuestion;
      const itemSnap = inspectedItem;
      onClearPendingQuestion();
      void sendMessage(q, itemSnap);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pendingQuestion]);

  if (!open) return null;

  const toggleVoiceMic = () => {
    if (voice.isListening) {
      voice.stopListening();
      return;
    }
    voice.startListening(activeSpeechLocale, (transcript) => {
      setInputText(transcript);
      void sendMessage(transcript);
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="WINCH Gemma 4 Multilingual Guardian"
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-xs"
    >
      <aside className="w-full max-w-xl h-full sakura-surface border-l border-[var(--sakura-border-strong)] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 sakura-card-elevated border-b border-[var(--sakura-border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <WinchLogo size={34} variant="sakura" />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold text-base sakura-ink truncate">
                  Gemma 4 Human Guardian
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#5B28EE]/12 text-[#5B28EE] font-mono text-[10px] font-semibold">
                  8 LANGUAGES
                </span>
              </div>
              <p className="text-[10px] sakura-muted truncate flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-[#059669] shrink-0" />
                Opt-In Voice • Zero Call Recording
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {voice.ttsSupported && (
              <button
                type="button"
                onClick={() => {
                  if (voice.isSpeaking) voice.stopSpeaking();
                  setAutoSpeak((v) => !v);
                }}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-mono font-semibold border flex items-center gap-1 cursor-pointer ${
                  autoSpeak
                    ? "bg-[#5B28EE] text-white border-transparent"
                    : "sakura-pill sakura-muted"
                }`}
                title="Automatically speak Gemma 4 replies aloud"
              >
                {autoSpeak ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                {autoSpeak ? "Auto-Voice ON" : "Auto-Voice OFF"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                voice.stopListening();
                voice.stopSpeaking();
                onClose();
              }}
              aria-label="Close Gemma 4 Guardian drawer"
              className="p-2 rounded-xl sakura-pill sakura-muted hover:sakura-ink cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 8 Indian Language Selector */}
        <div className="px-5 py-2.5 border-b border-[var(--sakura-border)] flex items-center gap-1.5 overflow-x-auto shrink-0">
          {LANGUAGE_PILLS.map((pill) => (
            <button
              key={pill.code}
              type="button"
              onClick={() => setSelectedLang(pill.code)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold shrink-0 transition cursor-pointer ${
                selectedLang === pill.code
                  ? "bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white shadow-xs"
                  : "sakura-card sakura-muted hover:sakura-ink"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {/* Attached Visual Context Pill */}
        {inspectedItem && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-xl bg-[#5B28EE]/10 border border-[#5B28EE]/25 text-xs flex items-center justify-between gap-2 shrink-0">
            <span className="truncate sakura-ink">
              <strong className="text-[#5B28EE]">Inspecting {inspectedItem.item_type}:</strong>{" "}
              {inspectedItem.item_label}
            </span>
          </div>
        )}

        {/* Chat Stream */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {turns.map((turn) => (
            <div
              key={turn.id}
              className={`flex flex-col gap-2 ${
                turn.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed ${
                  turn.role === "user"
                    ? "bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white shadow-md"
                    : "sakura-card sakura-ink"
                }`}
              >
                <p>{turn.text}</p>

                {turn.structured && (
                  <div className="mt-3 pt-3 border-t border-[var(--sakura-border)] space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-[#E04F7B] font-semibold">
                        {turn.structured.language_label} • {turn.structured.situation_stage}
                      </span>
                      {voice.ttsSupported && (
                        <button
                          type="button"
                          onClick={() =>
                            voice.isSpeaking
                              ? voice.stopSpeaking()
                              : voice.speakText(
                                  turn.structured?.spoken_summary || turn.text,
                                  turn.structured?.speech_locale || "en-IN"
                                )
                          }
                          className="px-2 py-0.5 rounded-lg sakura-pill text-[10px] font-mono text-[#5B28EE] font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 className="w-3 h-3" />
                          Listen
                        </button>
                      )}
                    </div>

                    {/* Diagnostic Interrogation Follow-Up Chips */}
                    {turn.structured.follow_up_questions.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-mono uppercase tracking-wider sakura-muted">
                          Help me pinpoint next steps (tap to reply):
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {turn.structured.follow_up_questions.map((fq) => (
                            <button
                              key={fq}
                              type="button"
                              onClick={() => setInputText(fq)}
                              className="text-left px-3 py-1.5 rounded-xl bg-[var(--sakura-subtle)] hover:border-[#5B28EE] border border-[var(--sakura-border)] text-[11px] font-medium sakura-ink cursor-pointer"
                            >
                              {fq}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Action Checklist */}
                    {turn.structured.action_checklist.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-[#059669] font-semibold">
                          Immediate Safe Steps:
                        </div>
                        <ul className="space-y-1 text-[11px] sakura-ink">
                          {turn.structured.action_checklist.map((step, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] shrink-0 mt-0.5" />
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Verified India Contacts */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {turn.structured.emergency_contacts.slice(0, 4).map((c) => (
                        <div
                          key={c.name}
                          className="p-2 rounded-xl bg-[var(--sakura-subtle)] border border-[var(--sakura-border)] text-[10px]"
                        >
                          <div className="font-semibold sakura-ink flex items-center gap-1">
                            <PhoneCall className="w-3 h-3 text-[#E04F7B]" />
                            {c.name}
                          </div>
                          <div className="font-mono text-[#5B28EE] font-semibold mt-0.5">
                            {c.channel}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="text-[10px] font-mono sakura-muted">
                      Model: {formatModelDisplayName(turn.structured.model_used)} • Coercion Signal:{" "}
                      {turn.structured.text_coercion_score}/100
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}

          {sending && (
            <div className="sakura-card rounded-2xl px-4 py-3 text-xs sakura-muted flex items-center gap-2 w-fit">
              <Sparkles className="w-3.5 h-3.5 text-[#E04F7B] animate-pulse" />
              Gemma 4 is reviewing context &amp; India SOPs...
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Starter Scenario Pills + Composer */}
        <div className="px-5 py-3 border-t border-[var(--sakura-border)] sakura-card-elevated space-y-2.5 shrink-0">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {QUICK_SCENARIO_CHIPS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void sendMessage(prompt)}
                className="px-2.5 py-1 rounded-full sakura-pill hover:border-[#5B28EE] text-[10px] font-medium sakura-ink shrink-0 cursor-pointer"
              >
                {prompt}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(inputText);
            }}
            className="flex items-center gap-2"
          >
            {voice.speechSupported && (
              <button
                type="button"
                onClick={toggleVoiceMic}
                className={`p-2.5 rounded-xl border transition cursor-pointer shrink-0 ${
                  voice.isListening
                    ? "bg-[#E11D48] text-white border-transparent animate-pulse"
                    : "sakura-pill text-[#E04F7B] hover:border-[#E04F7B]"
                }`}
                title="Opt-in tap to speak in selected Indian language"
              >
                {voice.isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            )}

            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask in English, हिंदी, தமிழ், తెలుగు, ಕನ್ನಡ, മലയാളം, मराठी, বাংলা..."
              className="flex-1 sakura-input rounded-xl px-3.5 py-2.5 text-xs"
            />

            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              className="p-2.5 rounded-xl bg-gradient-to-r from-[#5B28EE] to-[#E04F7B] text-white disabled:opacity-50 cursor-pointer shrink-0"
              aria-label="Send message to Gemma 4 Guardian"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
}
