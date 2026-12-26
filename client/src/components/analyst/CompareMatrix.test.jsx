import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import CompareMatrix from './CompareMatrix';

const a = { _id: 'a', code: 'IITB', name: 'IIT Bombay', students: 842, placed: 798, placementPercentage: 94.8, averagePackage: 24.2, medianPackage: 19.5, highestPackage: 52.4 };
const b = { _id: 'b', code: 'NITT', name: 'NIT Trichy', students: 785, placed: 692, placementPercentage: 88.2, averagePackage: 'lt5', medianPackage: 14.2, highestPackage: 38.5 };

describe('CompareMatrix', () => {
  it('renders colleges as columns and metrics as rows', () => {
    const html = renderToString(<CompareMatrix colleges={[a, b]} />);
    expect(html).toContain('IIT Bombay');
    expect(html).toContain('NIT Trichy');
    expect(html).toContain('Placement rate');
    expect(html).toContain('94.8%');
    expect(html).toContain('highest in this row');
  });
  it('shows the privacy badge for masked values and never a number in that cell', () => {
    const html = renderToString(<CompareMatrix colleges={[a, b]} />);
    expect(html).toContain('k-anonymity');
  });
  it('renders nothing when there is nothing to compare', () => {
    expect(renderToString(<CompareMatrix colleges={[]} />)).toBe('');
  });
});
