import { describe, it, expect, beforeEach } from 'vitest';
import { cellState, loadFlags, paletteCounts, saveFlags, toggleFlag } from './testPalette';

const qs = [{ _id: 'q1' }, { _id: 'q2' }, { _id: 'q3' }, { _id: 'q4' }];

describe('paletteCounts', () => {
  it('counts answered, unanswered and marked questions', () => {
    const c = paletteCounts(qs, { q1: 0, q3: 2 }, ['q3', 'q4']);
    expect(c).toEqual({ total: 4, answered: 2, unanswered: 2, marked: 2, markedUnanswered: 1 });
  });
  it('ignores answers or marks for questions that are not in the test', () => {
    const c = paletteCounts(qs, { gone: 1 }, ['gone']);
    expect(c.answered).toBe(0);
    expect(c.marked).toBe(0);
  });
  it('treats answer 0 as answered', () => {
    expect(paletteCounts(qs, { q1: 0 }, []).answered).toBe(1);
  });
});

describe('cellState and toggleFlag', () => {
  it('reports current, answered and marked independently', () => {
    expect(cellState(qs[0], 0, { answers: { q1: 1 }, flagged: ['q1'], currentIndex: 0 })).toEqual({ current: true, answered: true, marked: true });
    expect(cellState(qs[1], 1, { answers: {}, flagged: [], currentIndex: 0 })).toEqual({ current: false, answered: false, marked: false });
  });
  it('toggles a mark on and off without mutating', () => {
    const a = [];
    const b = toggleFlag(a, 'q2');
    expect(b).toEqual(['q2']);
    expect(a).toEqual([]);
    expect(toggleFlag(b, 'q2')).toEqual([]);
  });
});

describe('flag storage', () => {
  beforeEach(() => {
    const store = {};
    globalThis.window = {
      sessionStorage: {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => { store[k] = v; },
      },
    };
  });
  it('round-trips marks per round', () => {
    saveFlags('r1', ['q1', 'q2']);
    expect(loadFlags('r1')).toEqual(['q1', 'q2']);
    expect(loadFlags('other')).toEqual([]);
  });
  it('survives broken storage', () => {
    globalThis.window = { sessionStorage: { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } } };
    expect(loadFlags('r1')).toEqual([]);
    expect(() => saveFlags('r1', ['q1'])).not.toThrow();
  });
  it('ignores corrupted data', () => {
    globalThis.window = { sessionStorage: { getItem: () => '{not json', setItem: () => {} } };
    expect(loadFlags('r1')).toEqual([]);
  });
});
