type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

let activeRec: SpeechRecognitionLike | null = null;
let activeBtn: HTMLButtonElement | null = null;

function getCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function voiceSupported(): boolean {
  return typeof window !== "undefined" && Boolean(getCtor());
}

export function stopVoice(): void {
  if (activeRec) {
    try {
      activeRec.stop();
    } catch {
      // Ignore already stopped
    }
    activeRec = null;
  }
  if (activeBtn) {
    activeBtn.textContent = "🎤 Voice";
    activeBtn.classList.remove("recording");
    activeBtn = null;
  }
}

export function toggleVoice(button: HTMLButtonElement, target: HTMLTextAreaElement, lang: "en" | "hi" = "en"): void {
  if (activeBtn === button && activeRec) {
    stopVoice();
    return;
  }
  stopVoice();
  const Ctor = getCtor();
  if (!Ctor) {
    button.textContent = "Voice unavailable";
    button.disabled = true;
    return;
  }

  const rec = new Ctor();
  rec.continuous = true;
  rec.interimResults = true;
  rec.lang = lang === "hi" ? "en-IN" : "en-US";
  const prefix = target.value ? `${target.value.trim()} ` : "";
  let finalText = "";

  rec.onresult = (event) => {
    let interim = "";
    for (let i = 0; i < event.results.length; i += 1) {
      const res = event.results[i];
      if (res.isFinal) finalText += res[0].transcript;
      else interim += res[0].transcript;
    }
    target.value = `${prefix}${finalText}${interim}`.trimStart();
    target.dispatchEvent(new Event("input", { bubbles: true }));
  };
  rec.onerror = () => {
    stopVoice();
  };
  rec.onend = () => {
    if (activeRec === rec) stopVoice();
  };

  activeRec = rec;
  activeBtn = button;
  button.textContent = "■ Stop";
  button.classList.add("recording");
  try {
    rec.start();
  } catch {
    stopVoice();
  }
}
