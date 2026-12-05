/**
 * Speech recognition via the Web Speech API (kn-IN).
 * Note: in Chrome, audio is processed by the browser vendor's speech service.
 */

interface RecognitionAlternative {
  readonly transcript: string;
  readonly confidence: number;
}
interface RecognitionResultEvent {
  readonly results: ArrayLike<ArrayLike<RecognitionAlternative> & { readonly isFinal: boolean }>;
}
interface RecognitionErrorEvent {
  readonly error: string;
}
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | undefined {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
}

/** True if the browser can recognise speech. */
export function sttSupported(): boolean {
  return typeof window !== 'undefined' && !!ctor();
}

export interface ListenHandle {
  /** Resolves with recogniser alternatives (best first); empty if nothing was heard. */
  readonly result: Promise<string[]>;
  /** Stops listening and finalises the result. */
  stop(): void;
  /** Aborts without a result. */
  abort(): void;
}

/** Human-friendly message for recognition error codes. */
export function describeSttError(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow mic access in your browser settings.';
    case 'network':
      return 'Speech service unreachable. Check your connection, or switch to typed answers in Settings.';
    case 'audio-capture':
      return 'No microphone found.';
    case 'language-not-supported':
      return 'This browser cannot recognise Kannada. Use Chrome, or typed answers in Settings.';
    default:
      return `Speech recognition error (${code}).`;
  }
}

/** Starts a single-utterance recognition session. */
export function listen(lang = 'kn-IN', maxMs = 12000): ListenHandle {
  const Ctor = ctor();
  if (!Ctor) {
    return { result: Promise.reject(new Error('unsupported')), stop: () => undefined, abort: () => undefined };
  }
  const rec = new Ctor();
  rec.lang = lang;
  rec.continuous = false;
  rec.interimResults = false;
  rec.maxAlternatives = 5;
  let alternatives: string[] = [];
  let aborted = false;
  const result = new Promise<string[]>((resolve, reject) => {
    rec.onresult = (e) => {
      const list: string[] = [];
      for (let i = 0; i < e.results.length; i++) {
        const res = e.results[i];
        for (let j = 0; j < res.length; j++) list.push(res[j].transcript);
      }
      alternatives = list;
    };
    rec.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
      reject(new Error(e.error));
    };
    rec.onend = () => {
      clearTimeout(timer);
      resolve(aborted ? [] : alternatives);
    };
  });
  const timer = setTimeout(() => rec.stop(), maxMs);
  rec.start();
  return {
    result,
    stop: () => rec.stop(),
    abort: () => {
      aborted = true;
      rec.abort();
    },
  };
}
