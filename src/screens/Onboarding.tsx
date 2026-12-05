import { useState } from 'react';
import { useGame } from '../store/game';
import { AudioCheck } from '../components/AudioCheck';

/** First-run welcome: name, how the game works, and an audio check. */
export function Onboarding() {
  const finish = useGame((s) => s.finishOnboarding);
  const [name, setName] = useState('');

  return (
    <div className="screen onboarding">
      <div className="ob-logo">ಕ</div>
      <h1>Namma Kannada Quest</h1>
      <p className="lead">Learn to speak Bengaluru Kannada by talking your way through the city.</p>
      <ul className="ob-list">
        <li>
          <b>Listen and speak</b>: no reading or writing needed.
        </li>
        <li>
          <b>10 worlds and 260 levels</b>, from your PG room to darshinis, auto stands, Namma Metro and a trip to Nandi Hills.
        </li>
        <li>
          <b>Battles, timed rounds, missions and bosses</b>. Words come back for review just before you'd forget them.
        </li>
        <li>
          <b>Many right answers</b>. Say it your way: polite or casual, in different words, or with your own sentences.
        </li>
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          finish(name);
        }}
      >
        <label className="field">
          <span>What should NPCs call you?</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={24} autoFocus />
        </label>
        <div className="card">
          <AudioCheck />
        </div>
        <button className="btn btn-primary btn-wide btn-big">Hogona! (Let's go)</button>
      </form>
    </div>
  );
}
