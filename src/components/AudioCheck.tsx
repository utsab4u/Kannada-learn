import { useEffect, useState } from 'react';
import { describeSttError, listen, sttSupported } from '../speech/recognizer';
import { kannadaVoice, speak } from '../speech/tts';
import { hasKannada, transliterate } from '../engine/phonetics';
import { Icon } from './ui';

/** Lets the player verify Kannada TTS and speech recognition work in this browser. */
export function AudioCheck() {
  const [voice, setVoice] = useState(() => kannadaVoice()?.name);
  const [heard, setHeard] = useState<string>();
  const [listening, setListening] = useState(false);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const update = () => setVoice(kannadaVoice()?.name);
    window.speechSynthesis.addEventListener('voiceschanged', update);
    update();
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update);
  }, []);

  const testMic = () => {
    setListening(true);
    setHeard(undefined);
    listen('kn-IN', 6000)
      .result.then((alts) => setHeard(alts[0] ? `"${alts[0]}"${hasKannada(alts[0]) ? ` (${transliterate(alts[0])})` : ''}` : 'Nothing heard'))
      .catch((e: Error) => setHeard(describeSttError(e.message)))
      .finally(() => setListening(false));
  };

  return (
    <div className="audio-check">
      <div className="ac-row">
        <button className="btn" onClick={() => void speak('ನಮಸ್ಕಾರ! ಹೇಗಿದ್ದೀರಾ?', { rate: 0.9 })}>
          <Icon name="speaker" size={16} /> Test voice
        </button>
        <span className="small">
          {voice ? (
            <>Kannada voice: {voice}</>
          ) : (
            <span className="warn-text">
              No Kannada (kn-IN) voice found. Install one (Android: Google TTS → Kannada; macOS: System Settings → Accessibility → Spoken Content → Kannada) or add native recordings
              under /public/audio.
            </span>
          )}
        </span>
      </div>
      <div className="ac-row">
        <button className="btn" onClick={testMic} disabled={!sttSupported() || listening}>
          <Icon name="mic" size={16} /> {listening ? 'Listening…' : 'Test mic'}
        </button>
        <span className="small">
          {!sttSupported() ? <span className="warn-text">Speech recognition unsupported here — use Chrome or Edge, or type answers.</span> : (heard ?? 'Say "namaskaara"')}
        </span>
      </div>
    </div>
  );
}
