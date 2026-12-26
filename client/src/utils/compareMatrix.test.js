import { describe, it, expect } from 'vitest';
import { buildCompareMatrix, compareHighlights } from './compareMatrix';

const col = (code, over = {}) => ({
  _id: code, code, name: `${code} College`,
  students: 800, placed: 700, placementPercentage: 87.5,
  averagePackage: 12, medianPackage: 10, highestPackage: 40,
  ...over,
});
const row = (matrix, key) => matrix.find((r) => r.key === key);

describe('buildCompareMatrix', () => {
  it('marks the best college in each "higher is better" row', () => {
    const m = buildCompareMatrix([col('A', { placementPercentage: 91, averagePackage: 14 }), col('B')]);
    expect(row(m, 'rate').cells.map((c) => c.best)).toEqual([true, false]);
    expect(row(m, 'avg').cells.map((c) => c.best)).toEqual([true, false]);
  });

  it('never marks cohort size or placed count as best', () => {
    const m = buildCompareMatrix([col('A', { students: 2000 }), col('B')]);
    expect(row(m, 'students').hasBest).toBe(false);
    expect(row(m, 'placed').hasBest).toBe(false);
  });

  it('marks ties and ignores rows where everyone is equal', () => {
    const tie = buildCompareMatrix([col('A', { highestPackage: 50 }), col('B', { highestPackage: 50 }), col('C', { highestPackage: 30 })]);
    expect(row(tie, 'max').cells.map((c) => c.best)).toEqual([true, true, false]);
    const same = buildCompareMatrix([col('A'), col('B')]);
    expect(row(same, 'rate').hasBest).toBe(false);
  });

  it('keeps small-cohort values masked and names no best in that row', () => {
    const m = buildCompareMatrix([col('A', { averagePackage: 'lt5' }), col('B', { averagePackage: 20 }), col('C', { averagePackage: 9 })]);
    const avg = row(m, 'avg');
    expect(avg.cells[0].kind).toBe('suppressed');
    expect(avg.cells[0].text).toBe('');
    expect(avg.cells.every((c) => !c.best)).toBe(true);
    expect(avg.hasBest).toBe(false);
  });

  it('treats missing values as "-" and does not let them block a best', () => {
    const m = buildCompareMatrix([col('A', { medianPackage: null }), col('B', { medianPackage: 11 }), col('C', { medianPackage: 9 })]);
    const med = row(m, 'median');
    expect(med.cells[0]).toMatchObject({ kind: 'missing', text: '-' });
    expect(med.cells.map((c) => c.best)).toEqual([false, true, false]);
  });

  it('needs at least two numbers to name a best', () => {
    const m = buildCompareMatrix([col('A')]);
    expect(m.every((r) => !r.hasBest)).toBe(true);
  });

  it('formats units', () => {
    const m = buildCompareMatrix([col('A')]);
    expect(row(m, 'rate').cells[0].text).toBe('87.5%');
    expect(row(m, 'avg').cells[0].text).toBe('12 LPA');
  });
});

describe('compareHighlights', () => {
  it('writes one line per clear leader and none for hidden or tied rows', () => {
    const lines = compareHighlights([
      col('IITB', { placementPercentage: 94.8, averagePackage: 24.2, highestPackage: 52.4 }),
      col('NITT', { averagePackage: 'lt5', highestPackage: 38.5 }),
    ]);
    expect(lines).toContain('IITB has the highest placement rate (94.8%)');
    expect(lines).toContain('IITB has the top package (52.4 LPA)');
    expect(lines.some((l) => l.includes('average package'))).toBe(false);
  });
  it('is empty for a single college', () => {
    expect(compareHighlights([col('A')])).toEqual([]);
  });
});
