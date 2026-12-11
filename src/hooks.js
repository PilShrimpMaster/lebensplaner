import { useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, completeCase, reopenCase, getSettings, DEFAULT_SETTINGS } from './db.js';
import { useFx } from './components/ui.jsx';
import { line } from './logic/voice.js';
import { summarize } from './logic/game.js';
import { UNLOCKS, isUnlocked } from './logic/unlocks.js';
import { playStamp, playPromotion } from './logic/sound.js';

export const useCases = () => useLiveQuery(() => db.cases.toArray(), [], null);
export const useLog = () => useLiveQuery(() => db.log.toArray(), [], null);
export const useSettings = () => useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS);

/** Vorher/nachher vergleichen: neues Level oder neuer Rang → Beförderung feiern */
export function usePromotion() {
  const { showPromotion, toast } = useFx();
  return useCallback(async (before, delay = 0) => {
    const after = summarize(await db.log.toArray());
    const fresh = UNLOCKS.filter(u => isUnlocked(u, after) && !isUnlocked(u, before));
    if (fresh.length) setTimeout(() => toast(`Freigeschaltet: ${fresh.map(u => u.title).join(', ')}. Schau in die Stadt!`, { ms: 6000 }), delay + 400);
    if (after.level.level <= before.level.level) return;
    const promoted = after.rank.title !== before.rank.title;
    setTimeout(() => {
      playPromotion();
      showPromotion(promoted
        ? { kicker: 'Beförderung', title: after.rank.title, sub: `Level ${after.level.level} erreicht. Lt. Delgado nickt anerkennend.` }
        : { kicker: 'Level aufgestiegen', title: `Level ${after.level.level}`, sub: after.next ? `Noch ${after.next.min - after.level.level} Level bis „${after.next.title}“` : 'Ganz oben angekommen.' });
    }, delay);
  }, [showPromotion, toast]);
}
export const snapshot = async () => summarize(await db.log.toArray());

export function useComplete() {
  const { toast, showStamp } = useFx();
  const settings = useSettings();
  const promote = usePromotion();
  return useCallback(async (c) => {
    const before = await snapshot();
    const r = await completeCase(c.id);
    if (!r) return;
    playStamp();
    promote(before, 1700);
    if (settings.vibrate && navigator.vibrate) navigator.vibrate([30, 40, 60]);
    showStamp({ xp: r.xp, cold: r.cold, bonus: r.bonus ? r.bonus.xp : 0, line: settings.voice ? line(r.cold ? 'cold' : 'done') : null });
    toast(r.next ? `Erledigt. Nächster Einsatz: ${new Date(r.next + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}` : `„${r.title}“ abgeschlossen`, {
      action: r.next ? null : 'Rückgängig', onAction: () => reopenCase(c.id),
    });
  }, [settings.vibrate, settings.voice, toast, showStamp, promote]);
}
