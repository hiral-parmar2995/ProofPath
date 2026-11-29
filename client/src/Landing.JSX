import { useEffect, useRef, useState } from 'react';
import HeroScene from './HeroScene.jsx';
import './landing.css';

const STEPS = [
  ['Take a short diagnostic', 'Pick a role, rate what you think you know, then answer a few questions. Your claims stay grey until you show them.'],
  ['See the gap', 'Your demonstrated level is compared with what the role needs. Code does the arithmetic, so the gap is never a guess.'],
  ['Prove it to level up', 'Each step of your plan ends with a small task. Pass it and the skill lights up on your map.'],
];

const ANSWERS = [
  ['Where do I stand?', 'A map of every skill the role needs, with your claim next to what you demonstrated.'],
  ['What do I need?', 'A ranked list of gaps, biggest and most important first.'],
  ['What do I do next?', 'A week-by-week plan sized to your hours, with a reason for each step, checked links, projects and interview questions.'],
];

export default function Landing({ onStart }) {
  const prog = useRef(0);
  const [pct, setPct] = useState(0);

  useEffect(() => {
    let raf;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
        prog.current = p;
        setPct(Math.round(p * 100));
      });
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
  }, []);

  return (
    <div className="lp">
      <HeroScene progress={prog} />

      <header className="lp-nav">
        <span className="logo">ProofPath</span>
        <button className="ghost" onClick={onStart}>Log in</button>
      </header>

      <section className="lp-hero">
        <h1>Prove what you know. Plan what comes next.</h1>
        <p>Most career advice starts from what you say you can do. ProofPath starts from what you can show, then builds your plan around the difference.</p>
        <div className="actions">
          <button onClick={onStart}>Build my skill map</button>
          <a className="btnlink" href="#how">See how it works</a>
        </div>
      </section>

      <section id="how" className="lp-sec">
        <h2>How it works</h2>
        <ol className="lp-steps">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="panel"><span className="n">{i + 1}</span><h3>{t}</h3><p>{d}</p></li>
          ))}
        </ol>
      </section>

      <section className="lp-sec">
        <h2>Three questions, answered</h2>
        <div className="lp-answers">
          {ANSWERS.map(([q, a]) => (
            <div key={q} className="panel"><h3>{q}</h3><p>{a}</p></div>
          ))}
        </div>
      </section>

      <section className="lp-sec">
        <div className="panel lp-honest">
          <h2>What it does not do</h2>
          <p>It does not predict your career success. Levels are estimates from your answers and the work you submit, not verified credentials.</p>
          <p>AI explains and plans. Code decides your levels, your gaps and every link you see, so the AI cannot invent a skill or a URL.</p>
        </div>
      </section>

      <section className="lp-sec lp-cta">
        <h2>Light up your own map</h2>
        <button onClick={onStart}>Get started</button>
      </section>

      <aside className="lp-meter" aria-hidden="true">Map proven <b>{pct}%</b></aside>
    </div>
  );
}