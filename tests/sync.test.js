import { describe, it, expect } from 'vitest';
import { mergeData, encrypt, decrypt } from '../src/sync.js';

const c = (id, updatedAt, title = id) => ({ id, updatedAt, title });
describe('Sync', () => {
  it('neuester Stand je Akte gewinnt, beide Seiten bleiben erhalten', () => {
    const m = mergeData({ cases: [c('a', 10, 'alt'), c('b', 5)], log: [], meta: [], tombs: [] }, { cases: [c('a', 20, 'neu'), c('x', 7)], log: [], meta: [], tombs: [] });
    expect(m.cases.find(x => x.id === 'a').title).toBe('neu');
    expect(m.cases.map(x => x.id).sort()).toEqual(['a', 'b', 'x']);
  });
  it('Löschung auf einem Gerät entfernt die Akte auch woanders, spätere Änderung gewinnt', () => {
    const m = mergeData({ cases: [c('a', 10), c('b', 50)], log: [{ id: 'l1', at: 3 }], meta: [], tombs: [] },
      { cases: [], log: [], meta: [], tombs: [{ t: 'cases', id: 'a', at: 30 }, { t: 'cases', id: 'b', at: 30 }, { t: 'log', id: 'l1', at: 9 }] });
    expect(m.cases.map(x => x.id)).toEqual(['b']);
    expect(m.log).toEqual([]);
    expect(m.tombs.length).toBe(3);
  });
  it('Fallnummern-Zähler nimmt den höchsten Wert', () => {
    const m = mergeData({ cases: [], log: [], meta: [{ key: 'seq', value: 4, updatedAt: 9 }], tombs: [] }, { cases: [], log: [], meta: [{ key: 'seq', value: 7, updatedAt: 1 }], tombs: [] });
    expect(m.meta.find(x => x.key === 'seq').value).toBe(7);
  });
  it('verschlüsselt und entschlüsselt, falsches Passwort scheitert', async () => {
    const box = await encrypt({ hallo: 'welt' }, 'geheim123');
    expect(box.data).not.toContain('welt');
    expect(await decrypt(box, 'geheim123')).toEqual({ hallo: 'welt' });
    await expect(decrypt(box, 'falsch')).rejects.toThrow();
  });
});
