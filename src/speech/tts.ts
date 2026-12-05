/**
 * Text-to-speech. Preference order:
 *   1. Native-speaker recording (VocabItem.audio) — the validated pronunciation source.
 *   2. An installed Kannada (kn-IN) system voice.
 *   3. Best effort: utterance tagged kn-IN (some platforms route it to a network voice).
 */

let cachedVoices: SpeechSynthesisVoice[] = [];

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof speechSynthesis === 'undefined') return [];
  const v = speechSynthesis.getVoices();
  if (v.length) cachedVoices = v;
  return cachedVoices;
}

if (typeof speechSynthesis !== 'undefined') {
  loadVoices();
  speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
}

/** The best installed Kannada voice, if any. */
export function kannadaVoice(): SpeechSynthesisVoice | undefined {
  const voices = loadVoices().filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('kn'));
  return voices.find((v) => /google|natural|enhanced|premium/i.test(v.name)) ?? voices[0];
}

/** True if speech synthesis exists at all. */
export function ttsSupported(): boolean {
  return typeof speechSynthesis !== 'undefined';
}

let currentAudio: HTMLAudioElement | null = null;
/** Held so Chrome cannot garbage-collect a playing utterance (which silently drops its onend). */
let liveUtterance: SpeechSynthesisUtterance | null = null;
/** Incremented per speak()/stop so a superseded call never flips the speaking flag. */
let generation = 0;
let speakingNow = false;
const listeners = new Set<() => void>();

function setSpeaking(value: boolean): void {
  if (speakingNow === value) return;
  speakingNow = value;
  listeners.forEach((l) => l());
}

/** True while app-initiated speech/audio is playing. */
export function isSpeaking(): boolean {
  return speakingNow;
}

/** Subscribes to speaking-state changes (useSyncExternalStore-compatible). */
export function subscribeSpeaking(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Stops any speech or audio playback. */
export function stopSpeaking(): void {
  generation++;
  if (ttsSupported()) speechSynthesis.cancel();
  currentAudio?.pause();
  currentAudio = null;
  liveUtterance = null;
  setSpeaking(false);
}

function playFile(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const audio = new Audio(`${import.meta.env.BASE_URL}${src.replace(/^\//, '')}`);
    currentAudio = audio;
    audio.onended = () => resolve(true);
    audio.onerror = () => resolve(false);
    audio.play().catch(() => resolve(false));
  });
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** One utterance attempt. Resolves true if the engine actually started speaking. */
function utter(text: string, rate: number): Promise<boolean> {
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'kn-IN';
    const voice = kannadaVoice();
    if (voice) u.voice = voice;
    u.rate = rate;
    liveUtterance = u;
    let started = false;
    const finish = (ok: boolean) => {
      clearTimeout(startTimer);
      clearTimeout(endTimer);
      if (liveUtterance === u) liveUtterance = null;
      resolve(ok);
    };
    // Chrome can wedge (speaking=true forever, no onstart): give up on this attempt fast.
    const startTimer = setTimeout(() => !started && finish(false), 1200);
    // Safety net: some engines never fire onend.
    const endTimer = setTimeout(() => finish(true), 2500 + text.length * 200);
    u.onstart = () => {
      started = true;
      clearTimeout(startTimer);
    };
    u.onend = () => finish(true);
    u.onerror = () => finish(started);
    speechSynthesis.speak(u);
  });
}

async function speakSynth(text: string, rate: number, gen: number): Promise<void> {
  if (!ttsSupported() || !text) return;
  for (let attempt = 0; attempt < 2 && gen === generation; attempt++) {
    // Chrome silently drops speak() issued in the same tick as cancel(); let the cancel settle.
    speechSynthesis.cancel();
    await wait(60);
    if (gen !== generation || (await utter(text, rate))) return;
  }
  // shortcut: console-only signal; a wedged Chrome speech engine survives reloads and needs a Chrome restart.
  if (gen === generation) console.warn('[tts] speech engine did not start; Chrome speech synthesis may be stuck (restart Chrome)');
}

/**
 * Speaks Kannada text (or plays its recording). Resolves when finished.
 * @param kn Kannada script
 * @param opts.audio optional recording path
 */
export async function speak(kn: string, opts: { rate?: number; audio?: string } = {}): Promise<void> {
  stopSpeaking();
  const gen = generation;
  setSpeaking(true);
  try {
    if (opts.audio && (await playFile(opts.audio))) return;
    if (gen === generation) await speakSynth(kn, opts.rate ?? 0.9, gen);
  } finally {
    if (gen === generation) setSpeaking(false);
  }
}
