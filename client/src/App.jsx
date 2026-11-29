import { useEffect, useState } from 'react';
import Scene3D from './Scene3D.jsx';
import Landing from './Landing.jsx';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

async function api(path, method = 'GET', body) {
  const token = localStorage.getItem('token');
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) window.dispatchEvent(new Event('auth-expired'));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const LEVELS = ['Not shown', 'Foundation', 'Working', 'Job-ready'];
const CLAIM = ['None', 'Beginner', 'Working', 'Strong'];

function Ring({ value, max, label }) {
  const r = 34, c = 2 * Math.PI * r, p = max ? value / max : 0;
  return (
    <div className="ring">
      <svg viewBox="0 0 84 84" aria-hidden="true">
        <circle cx="42" cy="42" r={r} className="ring-bg" />
        <circle cx="42" cy="42" r={r} className="ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - p)} />
      </svg>
      <b>{label}</b>
    </div>
  );
}

function Pips({ claimed = 0, current, target }) {
  return (
    <div className="pips" aria-label={`Claimed ${claimed}, demonstrated ${current ?? 'not assessed'}, target ${target}`}>
      {[1, 2, 3].map((n) => (
        <i key={n} className={`pip ${current >= n ? 'on' : ''} ${claimed >= n ? 'claimed' : ''} ${target === n ? 'tgt' : ''}`} />
      ))}
    </div>
  );
}

const Badge = ({ source }) => (
  <span className={`badge ${source === 'ai' ? 'ai' : 'fb'}`}>{source === 'ai' ? 'Written by AI' : 'Rule-based plan'}</span>
);

/* ---------------- Login / register ---------------- */
function AuthScreen({ onDone }) {
  const [mode, setMode] = useState('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api(`/auth/${mode}`, 'POST', { email, password });
      localStorage.setItem('token', r.token);
      if (r.userId) localStorage.setItem('userId', r.userId); else localStorage.removeItem('userId');
      onDone();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <div className="landing">
      <section className="stage">
        <Scene3D />
        <div className="pitch">
          <h1>Prove what you know. Plan what comes next.</h1>
          <p>Log in to pick up where you left off, or create an account to start your skill map.</p>
        </div>
      </section>
      <section className="panel wizard">
        <h2>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h2>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'} onKeyDown={(e) => e.key === 'Enter' && submit()} /></label>
        {mode === 'register' && <p className="mute small">Use at least 8 characters.</p>}
        {err && <p className="err">{err}</p>}
        <div className="actions">
          <button disabled={busy || !email || !password} onClick={submit}>{busy ? 'Please wait...' : mode === 'login' ? 'Log in' : 'Create account'}</button>
          <button className="ghost" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr(''); }}>
            {mode === 'login' ? 'I need an account' : 'I already have an account'}
          </button>
        </div>
      </section>
    </div>
  );
}

/* ---------------- Onboarding wizard ---------------- */
function Onboarding({ onDone }) {
  const [catalog, setCatalog] = useState(null);
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: '', education: '', interests: '', hoursPerWeek: 8, targetWeeks: 8, targetRoleId: '' });
  const [claims, setClaims] = useState({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/catalog').then(setCatalog).catch((e) => setErr(e.message)); }, []);

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const { user } = await api('/users', 'POST', {
        name: f.name,
        education: f.education,
        interests: f.interests.split(',').map((s) => s.trim()).filter(Boolean),
        selfReportedSkills: Object.entries(claims).map(([skillId, claimedLevel]) => ({ skillId, claimedLevel })),
        hoursPerWeek: Number(f.hoursPerWeek),
        targetWeeks: Number(f.targetWeeks),
        targetRoleId: f.targetRoleId || null,
      });
      localStorage.setItem('userId', user._id);
      onDone();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  return (
    <div className="landing">
      <section className="stage">
        <Scene3D />
        <div className="pitch">
          <h1>Prove what you know. Plan what comes next.</h1>
          <p>Skills you claim stay grey until you show them. Answer a short diagnostic and watch your map light up.</p>
        </div>
      </section>

      <section className="panel wizard">
        <div className="steps" aria-label={`Step ${step + 1} of 3`}>
          {[0, 1, 2].map((n) => <i key={n} className={n <= step ? 'on' : ''} />)}
        </div>

        {!catalog ? <p className="mute">{err || 'Loading...'}</p> : (
          <>
            {step === 0 && (
              <div className="fade">
                <h2>Who are you?</h2>
                <label>Name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus /></label>
                <label>Education<input placeholder="B.Tech CSE, 3rd year" value={f.education} onChange={(e) => setF({ ...f, education: e.target.value })} /></label>
                <label>Interests, separated by commas<input placeholder="data, problem solving" value={f.interests} onChange={(e) => setF({ ...f, interests: e.target.value })} /></label>
              </div>
            )}

            {step === 1 && (
              <div className="fade">
                <h2>What do you think you know?</h2>
                <p className="mute">Tap a skill to set your own rating. These are claims, and the diagnostic will test them.</p>
                <div className="chips">
                  {catalog.skills.map((s) => {
                    const v = claims[s.id] || 0;
                    return (
                      <button key={s.id} className={`chip ${v ? 'set' : ''}`}
                        onClick={() => setClaims((c) => { const n = { ...c }; const next = (v + 1) % 4; if (next) n[s.id] = next; else delete n[s.id]; return n; })}>
                        {s.name}<small>{CLAIM[v]}</small>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="fade">
                <h2>Where do you want to go?</h2>
                <div className="roles">
                  <button className={`role ${f.targetRoleId === '' ? 'sel' : ''}`} onClick={() => setF({ ...f, targetRoleId: '' })}>
                    <b>Not sure yet</b><span>We will suggest roles that fit you.</span>
                  </button>
                  {catalog.roles.map((r) => (
                    <button key={r.id} className={`role ${f.targetRoleId === r.id ? 'sel' : ''}`} onClick={() => setF({ ...f, targetRoleId: r.id })}>
                      <b>{r.name}</b><span>{r.description}</span>
                    </button>
                  ))}
                </div>
                <label>Hours per week: <b>{f.hoursPerWeek}</b>
                  <input type="range" min="2" max="40" value={f.hoursPerWeek} onChange={(e) => setF({ ...f, hoursPerWeek: e.target.value })} /></label>
                <label>Weeks available: <b>{f.targetWeeks}</b>
                  <input type="range" min="2" max="26" value={f.targetWeeks} onChange={(e) => setF({ ...f, targetWeeks: e.target.value })} /></label>
              </div>
            )}

            {err && <p className="err">{err}</p>}
            <div className="actions">
              {step > 0 && <button className="ghost" onClick={() => setStep(step - 1)}>Back</button>}
              {step < 2
                ? <button disabled={step === 0 && !f.name.trim()} onClick={() => setStep(step + 1)}>Continue</button>
                : <button disabled={busy} onClick={submit}>{busy ? 'Saving...' : 'Start my map'}</button>}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

/* ---------------- Choose role ---------------- */
function ChooseRole({ userId, user, onDone }) {
  const [catalog, setCatalog] = useState(null);
  const [sugg, setSugg] = useState(user.recommendedPaths || []);
  const [source, setSource] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { api('/catalog').then(setCatalog); }, []);
  const suggest = async () => {
    setBusy(true); setErr('');
    try { const r = await api(`/users/${userId}/recommend`, 'POST'); setSugg(r.suggestions); setSource(r.source); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const pick = async (roleId) => { await api(`/users/${userId}/role`, 'PATCH', { roleId }); onDone(); };
  if (!catalog) return null;
  const name = (id) => catalog.roles.find((r) => r.id === id)?.name || id;

  return (
    <div className="focus">
      <div className="panel wide">
        <h2>Pick a path</h2>
        <p className="mute">Suggestions come from what you told us. They are guidance, not a prediction.</p>
        <button onClick={suggest} disabled={busy}>{busy ? 'Matching...' : 'Suggest roles for me'}</button>
        {err && <p className="err">{err}</p>}
        {source && <p><Badge source={source} /></p>}
        <div className="roles">
          {sugg.map((s) => (
            <button key={s.roleId} className="role sel" onClick={() => pick(s.roleId)}>
              <b>{name(s.roleId)}</b><span>{s.fitReason}</span><em>First step: {s.firstStep}</em>
            </button>
          ))}
        </div>
        <h3>Or choose yourself</h3>
        <div className="roles">
          {catalog.roles.map((r) => (
            <button key={r.id} className="role" onClick={() => pick(r.id)}><b>{r.name}</b><span>{r.description}</span></button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Assessment (focus mode) ---------------- */
function Assessment({ userId, onDone }) {
  const [qs, setQs] = useState(null);
  const [note, setNote] = useState('');
  const [i, setI] = useState(0);
  const [answers, setAnswers] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => { api(`/assess/${userId}/questions`).then((d) => { setQs(d.questions); setNote(d.note); }).catch((e) => setErr(e.message)); }, [userId]);
  if (!qs) return <div className="focus"><p className="mute">{err || 'Loading questions...'}</p></div>;

  const q = qs[i];
  const set = (v) => setAnswers({ ...answers, [q.id]: String(v) });
  const submit = async () => {
    setBusy(true); setErr('');
    try {
      await api(`/assess/${userId}/submit`, 'POST', { answers: Object.entries(answers).map(([questionId, answer]) => ({ questionId, answer })) });
      onDone();
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  if (busy) return (
    <div className="focus center"><div className="scan"><Scene3D /></div><h2>Grading your answers and building your plan</h2></div>
  );

  return (
    <div className="focus">
      <div className="panel wide">
        <div className="qhead">
          <Ring value={i + 1} max={qs.length} label={`${i + 1}/${qs.length}`} />
          <div><span className="tag">{q.skillName}</span><p className="mute">{q.type === 'mcq' ? 'Choose one' : 'Write a short answer'}</p></div>
        </div>
        <div key={q.id} className="swap">
          <h2 className="qtext">{q.prompt}</h2>
          {q.type === 'mcq'
            ? q.options.map((o, idx) => (
                <button key={idx} className={`opt ${answers[q.id] === String(idx) ? 'sel' : ''}`} onClick={() => set(idx)}>
                  <b>{'ABCD'[idx]}</b><span>{o}</span>
                </button>
              ))
            : <textarea rows="6" value={answers[q.id] || ''} onChange={(e) => set(e.target.value)} placeholder="Write in your own words..." />}
        </div>
        {err && <p className="err">{err}</p>}
        <div className="actions">
          <button className="ghost" disabled={i === 0} onClick={() => setI(i - 1)}>Back</button>
          {i < qs.length - 1
            ? <button onClick={() => setI(i + 1)}>{answers[q.id] ? 'Next question' : 'Skip'}</button>
            : <button disabled={!Object.keys(answers).length} onClick={submit}>Submit answers</button>}
        </div>
        <p className="mute small">{note} Skipped questions stay not assessed.</p>
      </div>
    </div>
  );
}

/* ---------------- Roadmap phase ---------------- */
function Phase({ p, userId, onGraded, names, defaultOpen }) {
  const [open, setOpen] = useState(defaultOpen);
  const [text, setText] = useState('');
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const send = async () => {
    setBusy(true); setErr('');
    try { const r = await api(`/proof/${userId}`, 'POST', { phaseId: p.phaseId, submission: text }); setRes(r.proof); setText(''); onGraded(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };

  return (
    <li className={`phase ${p.status}`}>
      <span className="dot" />
      <button className="phead" onClick={() => setOpen(!open)} aria-expanded={open}>
        <b>{p.focusSkillIds.map((id) => names[id] || id).join(' + ')}</b>
        <span className="mute">Weeks {p.weeks}, about {p.estimatedHours}h</span>
        <span className={`status ${p.status}`}>{p.status === 'done' ? 'Proven' : p.status === 'proof_submitted' ? 'Retry proof' : 'To do'}</span>
      </button>
      {open && (
        <div className="pbody swap">
          <p>{p.why}</p>
          {p.resources.length > 0 && (
            <ul className="links">{p.resources.map((r) => (
              <li key={r.id}><a href={r.url} target="_blank" rel="noreferrer">{r.title}</a><small>{r.type}{r.verifiedAt ? `, checked ${r.verifiedAt.slice(0, 10)}` : ''}</small></li>
            ))}</ul>
          )}
          {p.project && <p><b>Project: {p.project.title}.</b> <span className="mute">{p.project.brief}</span></p>}
          {p.status !== 'done' && (
            <div className="proof">
              <p><b>Proof task</b></p>
              <p>{p.proofTask}</p>
              <textarea rows="5" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste your answer here..." />
              {err && <p className="err">{err}</p>}
              <button disabled={busy || text.trim().length < 20} onClick={send}>{busy ? 'Grading...' : 'Submit proof'}</button>
            </div>
          )}
          {res && (
            <div className={`result ${res.levelChanged ? 'up' : ''}`}>
              {res.levelChanged && <div className="levelup">Level up</div>}
              <b>{res.skillName}: level {res.levelBefore} to {res.levelAfter}</b>
              <span className="mute"> (score {res.score}/3)</span>
              <p>{res.feedback}</p>
              <p className="mute">Next: {res.nextSuggestion}</p>
              <p className="mute small">Evidence-based estimate, not independently verified.</p>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

/* ---------------- Dashboard ---------------- */
const TABS = [['overview', 'Overview'], ['skills', 'Skills'], ['roadmap', 'Roadmap'], ['interview', 'Interview']];

function Dashboard({ d, userId, reload, logout }) {
  const [tab, setTab] = useState('overview');
  const [interview, setInterview] = useState(null);
  const rm = d.whatToDoNext.roadmap;
  const skills = d.whereIStand.skills;
  const names = Object.fromEntries(skills.map((s) => [s.skillId, s.name]));
  const nextPhase = rm?.phases.find((p) => p.status !== 'done');

  useEffect(() => {
    if (tab === 'interview' && !interview) api(`/interview/${d.user.targetRole.id}`).then((r) => setInterview(r.questions));
  }, [tab]);

  return (
    <div className="shell">
      <nav className="side">
        <div className="logo">ProofPath</div>
        {TABS.map(([id, label]) => (
          <button key={id} className={`nav ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>{label}</button>
        ))}
        <button className="nav low" onClick={logout}>Log out</button>
      </nav>

      <main className="main">
        {tab === 'overview' && (
          <>
            <section className="panel hero3d">
              <Scene3D skills={skills} />
              <div className="overlay">
                <h1>{d.user.name}</h1>
                <p className="mute">Heading for {d.user.targetRole.name}</p>
                <div className="legend"><i className="lg met" />Target met <i className="lg gap" />Gap <i className="lg na" />Not assessed</div>
              </div>
            </section>
            <div className="trio">
              <section className="panel">
                <h3>Where do I stand?</h3>
                <Ring value={d.whereIStand.assessedCount} max={d.whereIStand.totalSkills} label={`${d.whereIStand.assessedCount}/${d.whereIStand.totalSkills}`} />
                <p className="mute">skills assessed, {d.progress.skillsMet} at target</p>
              </section>
              <section className="panel">
                <h3>What do I need?</h3>
                {d.whatINeed.priorities.length === 0 ? <p className="mute">No assessed gaps right now.</p> : (
                  <ul className="plain">{d.whatINeed.priorities.slice(0, 3).map((s) => <li key={s.skillId}><b>{s.name}</b><span className="mute">level {s.currentLevel} to {s.targetLevel}</span></li>)}</ul>
                )}
              </section>
              <section className="panel">
                <h3>What do I do next?</h3>
                {nextPhase ? (
                  <>
                    <p><b>{nextPhase.focusSkillIds.map((id) => names[id]).join(' + ')}</b></p>
                    <p className="mute">Weeks {nextPhase.weeks}</p>
                    <button onClick={() => setTab('roadmap')}>Open roadmap</button>
                  </>
                ) : <p className="mute">Every phase is proven.</p>}
              </section>
            </div>
            <p className="mute small">{d.whereIStand.disclaimer}</p>
          </>
        )}

        {tab === 'skills' && (
          <section className="panel">
            <h2>Claimed vs. demonstrated</h2>
            <div className="legend"><i className="lg claimed" />Your claim <i className="lg proof" />Demonstrated <i className="lg tgt" />Target</div>
            {skills.map((s) => (
              <div key={s.skillId} className="skill">
                <div className="sk-top"><b>{s.name}</b><span className={`status ${s.status}`}>{s.status === 'met' ? 'Target met' : s.status === 'gap' ? `Gap of ${s.gap}` : 'Not assessed'}</span></div>
                <Pips claimed={s.claimedLevel} current={s.currentLevel} target={s.targetLevel} />
                <p className="mute small">
                  Claimed {LEVELS[s.claimedLevel]}. Demonstrated {s.currentLevel == null ? 'nothing yet' : LEVELS[s.currentLevel]}. Target {LEVELS[s.targetLevel]}.
                  {s.evidenceNote ? ` Evidence: ${s.evidenceNote}` : ''}
                </p>
              </div>
            ))}
          </section>
        )}

        {tab === 'roadmap' && (
          <section className="panel">
            <h2>Your plan</h2>
            {rm ? (
              <>
                <p><Badge source={rm.source} /> <span className="mute">Version {rm.version}. {rm.summary}</span></p>
                <ol className="timeline">
                  {rm.phases.map((p) => <Phase key={p.phaseId} p={p} userId={userId} onGraded={reload} names={names} defaultOpen={nextPhase?.phaseId === p.phaseId} />)}
                </ol>
              </>
            ) : <p className="mute">No roadmap yet.</p>}
          </section>
        )}

        {tab === 'interview' && (
          <section className="panel">
            <h2>Practice questions for {d.user.targetRole.name}</h2>
            {!interview ? <p className="mute">Loading...</p> : interview.map((q) => (
              <div key={q.id} className="iq"><b>{q.question}</b><p className="mute">Why it is asked: {q.whyAsked}</p></div>
            ))}
          </section>
        )}
      </main>

      <nav className="tabbar">
        {TABS.map(([id, label]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </nav>
    </div>
  );
}

/* ---------------- App ---------------- */
export default function App() {
  const [started, setStarted] = useState(false);
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [userId, setUserId] = useState(localStorage.getItem('userId'));
  const [d, setD] = useState(null);
  const [err, setErr] = useState('');

  const sync = () => { setToken(localStorage.getItem('token')); setUserId(localStorage.getItem('userId')); };
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('userId'); setD(null); setErr(''); sync(); };

  useEffect(() => {
    window.addEventListener('auth-expired', logout);
    return () => window.removeEventListener('auth-expired', logout);
  }, []);

  const load = async () => {
    if (!token || !userId) return;
    try { setD(await api(`/dashboard/${userId}`)); setErr(''); }
    catch (e) { setErr(e.message); if (/not found/i.test(e.message)) logout(); }
  };
  useEffect(() => { load(); }, [token, userId]);

  if (!token && !started) return <Landing onStart={() => setStarted(true)} />;
  if (!token) return <AuthScreen onDone={sync} />;
  if (!userId) return <Onboarding onDone={sync} />;
  if (err && !d) return <div className="focus"><div className="panel"><p className="err">{err}</p><button onClick={load}>Retry</button> <button className="ghost" onClick={logout}>Log out</button></div></div>;
  if (!d) return <div className="focus"><p className="mute">Loading...</p></div>;
  if (d.stage === 'choose_role') return <ChooseRole userId={userId} user={d.user} onDone={load} />;
  if (d.stage === 'assessment') return <Assessment userId={userId} onDone={load} />;
  return <Dashboard d={d} userId={userId} reload={load} logout={logout} />;
}