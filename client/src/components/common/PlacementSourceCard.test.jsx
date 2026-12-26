import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import PlacementSourceCard from './PlacementSourceCard';
import { hasOffCampus, sourceRows } from '../../utils/placementSource';

describe('placement source split', () => {
  it('stays hidden until there are off-campus placements', () => {
    expect(hasOffCampus(undefined)).toBe(false);
    expect(hasOffCampus({ campus: 40, offCampus: 0, total: 40 })).toBe(false);
    expect(hasOffCampus({ campus: 40, offCampus: 3, total: 43 })).toBe(true);
    expect(hasOffCampus({ campus: 40, offCampus: 'lt5', total: 44 })).toBe(true);
    expect(renderToString(<PlacementSourceCard split={{ campus: 40, offCampus: 0, total: 40 }} />)).toBe('');
  });

  it('computes shares and keeps hidden values hidden', () => {
    const rows = sourceRows({ campus: 30, offCampus: 10, total: 40 });
    expect(rows.map((r) => r.share)).toEqual([75, 25]);
    const hidden = sourceRows({ campus: 40, offCampus: 'lt5', total: 44 });
    expect(hidden[1].hidden).toBe(true);
    expect(hidden[1].share).toBeNull();
    expect(sourceRows({ campus: 3, offCampus: 3, total: 'lt5' }).map((r) => r.share)).toEqual([null, null]);
  });

  it('renders both groups', () => {
    const html = renderToString(<PlacementSourceCard split={{ campus: 30, offCampus: 10, total: 40 }} />);
    expect(html).toContain('Campus drives');
    expect(html).toContain('Off-campus (open drives)');
    expect(html).toContain('75% of placed students');
  });
});
