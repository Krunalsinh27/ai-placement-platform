import { describe, it, expect } from 'vitest';
import { buildBoardColumns, typeLabel } from './pipelineBoard';

const stu = (name, extra = {}) => ({ user: { name }, branch: 'CSE', cgpa: 8, ...extra });
const part = (id, name, result, score) => ({ _id: id, student: stu(name), result, score });

const driveData = {
  applications: [
    { _id: 'a1', student: stu('Asha'), isExcluded: false },
    { _id: 'a2', student: stu('Bala'), isExcluded: true },
    { _id: 'a3', student: stu('Chitra'), isExcluded: false },
  ],
  rounds: [
    {
      _id: 'r1', order: 1, name: 'Aptitude', type: 'aptitude',
      participants: [
        part('p1', 'Zed', 'rejected', 20),
        part('p2', 'Meera', 'cleared', 80),
        part('p3', 'Nikhil', 'pending', ''),
        part('p4', 'Omar', 'pending', 55),
        part('p5', 'Pooja', 'cleared', 90),
        part('p6', 'Quinn', 'pending', 70),
      ],
    },
    { _id: 'r2', order: 2, name: 'Technical', type: 'technical', participants: [] },
  ],
  metrics: { totalOffers: 3, acceptedOffers: 2 },
};

describe('buildBoardColumns', () => {
  const cols = buildBoardColumns(driveData, 3);

  it('has Applied, one column per round, then Offers', () => {
    expect(cols.map((c) => c.key)).toEqual(['applied', 'r1', 'r2', 'offers']);
  });

  it('Applied counts only verified candidates and mentions exclusions', () => {
    expect(cols[0].count).toBe(2);
    expect(cols[0].subtitle).toBe('1 excluded');
    expect(cols[0].cards.map((c) => c.name)).toEqual(['Asha', 'Chitra']);
    expect(cols[0].more).toBe(0);
  });

  it('round columns count results and keep the round index', () => {
    expect(cols[1].count).toBe(6);
    expect(cols[1].stats).toEqual({ pending: 3, cleared: 2, rejected: 1 });
    expect(cols[1].roundIndex).toBe(0);
    expect(cols[1].subtitle).toBe('Round 1 · Aptitude test');
    expect(cols[2].roundIndex).toBe(1);
  });

  it('shows pending candidates first, best score first, and reports the rest', () => {
    expect(cols[1].cards.map((c) => c.name)).toEqual(['Quinn', 'Omar', 'Nikhil']);
    expect(cols[1].more).toBe(3);
    expect(cols[1].cards[2].score).toBeNull(); // empty score is not 0
  });

  it('an empty round has no cards', () => {
    expect(cols[2].cards).toEqual([]);
    expect(cols[2].stats).toEqual({ pending: 0, cleared: 0, rejected: 0 });
  });

  it('Offers column reports totals only', () => {
    expect(cols[3]).toMatchObject({ count: 3, subtitle: '2 accepted', cards: [] });
  });

  it('copes with missing data', () => {
    expect(buildBoardColumns(null)).toEqual([]);
    const bare = buildBoardColumns({});
    expect(bare.map((c) => c.key)).toEqual(['applied', 'offers']);
    expect(bare[0].count).toBe(0);
  });

  it('labels round types', () => {
    expect(typeLabel('group_discussion')).toBe('Group discussion');
    expect(typeLabel('custom_thing')).toBe('custom thing');
    expect(typeLabel(undefined)).toBe('Round');
  });
});
