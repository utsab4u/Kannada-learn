import type { CSSProperties, ReactNode } from 'react';
import { breakdownOf, helperLang } from '../content';
import { t } from '../i18n';

const PATHS: Record<string, ReactNode> = {
  mic: (
    <>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" strokeWidth="2" stroke="currentColor" />
    </>
  ),
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  speaker: (
    <>
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" strokeWidth="2" stroke="currentColor" strokeLinecap="round" />
    </>
  ),
  slow: (
    <>
      <path d="M4 9h4l5-4v14l-5-4H4z" />
      <path d="M16 10.5a2.5 2.5 0 0 1 0 3" fill="none" strokeWidth="2" stroke="currentColor" strokeLinecap="round" />
    </>
  ),
  flame: <path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3-1-6 1-9z" />,
  coin: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 8h6M9 11h6M11 8c3 0 3 5 0 5l3.5 4" fill="none" stroke="#3a2a00" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  star: <path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8z" />,
  heart: <path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" />,
  lock: (
    <>
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3.2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  bulb: (
    <>
      <path d="M9 18h6M10 21h4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />,
  cross: <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />,
  keyboard: (
    <>
      <rect x="2" y="6" width="20" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M6 10h1M10 10h1M14 10h1M18 10h0M7 14h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  sword: (
    <path d="M14.5 3H21v6.5L10 20.5l-2-2-3 3-2.5-2.5 3-3-2-2zM6 14l4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
  chat: <path d="M4 5h16v11H9l-5 4z" />,
  ear: (
    <path
      d="M8 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0M11 10a2 2 0 0 1 4 0"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  ),
  book: <path d="M4 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-5a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h5z" />,
  repeat: (
    <path
      d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
  ),
  crown: <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" />,
  hammer: <path d="M4 20l9-9M11 5l4-2 6 6-2 4-3-3-3 3-3-3 3-3z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />,
  play: <path d="M7 4l13 8-13 8z" />,
};

/** Inline SVG icon. */
export function Icon({ name, size = 20, style, className }: { name: keyof typeof PATHS | string; size?: number; style?: CSSProperties; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" style={style} className={className} aria-hidden="true">
      {PATHS[name]}
    </svg>
  );
}

/** Icon representing each level kind. */
export const KIND_ICON: Record<string, string> = {
  learn: 'book',
  listen: 'ear',
  battle: 'sword',
  timed: 'clock',
  mission: 'chat',
  review: 'repeat',
  build: 'hammer',
  freetalk: 'chat',
  boss: 'crown',
};

/** Horizontal progress meter. */
export function Meter({ value, max, color, height = 8, label }: { value: number; max: number; color?: string; height?: number; label?: string }) {
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="meter" style={{ height }} role="progressbar" aria-valuenow={value} aria-valuemax={max} aria-label={label}>
      <div className="meter-fill" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/** Row of hearts (lives). */
export function Hearts({ n, max }: { n: number; max: number }) {
  return (
    <span className="hearts" aria-label={t('{n} of {max} hearts', { n, max })}>
      {Array.from({ length: max }, (_, i) => (
        <Icon key={i} name="heart" size={18} className={i < n ? 'heart-on' : 'heart-off'} />
      ))}
    </span>
  );
}

/** Three-star rating. */
export function Stars({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span className="stars" aria-label={t('{n} stars', { n })}>
      {[0, 1, 2].map((i) => (
        <Icon key={i} name="star" size={size} className={i < n ? 'star-on' : 'star-off'} />
      ))}
    </span>
  );
}

/** Countdown bar for timed answers. */
export function TimerBar({ left, total }: { left: number; total: number }) {
  const low = left / total < 0.3;
  return (
    <div className={`timer ${low ? 'timer-low' : ''}`}>
      <Icon name="clock" size={14} />
      <Meter value={left} max={total} height={6} color={low ? 'var(--red)' : 'var(--yellow)'} label={t('time left')} />
      <span className="timer-num">{Math.ceil(left)}s</span>
    </div>
  );
}

/** Coloured initials avatar for NPCs. */
export function Avatar({ name, color, size = 44 }: { name: string; color?: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  let hue = 0;
  for (const ch of name) hue = (hue * 31 + ch.charCodeAt(0)) % 360;
  return (
    <div className="avatar" style={{ width: size, height: size, background: color ?? `hsl(${hue} 55% 42%)`, fontSize: size * 0.38 }}>
      {initials}
    </div>
  );
}

/** Word-by-word Hinglish breakdown chips for a Kannada phrase; renders nothing when unavailable. */
export function Breakdown({ tr }: { tr: string }) {
  const parts = breakdownOf(tr);
  if (!parts) return null;
  return (
    <div className="breakdown">
      {parts.map(([kn, hi], i) => (
        <span key={i} className="bd-chip">
          <b>{kn}</b> = {hi}
        </span>
      ))}
    </div>
  );
}

const CHEATS: readonly (readonly [string, string, string])[] = [
  ['Verb at the end', 'same as Hindi', 'nanage neeru beku = mujhe paani chahiye'],
  ['-ge / -kke / -ige', 'ko', 'manege = ghar ko · nanage = mujhe'],
  ['-alli', 'mein', 'maneyalli = ghar mein'],
  ['-inda', 'se', 'maneyinda = ghar se'],
  ['nanna / nimma', 'mera / aapka', 'nanna hesaru = mera naam'],
  ['beku / beda', 'chahiye / nahi chahiye', 'coffee beda = coffee nahi chahiye'],
  ['ide / illa', 'hai / nahi hai', 'neeru ide = paani hai'],
  ['neevu / neenu', 'aap / tum', 'neevu hegiddeera? = aap kaise ho?'],
  ['banni, heli (-i) / baa, helu', 'aaiye, boliye / aao, bolo', ''],
  ['…-aa? at the end', 'kya …?', 'beka? = chahiye kya?'],
];

/** Collapsible Kannada ↔ Hindi pattern table; only shown when the helper language is Hinglish. */
export function CheatSheet() {
  if (helperLang() !== 'hinglish') return null;
  return (
    <details className="cheat">
      <summary>{t('Kannada ↔ Hindi patterns')}</summary>
      <table>
        <thead>
          <tr>
            <th>{t('Kannada')}</th>
            <th>{t('Hindi')}</th>
            <th>{t('Example')}</th>
          </tr>
        </thead>
        <tbody>
          {CHEATS.map(([kn, hi, ex]) => (
            <tr key={kn}>
              <td>{t(kn)}</td>
              <td>{t(hi)}</td>
              <td>{ex}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/** Two-option helper-language picker (English / Hinglish). */
export function HelperLangPicker({ value, onChange }: { value: 'en' | 'hinglish' | undefined; onChange: (v: 'en' | 'hinglish') => void }) {
  const cur = value ?? 'en';
  return (
    <div className="field">
      <span>{t('Helper language')}</span>
      <div className="row gap">
        {(['en', 'hinglish'] as const).map((v) => (
          <button key={v} type="button" className={`btn ${cur === v ? 'btn-primary' : ''}`} aria-pressed={cur === v} onClick={() => onChange(v)}>
            {v === 'en' ? 'English' : 'Hinglish (Hindi in English letters)'}
          </button>
        ))}
      </div>
    </div>
  );
}
