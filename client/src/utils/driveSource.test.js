import { describe, it, expect } from 'vitest';
import { isOpenItem, matchesSource, sourceCounts } from './driveSource';

const campus = { audience: 'colleges' };
const open = { audience: 'all_students' };
const offApp = { source: 'off-campus' };
const appOnOpen = { drive: { audience: 'all_students' } };

describe('driveSource', () => {
  it('spots open drives and off-campus applications', () => {
    expect(isOpenItem(open)).toBe(true);
    expect(isOpenItem(offApp)).toBe(true);
    expect(isOpenItem(appOnOpen)).toBe(true);
    expect(isOpenItem(campus)).toBe(false);
    expect(isOpenItem(null)).toBe(false);
  });
  it('filters and counts', () => {
    const list = [campus, open, offApp, {}];
    expect(list.filter((x) => matchesSource(x, 'open'))).toHaveLength(2);
    expect(list.filter((x) => matchesSource(x, 'campus'))).toHaveLength(2);
    expect(list.filter((x) => matchesSource(x, 'everything'))).toHaveLength(4);
    expect(sourceCounts(list)).toEqual({ everything: 4, campus: 2, open: 2 });
  });
});
