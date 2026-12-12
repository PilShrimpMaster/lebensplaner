import { useMemo, useState } from 'react';
import { Icon, Bar, useFx } from '../components/ui.jsx';
import { summarize, BADGES, bestStreak, streak, episodeTitle } from '../logic/game.js';
import { AREAS, COLLEAGUES, RANKS, STAFF } from '../logic/world.js';
import { fmtDate } from '../logic/dates.js';
import StaffAvatar from '../components/StaffAvatar.jsx';
import { saveSettings, spendCoins } from '../db.js';

export default function Laufbahn({ log, settings }) {
  const { toast } = useFx();
  const s = useMemo(() => {
    const sum = summarize(log);
    const best = bestStreak(log);
    const ctx = { sum, log, bestStreak: best };
    return { sum, best, cur: streak(log), badges: BADGES.map(b => ({ ...b, got: b.test(ctx) })), ep: episodeTitle(log) };
  }, [log]);
  const [rw, setRw] = useState({ title: '', cost: 100 });
  const rewards = settings.rewards || [];
  const recent = [...log].sort((a, b) => b.at - a.at).slice(0, 12);

  const addReward = async () => { if (!rw.title.trim()) return; await saveSettings({ rewards: [...rewards, { id: Date.now().toString(36), title: rw.title.trim(), cost: Math.max(1, Number(rw.cost) || 1) }] }); setRw({ title: '', cost: 100 }); };
  const redeem = async r => { if (s.sum.coins < r.cost) return toast('Nicht genug Münzen. Noch ein paar Fälle!'); await spendCoins(r); toast(`Eingelöst: ${r.title}. Viel Spaß!`); };

  return (
    <div className="view">
      <div className="page-head"><div><div className="kicker">Personalakte</div><h1>Laufbahn</h1></div></div>

      <section className="card rank-card">
        <div className="rank-badge"><Icon name="BadgeCheck" size={34} /></div>
        <div className="grow">
          <div className="kicker">{settings.name || 'Analyst'} · Level {s.sum.level.level}</div>
          <div className="rank-title">{s.sum.rank.title}</div>
          <Bar pct={s.sum.level.pct} color="var(--pink)" />
          <div className="muted small">{s.sum.level.into} / {s.sum.level.need} XP bis Level {s.sum.level.level + 1}{s.sum.next ? ` · nächster Rang „${s.sum.next.title}“ ab Level ${s.sum.next.min}` : ''}</div>
        </div>
      </section>

      <section className="stats">
        <div className="stat"><div className="stat-k">Gesamt-XP</div><div className="stat-v">{s.sum.xp}</div></div>
        <div className="stat"><div className="stat-k">Fälle gelöst</div><div className="stat-v">{s.sum.cases}</div></div>
        <div className="stat"><div className="stat-k">Serie / Rekord</div><div className="stat-v">{s.cur} / {s.best}</div></div>
        <div className="stat"><div className="stat-k">Münzen</div><div className="stat-v">{s.sum.coins}</div></div>
      </section>

      <section className="card episode">
        <div className="kicker">Diese Woche</div>
        <div className="ep-title">Episode {s.ep.number}: „{s.ep.title}“</div>
        <div className="muted small">{s.ep.area ? `Schwerpunkt der Woche: ${s.ep.area}` : 'Noch keine Fälle in dieser Woche.'}</div>
      </section>

      <section>
        <div className="sec-head"><h2>Kollegen und Vertrauen</h2></div>
        <div className="areas">
          {Object.entries(AREAS).map(([k, a]) => {
            const L = s.sum.areaLevels[k]; const col = COLLEAGUES[k];
            return (
              <div key={k} className="area-card" style={{ '--c': a.color }}>
                <div className="area-top"><Icon name={a.icon} /><b>{a.label}</b></div>
                <div className="small">{col.name} <span className="muted">· {col.role}</span></div>
                <div className="area-lvl">Vertrauen {L.level}/10</div>
                <Bar pct={L.pct} color={a.color} />
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <div className="sec-head"><h2>Team der Station</h2><span className="muted small">Miami Metro Police Station</span></div>
        <div className="staff">
          {STAFF.map(p => <div key={p.id} className="staff-card"><StaffAvatar id={p.id} size={72} /><div><b>{p.name}</b><span className="muted small">{p.role}</span></div></div>)}
        </div>
      </section>

      <section>
        <div className="sec-head"><h2>Abzeichen</h2><span className="muted">{s.badges.filter(b => b.got).length}/{s.badges.length}</span></div>
        <div className="badges">
          {s.badges.map(b => <div key={b.id} className={'badge' + (b.got ? ' got' : '')} title={b.desc}><Icon name={b.got ? 'Award' : 'Lock'} size={22} /><b>{b.title}</b><span>{b.desc}</span></div>)}
        </div>
      </section>

      <section>
        <div className="sec-head"><h2>Belohnungen</h2><span className="muted">{s.sum.coins} Münzen</span></div>
        <p className="muted small">Leg fest, was dir deine Münzen im echten Leben wert sind.</p>
        <div className="list">
          {rewards.map(r => (
            <div key={r.id} className="reward">
              <span className="grow">{r.title}</span><span className="muted">{r.cost} Münzen</span>
              <button className="btn sm" disabled={s.sum.coins < r.cost} onClick={() => redeem(r)}>Einlösen</button>
              <button className="icon-btn" aria-label="Belohnung entfernen" onClick={() => saveSettings({ rewards: rewards.filter(x => x.id !== r.id) })}><Icon name="X" size={14} /></button>
            </div>
          ))}
        </div>
        <div className="row">
          <input value={rw.title} onChange={e => setRw({ ...rw, title: e.target.value })} placeholder="z. B. Kinoabend" aria-label="Belohnung" />
          <input type="number" className="num" min="1" value={rw.cost} onChange={e => setRw({ ...rw, cost: e.target.value })} aria-label="Kosten in Münzen" />
          <button className="btn" onClick={addReward}><Icon name="Plus" /></button>
        </div>
      </section>

      <section>
        <div className="sec-head"><h2>Dienstprotokoll</h2></div>
        {recent.length === 0 ? <p className="muted">Noch keine Einträge.</p> : (
          <ul className="log">
            {recent.map(e => <li key={e.id}><span className="muted">{fmtDate(e.date)}</span><span className="grow">{e.title}</span><b className={e.kind === 'spend' ? 'warn' : 'xp'}>{e.kind === 'spend' ? `−${e.coins} Münzen` : `+${e.xp} XP`}</b></li>)}
          </ul>
        )}
      </section>

      <details className="card small">
        <summary>Alle Ränge</summary>
        <ul className="plain">{RANKS.map(r => <li key={r.title}>Ab Level {r.min}: {r.title}</li>)}</ul>
      </details>
    </div>
  );
}
