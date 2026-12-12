"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { SAMPLE_VOICE_CHIPS } from "@/lib/i18n";
import { useKhata } from "@/lib/store";
import type { ParsedVoiceAction, VoiceIntent } from "@/types/khata";

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: { transcript: string };
    };
  };
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

interface VoiceCommandBarProps {
  inputRef?: React.RefObject<HTMLInputElement | null>;
}

const INTENT_META: Record<
  VoiceIntent,
  { label: string; colorClass: string }
> = {
  ADD_UDHAAR: {
    label: "ADD_UDHAAR • Credit Entry",
    colorClass: "bg-amber-100 text-amber-900 border-amber-200",
  },
  RECORD_CASH_SALE: {
    label: "RECORD_CASH_SALE • Cash Bill",
    colorClass: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  SETTLE_PAYMENT: {
    label: "SETTLE_PAYMENT • Recovery",
    colorClass: "bg-teal-100 text-teal-900 border-teal-200",
  },
  UPDATE_STOCK: {
    label: "UPDATE_STOCK • Inventory In",
    colorClass: "bg-sky-100 text-sky-900 border-sky-200",
  },
};

export function VoiceCommandBar({ inputRef }: VoiceCommandBarProps) {
  const { products, customers, language, t, applyParsedVoiceAction } = useKhata();

  const [speechLang, setSpeechLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [parsedAction, setParsedAction] = useState<ParsedVoiceAction | null>(null);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const internalInputRef = useRef<HTMLInputElement | null>(null);
  const mergedInputRef = inputRef ?? internalInputRef;

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
  }, []);

  useEffect(() => {
    setSpeechLang(language === "hi" ? "hi-IN" : "en-IN");
  }, [language]);

  const parseCommand = useCallback(
    async (textToParse: string) => {
      const cleaned = textToParse.trim();
      if (!cleaned) return;
      setIsParsing(true);
      setSpeechNotice(null);
      try {
        const res = await fetch("/api/parse-voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            transcript: cleaned,
            language: speechLang,
            products: products.map((p) => ({
              id: p.id,
              name: p.name,
              aliases: p.aliases,
              unit: p.unit,
              price: p.price,
            })),
            customers: customers.map((c) => ({
              id: c.id,
              name: c.name,
              phone: c.phone,
              balance: c.balance,
            })),
          }),
        });
        if (!res.ok) {
          throw new Error("Could not parse command.");
        }
        const data = (await res.json()) as ParsedVoiceAction;
        setParsedAction(data);
      } catch {
        setSpeechNotice("Unable to process command right now. Please try again.");
      } finally {
        setIsParsing(false);
      }
    },
    [products, customers, speechLang]
  );

  const stopListening = useCallback(() => {
    recognitionRef.current?.stop();
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setSpeechNotice(
        "Voice recognition is unavailable in this browser. Type your command below or tap a quick test chip!"
      );
      mergedInputRef.current?.focus();
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = speechLang;
      recognition.interimResults = true;
      recognition.continuous = false;

      let finalText = "";

      recognition.onresult = (event) => {
        let interim = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const chunk = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalText += chunk + " ";
          } else {
            interim += chunk;
          }
        }
        const combined = (finalText + interim).trim();
        setTranscript(combined);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === "not-allowed") {
          setSpeechNotice(
            "Microphone access blocked. You can still type or tap any sample voice chip below."
          );
        } else {
          setSpeechNotice(
            "Could not hear clearly. Try speaking again or use text input."
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        const text = finalText.trim();
        if (text) {
          setTranscript(text);
          void parseCommand(text);
        }
      };

      recognitionRef.current = recognition;
      setSpeechNotice(null);
      setParsedAction(null);
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setSpeechNotice("Microphone unavailable. Use the text box or test chips below.");
    }
  }, [speechLang, parseCommand, mergedInputRef]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isListening) stopListening();
    void parseCommand(transcript);
  };

  const handleSampleChip = (chipText: string) => {
    setTranscript(chipText);
    void parseCommand(chipText);
  };

  const handleConfirm = () => {
    if (!parsedAction) return;
    applyParsedVoiceAction(parsedAction);
    setParsedAction(null);
    setTranscript("");
  };

  return (
    <>
      <section className="bg-gradient-to-br from-[#0F766E] via-[#0d6d65] to-[#115E59] rounded-3xl p-5 sm:p-7 text-white shadow-lg border border-emerald-800/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 text-emerald-50 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Voice Khata Engine (Hinglish / हिंदी / English)</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              {t.voiceTitle}
            </h1>
            <p className="text-sm text-emerald-100/90">{t.voiceSubtitle}</p>
          </div>

          <div className="flex items-center gap-2 self-start lg:self-center">
            <div className="inline-flex rounded-xl bg-black/20 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSpeechLang("en-IN")}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  speechLang === "en-IN"
                    ? "bg-white text-[#0F766E]"
                    : "text-emerald-100 hover:text-white"
                }`}
              >
                en-IN
              </button>
              <button
                type="button"
                onClick={() => setSpeechLang("hi-IN")}
                className={`px-3 py-1.5 rounded-lg transition-colors ${
                  speechLang === "hi-IN"
                    ? "bg-white text-[#0F766E]"
                    : "text-emerald-100 hover:text-white"
                }`}
              >
                hi-IN (हिंदी)
              </button>
            </div>
          </div>
        </div>

        {/* Voice + Text Input Bar */}
        <form onSubmit={handleSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1 flex items-center bg-white rounded-2xl shadow-sm p-1.5">
            <button
              type="button"
              onClick={isListening ? stopListening : startListening}
              className={`relative shrink-0 w-12 h-12 rounded-xl flex items-center justify-center transition-all ${
                isListening
                  ? "bg-rose-600 text-white"
                  : "bg-emerald-50 text-[#0F766E] hover:bg-emerald-100"
              }`}
              aria-label={isListening ? t.voiceStopMic : t.voiceStartMic}
            >
              {isListening && (
                <span className="absolute inset-0 rounded-xl bg-rose-500 animate-pulse-ring" />
              )}
              {isListening ? (
                <MicOff className="w-5 h-5 relative z-10" />
              ) : (
                <Mic className="w-5 h-5 relative z-10" />
              )}
            </button>

            <input
              ref={mergedInputRef}
              type="text"
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder={isListening ? t.voiceListening : t.voicePlaceholder}
              className="w-full px-3 py-2.5 text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none text-sm sm:text-base"
            />

            {transcript && (
              <button
                type="button"
                onClick={() => {
                  setTranscript("");
                  setParsedAction(null);
                }}
                className="p-2 text-slate-400 hover:text-slate-600"
                aria-label="Clear command"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={isParsing || !transcript.trim()}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-semibold text-sm sm:text-base transition-colors shadow-sm min-h-[52px]"
          >
            {isParsing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t.voiceParsing}</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>{t.voiceAnalyzeBtn}</span>
              </>
            )}
          </button>
        </form>

        {isListening && (
          <div className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-100">
            <Volume2 className="w-4 h-4 animate-pulse" />
            <span>{t.voiceListening}</span>
          </div>
        )}

        {speechNotice && (
          <div className="mt-3 px-3.5 py-2.5 rounded-xl bg-black/20 text-xs text-emerald-50">
            {speechNotice}
          </div>
        )}

        {!speechSupported && !speechNotice && (
          <p className="mt-2 text-xs text-emerald-100/80">
            Tip: Web Speech API works best in Chrome/Edge. Manual text & quick test chips work everywhere.
          </p>
        )}

        {/* Quick-Tap Hinglish Sample Voice Chips */}
        <div className="mt-4 pt-4 border-t border-white/15">
          <p className="text-xs font-medium text-emerald-100 mb-2">
            {t.voiceSamplesLabel}
          </p>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_VOICE_CHIPS.map((chip) => (
              <button
                key={chip.text}
                type="button"
                onClick={() => handleSampleChip(chip.text)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/12 hover:bg-white/25 border border-white/20 text-xs font-medium text-white transition-colors min-h-[38px]"
              >
                <span className="px-1.5 py-0.5 rounded bg-black/25 text-[10px] font-bold tracking-wider">
                  {chip.intentTag}
                </span>
                <span>{chip.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* AI Confirmation Card */}
        {parsedAction && (
          <div className="mt-5 bg-white text-slate-900 rounded-2xl p-4 sm:p-5 shadow-xl border border-emerald-200 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                    INTENT_META[parsedAction.intent].colorClass
                  }`}
                >
                  {INTENT_META[parsedAction.intent].label}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {parsedAction.source === "llm" ? "Adaption AI LLM" : "Smart NLP Parser"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500">
                  {t.confidenceLabel}:
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  {Math.round(parsedAction.confidence * 100)}%
                </span>
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200">
              <p className="text-sm font-semibold text-slate-900">
                {language === "hi" ? parsedAction.summaryHi : parsedAction.summaryEn}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 italic">
                &ldquo;{parsedAction.transcript}&rdquo;
              </p>
            </div>

            {parsedAction.customerName && (
              <div className="flex items-center justify-between text-sm px-1">
                <span className="text-slate-600">Customer Account:</span>
                <span className="font-semibold text-slate-900">
                  {parsedAction.customerName}
                  {parsedAction.isNewCustomer && (
                    <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                      New Account
                    </span>
                  )}
                </span>
              </div>
            )}

            {parsedAction.items.length > 0 && (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {parsedAction.items.map((item, idx) => (
                  <div
                    key={`${item.productName}-${idx}`}
                    className="flex items-center justify-between px-3.5 py-2.5 text-sm bg-white"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {item.productName}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.quantity} {item.unit} × ₹{item.unitPrice}
                      </p>
                    </div>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      ₹{item.lineTotal.toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}
                <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 font-bold text-sm">
                  <span>Total Amount</span>
                  <span className="text-[#0F766E] tabular-nums">
                    ₹{parsedAction.totalAmount.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            )}

            {parsedAction.intent === "SETTLE_PAYMENT" && (
              <div className="flex items-center justify-between px-3.5 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-bold">
                <span className="text-emerald-900">Payment Received</span>
                <span className="text-emerald-800 tabular-nums">
                  ₹{(parsedAction.paymentAmount ?? parsedAction.totalAmount).toLocaleString("en-IN")}
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setParsedAction(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold min-h-[44px]"
              >
                {t.cancelBtn}
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold shadow-sm min-h-[44px]"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{t.confirmSaveBtn}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Floating Microphone Button */}
      <button
        type="button"
        onClick={() => {
          window.scrollTo({ top: 0, behavior: "smooth" });
          if (isListening) {
            stopListening();
          } else {
            startListening();
          }
        }}
        className={`fixed bottom-5 right-5 z-40 w-14 h-14 rounded-full shadow-xl flex items-center justify-center transition-transform active:scale-95 ${
          isListening
            ? "bg-rose-600 text-white"
            : "bg-[#0F766E] hover:bg-[#115E59] text-white"
        }`}
        aria-label="Floating Voice Command Microphone"
        title="Tap to speak voice command"
      >
        {isListening && (
          <span className="absolute inset-0 rounded-full bg-rose-500 animate-pulse-ring" />
        )}
        {isListening ? (
          <MicOff className="w-6 h-6 relative z-10" />
        ) : (
          <Mic className="w-6 h-6 relative z-10" />
        )}
      </button>
    </>
  );
}
