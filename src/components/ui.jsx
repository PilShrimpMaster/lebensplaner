import { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import Icons from './icons.js';
import { AREAS } from '../logic/world.js';

export const Icon = ({ name, size = 18, ...p }) => { const C = Icons[name] || Icons.Circle; return <C size={size} strokeWidth={2} aria-hidden="true" {...p} />; };

export const AreaTag = ({ area, small }) => {
  const a = AREAS[area]; if (!a) return null;
  return <span className={'tag' + (small ? ' sm' : '')} style={{ '--c': a.color }}><Icon name={a.icon} size={small ? 12 : 14} />{a.label}</span>;
};

export const Meter = ({ label, value, hint, color }) => (
  <div className="meter" title={hint}>
    <div className="meter-top"><span>{label}</span><b>{Math.round(value)}</b></div>
    <div className="meter-bar"><i style={{ width: `${value}%`, background: color }} /></div>
  </div>
);

export const Bar = ({ pct, color }) => <div className="bar"><i style={{ width: `${Math.round(pct * 100)}%`, background: color }} /></div>;

export function Sheet({ open, onClose, title, children, footer }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  // Nur beim Öffnen fokussieren: onClose ist oft eine neue Funktion pro Render,
  // sonst würde jedes Neuzeichnen (z. B. nach jedem Tastendruck) den Fokus aus Eingabefeldern ziehen.
  useEffect(() => {
    if (!open) return;
    const k = e => { if (e.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', k);
    if (ref.current && !ref.current.contains(document.activeElement)) ref.current.focus();
    return () => window.removeEventListener('keydown', k);
  }, [open]);
  if (!open) return null;
  return (
    <div className="sheet-wrap" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="sheet-head"><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Schließen"><Icon name="X" /></button></div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- Rückmeldungen: Toast und Stempel ---------- */
const FxCtx = createContext(null);
export const useFx = () => useContext(FxCtx);

export function FxProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [stamp, setStamp] = useState(null);
  const [promo, setPromo] = useState(null);
  const showPromotion = useCallback((data) => {
    const key = Math.random(); setPromo({ ...data, key });
    setTimeout(() => setPromo(p => (p && p.key === key ? null : p)), 4200);
  }, []);
  const toast = useCallback((text, opts = {}) => {
    const id = Math.random();
    setToasts(t => [...t.slice(-2), { id, text, ...opts }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), opts.ms || 3800);
  }, []);
  const showStamp = useCallback((data) => {
    setStamp({ ...data, key: Math.random() });
    setTimeout(() => setStamp(null), 1900);
  }, []);
  return (
    <FxCtx.Provider value={{ toast, showStamp, showPromotion }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className="toast">
            <span>{t.text}</span>
            {t.action && <button onClick={() => { t.onAction(); setToasts(x => x.filter(y => y.id !== t.id)); }}>{t.action}</button>}
          </div>
        ))}
      </div>
      {stamp && (
        <div className="stamp-wrap" key={stamp.key} aria-hidden="true">
          <div className="stamp">
            <div className="stamp-word">{stamp.cold ? 'Cold Case gelöst' : 'Abgeschlossen'}</div>
            <div className="stamp-xp">+{stamp.xp} XP{stamp.bonus ? ` · +${stamp.bonus} Bonus` : ''}</div>
          </div>
          {stamp.line && <div className="stamp-line">{stamp.line}</div>}
        </div>
      )}
      {promo && (
        <div className="promo-wrap" key={promo.key} onClick={() => setPromo(null)} role="status">
          <div className="promo">
            <div className="promo-kicker">{promo.kicker}</div>
            <div className="promo-title">{promo.title}</div>
            <div className="promo-sub">{promo.sub}</div>
          </div>
        </div>
      )}
    </FxCtx.Provider>
  );
}
