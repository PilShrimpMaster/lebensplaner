// Cartoon-Figuren für das Team der Station (selbst gezeichnet, als SVG).
const LOOKS = {
  matthews: { bg: '#35e0ff', skin: '#f2c7a5', hair: '#d9d9d9', style: 'receding', outfit: 'suit', suit: '#1f2a44', tie: '#b91c1c', mustache: true, age: true },
  laguerta: { bg: '#ff8fab', skin: '#d9a27b', hair: '#2b1a12', style: 'long', outfit: 'blouse', suit: '#7f1d1d', earrings: true, lips: true },
  doakes:   { bg: '#ffb547', skin: '#6b4130', hair: '#1a1a1a', style: 'bald', outfit: 'shirt', suit: '#111827', stern: true, badge: true },
  debra:    { bg: '#b18cff', skin: '#f1c6a6', hair: '#3b2416', style: 'ponytail', outfit: 'jacket', suit: '#4b5563', badge: true },
  batista:  { bg: '#4fe3a1', skin: '#c58d64', hair: '#1f1712', style: 'short', outfit: 'suit', suit: '#6b5b4b', tie: '#e5c07b', goatee: true, hat: '#3f3a34' },
  quinn:    { bg: '#ff4f8b', skin: '#efc3a0', hair: '#6b4a2b', style: 'spiky', outfit: 'leather', suit: '#2a2420', stubble: true },
  masuka:   { bg: '#7ed957', skin: '#e2b88f', hair: '#141414', style: 'short', outfit: 'labcoat', suit: '#f8fafc', glasses: true, grin: true },
};

export default function StaffAvatar({ id, size = 56 }) {
  const L = LOOKS[id]; if (!L) return null;
  const hairBack = {
    long: <path d="M30 40 Q28 70 34 78 L66 78 Q72 70 70 40 Z" fill={L.hair} />,
    ponytail: <path d="M66 36 Q80 44 72 66 Q68 56 64 48 Z" fill={L.hair} />,
  }[L.style];
  const hairTop = {
    receding: <path d="M32 40 Q32 26 40 25 Q34 32 36 40 Z M68 40 Q68 26 60 25 Q66 32 64 40 Z" fill={L.hair} />,
    long: <path d="M31 44 Q30 22 50 22 Q70 22 69 44 Q64 30 52 29 Q44 34 33 44 Z" fill={L.hair} />,
    ponytail: <path d="M32 40 Q32 22 50 22 Q68 22 68 40 Q62 28 50 29 Q38 28 32 40 Z" fill={L.hair} />,
    short: <path d="M32 38 Q32 22 50 22 Q68 22 68 38 Q64 28 50 28 Q36 28 32 38 Z" fill={L.hair} />,
    spiky: <path d="M32 38 L34 26 L39 30 L42 21 L47 28 L51 19 L55 27 L60 21 L62 29 L67 26 L68 38 Q60 30 50 30 Q40 30 32 38 Z" fill={L.hair} />,
    bald: <path d="M34 32 Q42 24 52 24" stroke="#ffffff" strokeOpacity="0.25" strokeWidth="2" fill="none" />,
  }[L.style];
  const body = {
    suit: <><path d="M18 100 Q20 76 50 72 Q80 76 82 100 Z" fill={L.suit} /><path d="M44 73 L50 86 L56 73 Z" fill="#ffffff" /><path d="M48.5 76 L51.5 76 L53 92 L50 96 L47 92 Z" fill={L.tie} /></>,
    blouse: <><path d="M18 100 Q20 76 50 72 Q80 76 82 100 Z" fill={L.suit} /><path d="M43 73 L50 84 L57 73 Z" fill={L.skin} /></>,
    shirt: <><path d="M18 100 Q20 76 50 72 Q80 76 82 100 Z" fill={L.suit} /><path d="M45 73 L50 80 L55 73 Z" fill="#374151" /></>,
    jacket: <><path d="M18 100 Q20 76 50 72 Q80 76 82 100 Z" fill={L.suit} /><path d="M42 73 Q50 80 58 73 L56 100 L44 100 Z" fill="#9ca3af" /></>,
    leather: <><path d="M18 100 Q20 76 50 72 Q80 76 82 100 Z" fill={L.suit} /><path d="M44 73 L50 82 L56 73 L58 100 L42 100 Z" fill="#e5e7eb" /><path d="M42 75 L36 88 M58 75 L64 88" stroke="#000" strokeOpacity="0.3" strokeWidth="1.5" /></>,
    labcoat: <><path d="M18 100 Q20 76 50 72 Q80 76 82 100 Z" fill={L.suit} stroke="#cbd5e1" /><path d="M44 73 L50 86 L56 73 Z" fill="#60a5fa" /><path d="M50 86 L50 100" stroke="#cbd5e1" /><rect x="58" y="84" width="9" height="6" rx="1" fill="#cbd5e1" /></>,
  }[L.outfit];
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className="staff-avatar" aria-hidden="true">
      <circle cx="50" cy="50" r="50" fill={L.bg} opacity="0.9" />
      <circle cx="50" cy="50" r="46" fill="#0b1020" opacity="0.18" />
      {hairBack}
      {body}
      {L.badge && <path d="M64 84 l4 -3 l4 3 l-1 5 l-3 2 l-3 -2 Z" fill="#facc15" stroke="#a16207" strokeWidth="0.8" />}
      <rect x="44" y="60" width="12" height="13" rx="4" fill={L.skin} />
      <circle cx="31.5" cy="45" r="4" fill={L.skin} /><circle cx="68.5" cy="45" r="4" fill={L.skin} />
      <ellipse cx="50" cy="44" rx="18" ry="20" fill={L.skin} />
      {hairTop}
      {L.hat && <><ellipse cx="50" cy="28" rx="26" ry="5" fill={L.hat} /><path d="M36 28 Q37 14 50 14 Q63 14 64 28 Z" fill={L.hat} /><rect x="36" y="23" width="28" height="3.5" fill="#1c1917" /></>}
      {/* Augenbrauen */}
      {L.stern
        ? <path d="M38 37 L46 39.5 M62 37 L54 39.5" stroke="#111" strokeWidth="2.6" strokeLinecap="round" />
        : <path d="M38 37.5 Q42 35.5 46 37.5 M54 37.5 Q58 35.5 62 37.5" stroke={L.hair === '#d9d9d9' ? '#9ca3af' : '#1f1712'} strokeWidth="2" fill="none" strokeLinecap="round" />}
      <ellipse cx="42" cy="43" rx="2.4" ry="2.8" fill="#111" /><ellipse cx="58" cy="43" rx="2.4" ry="2.8" fill="#111" />
      <circle cx="42.8" cy="42" r="0.8" fill="#fff" /><circle cx="58.8" cy="42" r="0.8" fill="#fff" />
      {L.glasses && <g stroke="#111" strokeWidth="1.6" fill="none"><circle cx="42" cy="43" r="5.5" /><circle cx="58" cy="43" r="5.5" /><path d="M47.5 43 L52.5 43 M36.5 42 L32 41 M63.5 42 L68 41" /></g>}
      <path d="M50 45 Q48 51 51 51.5" stroke="#000" strokeOpacity="0.25" strokeWidth="1.4" fill="none" />
      {L.age && <path d="M36 50 Q38 53 40 52 M64 50 Q62 53 60 52" stroke="#000" strokeOpacity="0.2" strokeWidth="1" fill="none" />}
      {L.stubble && <path d="M36 52 Q50 68 64 52 Q60 62 50 63 Q40 62 36 52 Z" fill="#6b4a2b" opacity="0.25" />}
      {L.goatee && <><path d="M44 55.5 Q50 53 56 55.5" stroke={L.hair} strokeWidth="2.4" fill="none" strokeLinecap="round" /><path d="M46 60 Q50 66 54 60 Z" fill={L.hair} /></>}
      {L.mustache && <path d="M43 54 Q50 51 57 54 Q50 55.5 43 54 Z" fill="#bfbfbf" />}
      {/* Mund */}
      {L.stern ? <path d="M44 58 Q50 56 56 58" stroke="#3b1d14" strokeWidth="2" fill="none" strokeLinecap="round" />
        : L.grin ? <path d="M42 55 Q50 63 58 55 Z" fill="#7f1d1d" stroke="#3b1d14" strokeWidth="1" />
        : <path d="M44 56.5 Q50 60.5 56 56.5" stroke={L.lips ? '#b4235a' : '#5b2a1e'} strokeWidth={L.lips ? 2.6 : 2} fill="none" strokeLinecap="round" />}
      {L.earrings && <><circle cx="31.5" cy="51" r="1.8" fill="#facc15" /><circle cx="68.5" cy="51" r="1.8" fill="#facc15" /></>}
    </svg>
  );
}
