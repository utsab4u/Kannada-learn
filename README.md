# Namma Kannada Quest 🗣️🛺

**Play it: https://utsab4u.github.io/Kannada-learn/** (open it in Chrome and allow the microphone)

A voice-first RPG for learning **spoken Bengaluru Kannada**. No reading or writing needed: you listen, speak and talk your way through 260 levels in 10 worlds based on everyday life in Bengaluru. You'll order at a darshini, haggle with auto drivers, shop at KR Market and chat in Cubbon Park.

## Quick start

```bash
npm install
npm run dev          # http://127.0.0.1:5173
```

Open it in **Chrome**, the only mainstream browser with Kannada (`kn-IN`) speech recognition, and allow the microphone. If speech recognition isn't available, you can type your answers in ASCII transliteration instead.

```bash
npm run typecheck    # tsc --noEmit
npm run check:content  # curriculum structure + words used before they're taught (--verbose lists them)
npm run build        # production build → dist/
```

Every push to `main` deploys to GitHub Pages through `.github/workflows/pages.yml`. The build uses relative asset paths (`base: './'`), so it works under `/Kannada-learn/`.

## How it plays

| World | Setting | Focus |
|---|---|---|
| 1 Namma Mane | PG in Koramangala | greetings, self-intro, yes/no, family, numbers 1–10 |
| 2 Darshini Diaries | self-service eatery | food & drink, ordering, "eshtu aaytu?" |
| 3 Auto Stand Showdown | Majestic / Indiranagar | places, directions, meter, bargaining |
| 4 KR Market Mayhem | KR Market | produce, colours, quantities, haggling |
| 5 Namma Metro Mission | Metro + BMTC | stations, time, asking for help |
| 6 Tech Park Tales | ORR office | days, future tense, meetings, excuses |
| 7 Cubbon Park Weekends | social | hobbies, weather, feelings, past tense |
| 8 Gandhi Bazaar Festivals | Ugadi, Dasara, Parishe | culture, wishes, narration |
| 9 Jayanagar Health Check | clinic / pharmacy | body, symptoms, conditionals |
| 10 Nandi Hills Road Trip | mastery | opinions, reasons, long open conversations |

Each world has **26 levels** that run in order: learn → practise → apply → review → master.

- **Kali (Learn)**: hear new phrases and say them back
- **Kelu (Listen)**: hear Kannada and pick the meaning
- **Vocab Battle**: answer quickly to beat enemies like the *Silk Board Signal Rakshasa*
- **Rush Hour**: timed rounds
- **Mission**: scripted conversations with NPCs
- **Sentence Forge**: build your own sentences, e.g. *nanage {any food you know} beku*
- **Revision**: spaced-repetition review of words you're about to forget
- **Free Talk**: an unscripted conversation with goals you can complete in any order
- **Boss**: a long conversation under pressure; beating it unlocks the next world

You also get XP, player levels, coins, stars, daily goals, streaks with freezes, and **adaptive difficulty**. A skill rating from 1 to 5 adjusts how strict the matching is, timers, how visible hints are, and how fast NPCs speak.

**Helper language: English or Hinglish.** Instructions, meanings and tips can be shown in Hinglish (Hindi in English letters), set during onboarding or in Settings. Kannada and Hindi share sentence structure (verb at the end, endings after words), so Hinglish mode also shows word-by-word breakdowns (`nanage = mujhe · neeru = paani · beku = chahiye`) and a *Kannada ↔ Hindi patterns* cheat sheet (-ge = ko, -alli = mein, beku = chahiye…). The translations live in `src/content/hi/<world>.ts`, keyed by the English text; anything not translated falls back to English. On-screen text is translated in `src/i18n.ts`.

## How answers are judged (no LLM required)

Every prompt lists its accepted answers using a small pattern syntax:

```
(a|b)     alternatives        [x]   optional        {FOOD}   any word in a category
e.g.  [nanage] ondu {DRINK} (kodi|kodu|beku)
{NAME}    your own name: NPCs address you by it (spoken in Kannada script), and when you say it,
          any name counts, because speech recognition often garbles names.
```

The speech recogniser returns Kannada script. That script and the authored ASCII patterns are both converted to a lenient **phonetic key**, which ignores differences in vowel length, aspiration and retroflex sounds. Every alternative the recogniser heard is then fuzzy-matched against every accepted version of the answer. As a result:

- polite and casual forms, loanwords ("coffee", "meter haaki") and different wordings are all accepted
- feedback is per word ("you said X; the natural way is Y") and includes notes on register and culture
- everything runs offline in the browser, gives the same result every time, and costs nothing

Free-talk NPCs work out which **intent** you meant, matching against every accepted way of saying it. You can reach the goals in any order and in your own words.

**Optional:** in Settings you can enable an OpenAI-compatible LLM (off by default) as a fallback for free-talk lines the intent matcher can't understand. It uses your own API key, which is stored in `localStorage` on your device. Only the recognised words you said and the scene's context are sent, never your progress data.

## Project layout

```
src/
  types.ts              content schema + pattern syntax + transliteration scheme
  content/worlds/*.ts   the curriculum: 10 worlds, ~400 items, dialogues, builds, free talk
  engine/               patterns, phonetics, evaluate, conversation, srs, difficulty, xp, levels, llm
  speech/               recognizer (Web Speech API, kn-IN) + tts (recording → kn-IN voice)
  store/game.ts         persisted state (zustand + localStorage)
  screens/, components/ UI
public/audio/           (empty) native-speaker recordings go here
```

## Curriculum status ⚠️

All content is written in colloquial Bengaluru Kannada, but **none of it has been reviewed by a native speaker yet**: every item is marked `validated: false`. To help:

1. Check items in `src/content/worlds/<world>.ts`: the Kannada script, the transliteration, the accepted alternatives and the notes.
2. Set `validated: true` on entries you've checked.
3. Optionally record clips to `public/audio/<world>/<slug>.mp3` and set `audio` on the item. Recordings are played in preference to synthesised speech.

To add content, follow the schema in `src/types.ts`. Levels are generated automatically: each world needs 5 vocab groups, a mission, a mission and a boss (in that order), at least 6 build prompts and 1 free-talk scenario.

## Known limitations

- Speech recognition is Chrome-only, and Chrome sends the audio to Google's speech service.
- Speech output uses a system Kannada voice if one is installed (on macOS: *Soumya*). Chrome's speech engine occasionally gets stuck; if Play goes silent, restart Chrome.
- There are no automated tests yet.
- Progress is stored only in this browser; there are no accounts and no sync.
