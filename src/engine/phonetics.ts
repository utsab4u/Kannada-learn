/**
 * Phonetic utilities: Kannada script → ASCII transliteration, number words,
 * and a lenient "phonetic key" used for fuzzy comparison of spoken answers.
 *
 * Both Kannada script (what the speech recogniser returns) and ASCII transliteration
 * (what authors write / what typed-fallback players enter) collapse to the same key.
 */

const INDEPENDENT_VOWELS: Record<string, string> = {
  'ಅ': 'a', 'ಆ': 'aa', 'ಇ': 'i', 'ಈ': 'ee', 'ಉ': 'u', 'ಊ': 'oo', 'ಋ': 'ru', 'ೠ': 'roo',
  'ಎ': 'e', 'ಏ': 'e', 'ಐ': 'ai', 'ಒ': 'o', 'ಓ': 'o', 'ಔ': 'au',
};

const VOWEL_SIGNS: Record<string, string> = {
  'ಾ': 'aa', 'ಿ': 'i', 'ೀ': 'ee', 'ು': 'u', 'ೂ': 'oo', 'ೃ': 'ru', 'ೄ': 'roo',
  'ೆ': 'e', 'ೇ': 'e', 'ೈ': 'ai', 'ೊ': 'o', 'ೋ': 'o', 'ೌ': 'au',
};

const CONSONANTS: Record<string, string> = {
  'ಕ': 'k', 'ಖ': 'kh', 'ಗ': 'g', 'ಘ': 'gh', 'ಙ': 'n',
  'ಚ': 'ch', 'ಛ': 'chh', 'ಜ': 'j', 'ಝ': 'jh', 'ಞ': 'n',
  'ಟ': 't', 'ಠ': 'th', 'ಡ': 'd', 'ಢ': 'dh', 'ಣ': 'n',
  'ತ': 't', 'ಥ': 'th', 'ದ': 'd', 'ಧ': 'dh', 'ನ': 'n',
  'ಪ': 'p', 'ಫ': 'ph', 'ಬ': 'b', 'ಭ': 'bh', 'ಮ': 'm',
  'ಯ': 'y', 'ರ': 'r', 'ಱ': 'r', 'ಲ': 'l', 'ವ': 'v',
  'ಶ': 'sh', 'ಷ': 'sh', 'ಸ': 's', 'ಹ': 'h', 'ಳ': 'l', 'ೞ': 'l',
};

const VIRAMA = '್';
const NUKTA = '಼';
const ANUSVARA = 'ಂ';
const VISARGA = 'ಃ';
const KANNADA_DIGIT_ZERO = 0x0ce6;

/** True if the string contains any Kannada-script characters. */
export function hasKannada(text: string): boolean {
  return /[\u0C80-\u0CFF]/.test(text);
}

/**
 * Transliterates Kannada script into the project's ASCII scheme.
 * Non-Kannada characters are passed through unchanged, so mixed strings work.
 */
export function transliterate(text: string): string {
  const chars = [...text];
  let out = '';
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const code = ch.codePointAt(0) ?? 0;
    if (code >= KANNADA_DIGIT_ZERO && code <= KANNADA_DIGIT_ZERO + 9) {
      out += String(code - KANNADA_DIGIT_ZERO);
      continue;
    }
    if (INDEPENDENT_VOWELS[ch]) {
      out += INDEPENDENT_VOWELS[ch];
      continue;
    }
    const consonant = CONSONANTS[ch];
    if (consonant) {
      let j = i + 1;
      let base = consonant;
      if (chars[j] === NUKTA) {
        base = ch === 'ಫ' ? 'f' : ch === 'ಜ' ? 'z' : base;
        j++;
      }
      const next = chars[j];
      if (next === VIRAMA) {
        out += base;
        i = j;
      } else if (next && VOWEL_SIGNS[next]) {
        out += base + VOWEL_SIGNS[next];
        i = j;
      } else {
        out += base + 'a';
        i = j - 1;
      }
      continue;
    }
    if (ch === ANUSVARA) {
      const nextCons = CONSONANTS[chars[i + 1] ?? ''];
      out += !nextCons || /^[pbm]/.test(nextCons) ? 'm' : 'n';
      continue;
    }
    if (ch === VISARGA) {
      out += 'h';
      continue;
    }
    if (ch === VIRAMA || ch === NUKTA || ch === '\u200c' || ch === '\u200d') continue;
    out += ch;
  }
  return out;
}

// ASCII → Kannada script, used only to make TTS say the player's name (longest spellings first).
const TO_KN_VOWELS: readonly (readonly [string, string, string])[] = [
  ['aa', 'ಆ', 'ಾ'], ['ee', 'ಈ', 'ೀ'], ['ii', 'ಈ', 'ೀ'], ['oo', 'ಊ', 'ೂ'], ['uu', 'ಊ', 'ೂ'], ['ai', 'ಐ', 'ೈ'], ['au', 'ಔ', 'ೌ'],
  ['a', 'ಅ', ''], ['i', 'ಇ', 'ಿ'], ['u', 'ಉ', 'ು'], ['e', 'ಎ', 'ೆ'], ['o', 'ಒ', 'ೊ'],
];
const TO_KN_CONSONANTS: readonly (readonly [string, string])[] = [
  ['chh', 'ಛ'], ['kh', 'ಖ'], ['gh', 'ಘ'], ['ch', 'ಚ'], ['jh', 'ಝ'], ['th', 'ತ'], ['dh', 'ಧ'], ['ph', 'ಫ'], ['bh', 'ಭ'], ['sh', 'ಶ'],
  ['k', 'ಕ'], ['g', 'ಗ'], ['c', 'ಕ'], ['q', 'ಕ'], ['j', 'ಜ'], ['z', 'ಜ'], ['t', 'ತ'], ['d', 'ದ'], ['n', 'ನ'], ['p', 'ಪ'], ['f', 'ಫ'],
  ['b', 'ಬ'], ['m', 'ಮ'], ['y', 'ಯ'], ['r', 'ರ'], ['l', 'ಲ'], ['v', 'ವ'], ['w', 'ವ'], ['s', 'ಸ'], ['h', 'ಹ'],
];

/**
 * Best-effort phonetic spelling of a romanised name in Kannada script ("Utsab" → "ಉತ್ಸಬ್"),
 * so the Kannada voice pronounces it instead of spelling English letters. Other scripts pass through.
 */
export function toKannadaScript(text: string): string {
  if (!/^[\sA-Za-z'.-]+$/.test(text)) return text;
  return text
    .toLowerCase()
    .replace(/x/g, 'ks')
    .replace(/([^aeiou\s])y\b/g, '$1i') // "Andy" → "andi"
    .split(/\s+/)
    .map((word) => {
      let out = '';
      let afterConsonant = false;
      for (let i = 0; i < word.length; ) {
        const v = TO_KN_VOWELS.find(([a]) => word.startsWith(a, i));
        if (v) {
          out += afterConsonant ? v[2] : v[1];
          afterConsonant = false;
          i += v[0].length;
          continue;
        }
        const c = TO_KN_CONSONANTS.find(([a]) => word.startsWith(a, i));
        if (c) {
          out += (afterConsonant ? VIRAMA : '') + c[1];
          afterConsonant = true;
          i += c[0].length;
          continue;
        }
        i++; // apostrophes, dots, hyphens
      }
      return afterConsonant ? out + VIRAMA : out;
    })
    .join(' ');
}

const ONES = [
  'sonne', 'ondu', 'eradu', 'mooru', 'naalku', 'aidu', 'aaru', 'elu', 'entu', 'ombattu',
  'hattu', 'hannondu', 'hanneradu', 'hadimooru', 'hadinaalku', 'hadinaidu', 'hadinaaru',
  'hadinelu', 'hadinentu', 'hattombattu',
];
const TENS = ['', '', 'ippattu', 'moovattu', 'nalavattu', 'aivattu', 'aravattu', 'eppattu', 'embattu', 'tombattu'];
const HUNDREDS = ['', 'nooru', 'innooru', 'munnooru', 'naanooru', 'ainooru', 'aarunooru', 'elunooru', 'entunooru', 'ombainooru'];

/** Spells an integer (0–99,999) as colloquial Kannada number words in ASCII. */
export function numberToWords(n: number): string {
  if (!Number.isFinite(n) || n < 0 || n > 99_999) return String(n);
  if (n < 20) return ONES[n];
  if (n < 100) {
    const unit = n % 10;
    const tens = TENS[Math.floor(n / 10)];
    return unit === 0 ? tens : tens.slice(0, -1) + ONES[unit];
  }
  if (n < 1000) {
    const rest = n % 100;
    const hundreds = HUNDREDS[Math.floor(n / 100)];
    return rest === 0 ? hundreds : `${hundreds.slice(0, -1)}a ${numberToWords(rest)}`;
  }
  const thousands = Math.floor(n / 1000);
  const rest = n % 1000;
  const head = thousands === 1 ? 'saavira' : `${numberToWords(thousands)} saavira`;
  return rest === 0 ? head : `${head.slice(0, -1)}ada ${numberToWords(rest)}`;
}

/** Replaces digit sequences (incl. "1,500") with Kannada number words. */
function spellDigits(text: string): string {
  return text.replace(/\d[\d,]*/g, (m) => ` ${numberToWords(Number(m.replace(/,/g, '')))} `);
}

/** Ordered replacements that collapse distinctions learners (and recognisers) blur. */
const FOLDS: ReadonlyArray<readonly [RegExp, string]> = [
  [/chh|ch/g, 'C'],
  [/sh/g, 's'],
  [/zh/g, 'l'],
  [/th/g, 't'],
  [/dh/g, 'd'],
  [/kh/g, 'k'],
  [/gh/g, 'g'],
  [/ph|f/g, 'p'],
  [/bh/g, 'b'],
  [/jh/g, 'j'],
  [/c|q/g, 'k'],
  [/x/g, 'ks'],
  [/z/g, 'j'],
  [/w/g, 'v'],
  [/C/g, 'c'],
  [/ou/g, 'au'],
  [/([^aeiou\s])y(?=[aeiou])/g, '$1'],
  [/ee|ii|ie|ea/g, 'i'],
  [/oo|uu/g, 'u'],
  [/aa/g, 'a'],
  [/y(?=[ie])/g, ''],
  [/([^aeiou\s])h/g, '$1'],
  [/(.)\1+/g, '$1'],
];

/**
 * How common English loanwords are actually said in Bengaluru Kannada (and hence how the
 * kn-IN recogniser spells them). Applied to Latin-script tokens only.
 */
const LOANWORDS: Readonly<Record<string, string>> = {
  change: 'chenj', station: 'steshan', price: 'prais', laptop: 'laptap', prescription: 'priskripshan',
  ambulance: 'ambulens', upi: 'yupiai', phone: 'phon', time: 'taim', bike: 'baik', office: 'aphis',
  juice: 'joos', doctor: 'daktar', shop: 'shap', hospital: 'haspatal', bottle: 'batal', ticket: 'tiket',
  token: 'tokan', online: 'onlain', line: 'lain', late: 'let', meeting: 'miting', lunch: 'lanch',
  traffic: 'trafik', signal: 'signal', card: 'kard', cash: 'kyash', right: 'rait',
  left: 'lepht', straight: 'stret', stop: 'stap', parcel: 'parsal', plate: 'plet', menu: 'menyu',
  bill: 'bil', water: 'vatar', tea: 'ti', pillow: 'pilo', medicine: 'medisin', tablet: 'tyablet',
  weekend: 'vikend', movie: 'muvi', match: 'mach', cricket: 'kriket', road: 'rod',
  metro: 'metro', bus: 'bas', auto: 'ato', meter: 'mitar', last: 'last', please: 'plis', sorry: 'sari',
  okay: 'oke', ok: 'oke', thanks: 'thyanks', thank: 'thyank', you: 'yu', email: 'imel',
  manager: 'manejar', project: 'prajekt', deadline: 'dedlain', boss: 'bas', free: 'phri', plan: 'plan',
  party: 'parti', weather: 'vedar', recharge: 'richarj', key: 'ki', number: 'nambar', syrup: 'sirap',
  night: 'nait', good: 'gud', room: 'rum', morning: 'morning', birthday: 'barthde', happy: 'hyapi', fever: 'phivar', cold: 'kold', headache: 'hedek', scan: 'skan', report: 'riport',
};

/** Normalises a Latin-script token written with English orthography. */
function foldEnglish(token: string): string {
  const w = token.toLowerCase();
  const direct = LOANWORDS[w];
  if (direct) return direct;
  return w.replace(/tion/g, 'shan').replace(/sion/g, 'shan').replace(/c(?=[eiy])/g, 's').replace(/ey$/, 'i');
}

/**
 * Produces a lenient phonetic key for comparison.
 * Words stay space-separated (used for word-level feedback); compare with {@link compact}.
 */
export function phoneticKey(text: string): string {
  let s = text
    .split(/(\s+|[,.?!;:"'()-])/)
    .map((tok) => (hasKannada(tok) ? transliterate(tok) : foldEnglish(tok)))
    .join('')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  s = spellDigits(s.replace(/₹|\brs\.?|\brupees?\b/g, ' rupayi '));
  s = s.replace(/[^a-z\s]/g, ' ');
  for (const [re, rep] of FOLDS) s = s.replace(re, rep);
  return s
    .split(/\s+/)
    .filter(Boolean)
    // Kannada adds an enunciative final "u" to many words (bassu, meetaru); ignore it on both sides.
    .map((w) => (w.length > 2 ? w.replace(/u$/, '') : w))
    .join(' ');
}

/** Removes spaces so word-boundary differences do not matter. */
export function compact(key: string): string {
  return key.replace(/\s+/g, '');
}

/** Classic Levenshtein edit distance. */
export function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = new Array<number>(b.length + 1);
  let curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) prev[j] = j;
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[b.length];
}

/**
 * Edit distance of `needle` against the best-matching substring of `hay`
 * (leading/trailing extra words in `hay` are free). Used to tolerate fillers like "anna", "please".
 */
export function infixDistance(needle: string, hay: string): number {
  if (!needle.length) return 0;
  let prev = new Array<number>(hay.length + 1).fill(0);
  let curr = new Array<number>(hay.length + 1);
  for (let i = 1; i <= needle.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= hay.length; j++) {
      const cost = needle[i - 1] === hay[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return Math.min(...prev);
}

/** Similarity in [0,1] of two compact keys. */
export function similarity(a: string, b: string): number {
  const max = Math.max(a.length, b.length);
  return max === 0 ? 1 : 1 - editDistance(a, b) / max;
}
