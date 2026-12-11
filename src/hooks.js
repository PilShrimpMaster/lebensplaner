import { useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, completeCase, reopenCase, getSettings, DEFAULT_SETTINGS } from './db.js';
import { useFx } from './components/ui.jsx';
import { line } from './logic/voice.js';

export const useCases = () => useLiveQuery(() => db.cases.toArray(), [], null);
export const useLog = () => useLiveQuery(() => db.log.toArray(), [], null);
export const useSettings = () => useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS);

export function useComplete() {
  const { toast, showStamp } = useFx();
  const settings = useSettings();
  return useCallback(async (c) => {
    const r = await completeCase(c.id);
    if (!r) return;
    if (settings.vibrate && navigator.vibrate) navigator.vibrate([30, 40, 60]);
    showStamp({ xp: r.xp, cold: r.cold, bonus: r.bonus ? r.bonus.xp : 0, line: settings.voice ? line(r.cold ? 'cold' : 'done') : null });
    toast(r.next ? `Erledigt. Nächster Einsatz: ${new Date(r.next + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })}` : `„${r.title}“ abgeschlossen`, {
      action: r.next ? null : 'Rückgängig', onAction: () => reopenCase(c.id),
    });
  }, [settings.vibrate, settings.voice, toast, showStamp]);
}
