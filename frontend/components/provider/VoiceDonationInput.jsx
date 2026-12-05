"use client";

import { useEffect, useRef, useState } from "react";
import {
  MicIcon,
  PencilIcon,
  SpeakerOffIcon,
  SpeakerOnIcon,
} from "@/components/icons";
import { parseDonationLocal } from "@/lib/parseDonationLocal";
import {
  buildConfirmationSentence,
  cancelSpeech,
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  SPEECH_LANGUAGES,
  speakText,
  startSpeechRecognition,
} from "@/lib/speech";

const LANG_KEY = "aaharsetu_voice_lang";
const MUTE_KEY = "aaharsetu_voice_muted";

export function VoiceDonationInput({
  onApplyParsed,
  onEditItemRequest,
  muted,
  onToggleMute,
  speechSupported,
}) {
  const [text, setText] = useState("");
  const [language, setLanguage] = useState("en-IN");
  const [status, setStatus] = useState("idle"); // idle | listening | processing | done
  const [voiceUnavailableMsg, setVoiceUnavailableMsg] = useState("");
  const [apiError, setApiError] = useState("");
  const [usedFallback, setUsedFallback] = useState(false);
  const [understood, setUnderstood] = useState(null);
  const [confirmationText, setConfirmationText] = useState("");

  const textareaRef = useRef(null);
  const stopRecRef = useRef(null);
  const latestTextRef = useRef("");
  const autoFillTimerRef = useRef(null);

  useEffect(() => {
    try {
      const savedLang = window.localStorage.getItem(LANG_KEY);
      if (savedLang && SPEECH_LANGUAGES.some((l) => l.code === savedLang)) {
        setLanguage(savedLang);
      }
    } catch {
      // Ignore storage errors
    }
    return () => {
      stopRecRef.current?.();
      clearTimeout(autoFillTimerRef.current);
      cancelSpeech();
    };
  }, []);

  function handleLanguageChange(nextLang) {
    setLanguage(nextLang);
    try {
      window.localStorage.setItem(LANG_KEY, nextLang);
    } catch {
      // Ignore storage errors
    }
  }

  async function runParse(inputText) {
    const trimmed = String(inputText ?? text).trim();
    if (!trimmed) {
      setApiError("Please speak or type your surplus food details first.");
      return;
    }

    setApiError("");
    setUsedFallback(false);
    setStatus("processing");

    let parsed = null;
    let isLocalFallback = false;

    try {
      const res = await fetch("/api/parse-donation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, language }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error?.message || "AI assist could not parse that text.");
      }
      parsed = data;
    } catch (err) {
      setApiError(err?.message || "AI assist is unavailable right now.");
      parsed = parseDonationLocal(trimmed);
      isLocalFallback = true;
      setUsedFallback(true);
    }

    setUnderstood(parsed);
    onApplyParsed(parsed);

    const sentence = buildConfirmationSentence({
      items: parsed.items,
      cookedMinutesAgo: parsed.cooked_minutes_ago,
    });
    const fullConfirmation = isLocalFallback
      ? `Basic fill without AI. ${sentence}`
      : sentence;
    setConfirmationText(fullConfirmation);

    if (!muted) {
      speakText(fullConfirmation, language);
    }
    setStatus("done");
  }

  function handleStartMic() {
    cancelSpeech();
    clearTimeout(autoFillTimerRef.current);
    setVoiceUnavailableMsg("");
    setApiError("");

    if (!isSpeechRecognitionSupported()) {
      setVoiceUnavailableMsg("Voice is not available. Please type your details.");
      textareaRef.current?.focus();
      return;
    }

    setStatus("listening");
    stopRecRef.current = startSpeechRecognition({
      lang: language,
      onInterim: (liveText) => {
        latestTextRef.current = liveText;
        setText(liveText);
      },
      onFinal: (finalText) => {
        const merged = finalText || latestTextRef.current;
        if (merged) {
          latestTextRef.current = merged;
          setText(merged);
          autoFillTimerRef.current = setTimeout(() => {
            runParse(merged);
          }, 1000);
        } else {
          setStatus("idle");
        }
      },
      onError: () => {
        setStatus("idle");
        setVoiceUnavailableMsg("Voice is not available. Please type your details.");
        textareaRef.current?.focus();
      },
      onEnd: () => {
        setStatus((prev) => (prev === "listening" ? "idle" : prev));
      },
    });
  }

  function handleStopMic() {
    stopRecRef.current?.();
  }

  const missingLabels = (understood?.missing || []).map((m) =>
    m === "quantity_kg" ? "quantity" : m === "cooked_time" ? "cooked time" : "category"
  );

  return (
    <section className="saas-card p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold text-charcoal">
            Describe your surplus food
          </h2>
          <p className="text-xs text-secondary">
            Speak in English, Hindi, Kannada, Telugu, or Tamil — or type below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="voice-lang" className="sr-only">
            Speech language
          </label>
          <select
            id="voice-lang"
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="touch-target px-3 py-2 rounded-xl border border-border-subtle bg-white text-xs font-medium text-charcoal"
          >
            {SPEECH_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>

          {speechSupported ? (
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={muted}
              className="touch-target px-3 py-2 rounded-xl border border-border-subtle bg-white text-xs font-medium text-charcoal hover:border-emerald-primary inline-flex items-center gap-1.5"
            >
              {muted ? <SpeakerOffIcon /> : <SpeakerOnIcon />}
              <span>{muted ? "Unmute" : "Mute"}</span>
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-start gap-4">
        <div className="flex flex-col items-center gap-2 shrink-0">
          {status === "listening" ? (
            <button
              type="button"
              onClick={handleStopMic}
              aria-label="Stop listening"
              className="w-16 h-16 rounded-full bg-red-600 text-white flex items-center justify-center shadow-card ring-4 ring-red-200 motion-safe:animate-pulse"
            >
              <span className="w-4 h-4 rounded-sm bg-white" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleStartMic}
              aria-label="Tap to speak"
              className="w-16 h-16 rounded-full bg-emerald-primary text-white hover:bg-emerald-hover flex items-center justify-center shadow-card transition-colors"
            >
              <MicIcon className="w-7 h-7" />
            </button>
          )}
          <span className="text-[11px] font-semibold text-charcoal">
            {status === "listening" ? "Listening... Tap to stop" : "Tap to speak"}
          </span>
        </div>

        <div className="flex-1 space-y-2">
          <label htmlFor="surplus-voice-text" className="sr-only">
            Describe your surplus food
          </label>
          <textarea
            id="surplus-voice-text"
            ref={textareaRef}
            rows={3}
            maxLength={600}
            value={text}
            onChange={(e) => {
              latestTextRef.current = e.target.value;
              setText(e.target.value);
            }}
            placeholder="e.g. 15 kg veg biryani and 5 kg dal, cooked 30 minutes ago"
            className="w-full px-3.5 py-2.5 rounded-xl border border-border-subtle text-[18px] leading-snug text-charcoal"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={status === "processing"}
              onClick={() => runParse(text)}
              className="touch-target px-4 py-2 rounded-xl bg-emerald-primary text-white text-xs sm:text-sm font-semibold hover:bg-emerald-hover disabled:opacity-50 transition-colors inline-flex items-center gap-2"
            >
              {status === "processing" ? (
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full motion-safe:animate-spin" />
              ) : null}
              {status === "processing" ? "Filling form..." : "Fill the form"}
            </button>

            <span aria-live="polite" className="text-xs font-medium text-emerald-primary">
              {status === "listening" ? "Listening... speak clearly" : ""}
            </span>
          </div>
        </div>
      </div>

      {voiceUnavailableMsg ? (
        <div role="status" className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {voiceUnavailableMsg}
        </div>
      ) : null}

      {apiError ? (
        <div role="alert" className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
          {apiError}
          {usedFallback ? " — Basic fill (no AI). Please check every field." : ""}
        </div>
      ) : null}

      {confirmationText ? (
        <div aria-live="polite" className="p-3 rounded-xl bg-mint-soft border border-emerald-primary/25 text-xs text-emerald-deep font-medium">
          {confirmationText}
        </div>
      ) : null}

      {understood ? (
        <div className="p-4 rounded-xl bg-bg-alt border border-border-subtle space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-charcoal uppercase tracking-wide">
              What I understood
            </p>
            {usedFallback ? (
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[11px] font-semibold">
                Basic fill (no AI). Please check every field.
              </span>
            ) : null}
          </div>

          <ul className="divide-y divide-border-subtle text-xs">
            {understood.items.map((item, idx) => (
              <li key={idx} className="py-2 flex items-center justify-between gap-2">
                <span className="text-charcoal font-medium">
                  {item.name}
                  {item.note ? ` (${item.note})` : ""}
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-secondary">
                    {typeof item.quantity_kg === "number" ? `${item.quantity_kg} kg` : "kg missing"} ·{" "}
                    {item.category || "category missing"}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditItemRequest?.()}
                    aria-label={`Edit ${item.name} in form`}
                    className="p-1.5 rounded-lg border border-border-subtle text-charcoal hover:border-emerald-primary"
                  >
                    <PencilIcon />
                  </button>
                </div>
              </li>
            ))}
          </ul>

          {missingLabels.length > 0 ? (
            <p className="text-xs font-semibold text-amber-800">
              Please add: {missingLabels.join(" / ")}
            </p>
          ) : null}
        </div>
      ) : null}

      <p className="text-[11px] text-secondary">
        Your text is sent to Google&apos;s Gemini API to fill this form. Audio is processed by your browser&apos;s speech service.
      </p>
    </section>
  );
}

export { MUTE_KEY, isSpeechSynthesisSupported };
