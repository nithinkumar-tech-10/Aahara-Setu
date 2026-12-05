/**
 * Browser Web Speech API helpers (SpeechRecognition + speechSynthesis).
 * Zero external packages.
 */

export const SPEECH_LANGUAGES = [
  { code: "en-IN", label: "English (India)" },
  { code: "hi-IN", label: "Hindi" },
  { code: "kn-IN", label: "Kannada" },
  { code: "te-IN", label: "Telugu" },
  { code: "ta-IN", label: "Tamil" },
];

export function isSpeechRecognitionSupported() {
  if (typeof window === "undefined") return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported() {
  if (typeof window === "undefined") return false;
  return Boolean(window.speechSynthesis && typeof window.SpeechSynthesisUtterance !== "undefined");
}

/**
 * Compute time-left confirmation sentence from parsed items & cooked time.
 * Rounds remaining minutes down to nearest 5 minutes.
 */
export function buildConfirmationSentence({ items = [], cookedMinutesAgo = null }) {
  const parts = items
    .map((item) => {
      if (typeof item.quantity_kg === "number") {
        return `${item.quantity_kg} kilograms of ${item.name}`;
      }
      return item.name;
    })
    .filter(Boolean);

  const itemsPhrase =
    parts.length > 1
      ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`
      : parts[0] || "your surplus food";

  if (cookedMinutesAgo === null || cookedMinutesAgo === undefined) {
    return `Got it. ${itemsPhrase}. Please tell me when it was cooked.`;
  }

  const remaining = 150 - Number(cookedMinutesAgo);
  if (remaining <= 0) {
    return `Got it. ${itemsPhrase}. This food is past the 2.5-hour safe window and cannot be donated.`;
  }

  const roundedDown5 = Math.floor(remaining / 5) * 5;
  const hrs = Math.floor(roundedDown5 / 60);
  const mins = roundedDown5 % 60;
  let timePhrase = "";
  if (hrs > 0 && mins > 0) timePhrase = `about ${hrs} hour${hrs > 1 ? "s" : ""} and ${mins} minutes`;
  else if (hrs > 0) timePhrase = `about ${hrs} hour${hrs > 1 ? "s" : ""}`;
  else timePhrase = `about ${Math.max(5, roundedDown5)} minutes`;

  return `Got it. ${itemsPhrase}. Cooked ${cookedMinutesAgo} minutes ago, so ${timePhrase} are left for safe donation. Please check the form.`;
}

export function cancelSpeech() {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore browser speech errors
  }
}

export function speakText(text, lang = "en-IN") {
  if (!isSpeechSynthesisSupported() || !text) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new window.SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices() || [];
    const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
    const enIn = voices.find((v) => v.lang.toLowerCase() === "en-in");
    const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith("en"));
    utterance.voice = exact || enIn || anyEn || null;
    utterance.lang = (utterance.voice && utterance.voice.lang) || lang || "en-IN";
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore browser speech errors
  }
}

export function startSpeechRecognition({
  lang = "en-IN",
  onInterim,
  onFinal,
  onError,
  onEnd,
}) {
  if (!isSpeechRecognitionSupported()) {
    onError?.("unsupported");
    return () => {};
  }

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRec();
  recognition.lang = lang;
  recognition.continuous = true;
  recognition.interimResults = true;

  let finalTranscript = "";
  let stopped = false;

  const maxTimer = setTimeout(() => {
    stop();
  }, 60_000);

  let silenceTimer = setTimeout(() => {
    stop();
  }, 4_000);

  function resetSilence() {
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      stop();
    }, 4_000);
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    clearTimeout(maxTimer);
    clearTimeout(silenceTimer);
    try {
      recognition.stop();
    } catch {
      // Ignore
    }
  }

  recognition.onresult = (event) => {
    resetSilence();
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      if (res.isFinal) {
        finalTranscript += `${res[0].transcript} `;
      } else {
        interim += res[0].transcript;
      }
    }
    onInterim?.((finalTranscript + interim).trim());
  };

  recognition.onerror = (event) => {
    clearTimeout(maxTimer);
    clearTimeout(silenceTimer);
    stopped = true;
    onError?.(event.error || "speech_error");
  };

  recognition.onend = () => {
    clearTimeout(maxTimer);
    clearTimeout(silenceTimer);
    stopped = true;
    onFinal?.(finalTranscript.trim());
    onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    clearTimeout(maxTimer);
    clearTimeout(silenceTimer);
    onError?.("busy");
  }

  return stop;
}
