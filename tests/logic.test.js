import { describe, it, expect } from 'vitest';
import 'fake-indexeddb/auto';
import { nextDue } from '../src/logic/recurrence.js';
import { parseQuick } from '../src/logic/parse.js';
import { levelInfo, streak, suspicion, caseXP, summarize } from '../src/logic/game.js';
import { addMonths, dow } from '../src/logic/dates.js';
import * as D from '../src/db.js';

const T = '2026-12-11'; // Freitag

describe('dates', () => {
  it('dow Freitag = 4', () => expect(dow(T)).toBe(4));
  it('addMonths clamps', () => expect(addMonths('2026-01-31', 1)).toBe('2026-02-28'));
});

describe('recurrence', () => {
  it('daily', () => expect(nextDue({ kind: 'daily' }, T, T)).toBe('2026-12-12'));
  it('weekly Mo/Mi', () => expect(nextDue({ kind: 'weekly', days: [0, 2] }, T, T)).toBe('2026-12-14'));
  it('interval', () => expect(nextDue({ kind: 'interval', every: 3 }, T, T)).toBe('2026-12-14'));
  it('monthly overdue catches up', () => expect(nextDue({ kind: 'monthly' }, '2026-10-05', T)).toBe('2027-01-05'));
  it('perWeek not reached -> tomorrow', () => expect(nextDue({ kind: 'perWeek', times: 3 }, T, T, 1)).toBe('2026-12-12'));
  it('perWeek reached -> next Monday', () => expect(nextDue({ kind: 'perWeek', times: 3 }, T, T, 3)).toBe('2026-12-14'));
  it('early completion keeps future due base', () => expect(nextDue({ kind: 'daily' }, '2026-12-13', T)).toBe('2026-12-14'));
});

describe('parseQuick', () => {
  it('area by keyword + morgen', () => {
    const p = parseQuick('Mathe-Hausaufgabe morgen', T);
    expect(p).toMatchObject({ title: 'Mathe-Hausaufgabe', area: 'schule', due: '2026-12-12', file: 'offiziell' });
  });
  it('hashtag, date, effort', () => {
    const p = parseQuick('Bericht abgeben 15.12. #arbeit !!', T);
    expect(p).toMatchObject({ title: 'Bericht abgeben', area: 'arbeit', due: '2026-12-15', effort: 3 });
  });
  it('perWeek rec', () => {
    const p = parseQuick('Joggen 3x pro Woche', T);
    expect(p).toMatchObject({ title: 'Joggen', area: 'sport', rec: { kind: 'perWeek', times: 3 }, due: T, type: 'routine' });
  });
  it('weekday', () => expect(parseQuick('Oma anrufen am Montag', T).due).toBe('2026-12-14'));
  it('past date rolls to next year', () => expect(parseQuick('Geburtstag 3.1.', T).due).toBe('2027-01-03'));
});

describe('game', () => {
  it('levels', () => {
    expect(levelInfo(0).level).toBe(1);
    expect(levelInfo(100).level).toBe(2);
    expect(levelInfo(299).level).toBe(2);
    expect(levelInfo(300).level).toBe(3);
  });
  it('cold case doubles', () => expect(caseXP({ type: 'fall', effort: 1, status: 'open', due: '2026-11-20' }, T)).toBe(50));
  it('streak with grace', () => {
    const log = ['2026-12-11', '2026-12-10', '2026-12-08', '2026-12-07'].map(date => ({ kind: 'case', date }));
    expect(streak(log, T)).toBe(4);
  });
  it('suspicion', () => expect(suspicion([{ file: 'offiziell', status: 'open', due: '2026-12-09' }], T)).toBe(20));
});

describe('db flow', () => {
  it('create, complete recurring, bonus, export/import', async () => {
    await D.wipeAll();
    const a = await D.createCase({ title: 'A', area: 'schule', due: D.db ? undefined : undefined });
    const b = await D.createCase({ title: 'B', area: 'sport', rec: { kind: 'daily' }, due: '2020-01-01' });
    const c = await D.createCase({ title: 'C', area: 'gesundheit' });
    expect(a.no).toMatch(/^CCPD-\d{4}-0001$/);
    await D.completeCase(a.id);
    const rb = await D.completeCase(b.id);
    expect(rb.next).toBeTruthy();
    expect((await D.db.cases.get(b.id)).status).toBe('open');
    const rc = await D.completeCase(c.id);
    expect(rc.bonus).toBeTruthy();
    const sum = summarize(await D.db.log.toArray());
    expect(sum.cases).toBe(3);
    const json = await D.exportAll();
    await D.wipeAll();
    await D.importAll(json);
    expect(await D.db.cases.count()).toBe(3);
  });
  it('imports old app backup', async () => {
    await D.wipeAll();
    const old = { app: 'LebenPlaner', version: 1, data: {
      tasks: [{ id: 't1', title: 'Präsi', prio: 1, due: '2026-12-12', tags: ['arbeit'] }, { id: 't2', title: 'x', done: true }],
      goals: [{ id: 'g1', title: 'Halbmarathon', area: 'gesundheit', tags: ['sport'], status: 'aktiv', milestones: [{ title: '5 km', done: true }] }],
      habits: [{ title: 'Laufen', area: 'gesundheit', freq: 'weekly', target: 3 }],
    } };
    const r = await D.importAll(JSON.stringify(old));
    expect(r.cases).toBe(3);
    const all = await D.db.cases.toArray();
    expect(all.find(x => x.title === 'Präsi')).toMatchObject({ area: 'arbeit', effort: 3, file: 'offiziell' });
    expect(all.find(x => x.title === 'Halbmarathon')).toMatchObject({ area: 'sport', type: 'ziel' });
    expect(all.find(x => x.title === 'Laufen').rec).toEqual({ kind: 'perWeek', times: 3 });
  });
});
