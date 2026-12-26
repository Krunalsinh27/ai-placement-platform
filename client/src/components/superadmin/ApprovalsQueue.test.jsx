import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ApprovalsQueue from './ApprovalsQueue';

const now = new Date('2026-12-26T10:00:00Z').getTime();
const ago = (d) => new Date(now - d * 86400e3 - 3600e3).toISOString();
const data = {
  totals: { colleges: { pending: 1 } },
  pendingCounts: { analysts: 1, accounts: 1 },
  recentPending: {
    colleges: [{ _id: 'c1', name: 'KV University', code: 'KVU', city: 'Pune', state: 'MH', createdAt: ago(8) }],
    analysts: [{ _id: 'a1', name: 'Karan Mehta', email: 'k@x.com', organisation: 'NASSCOM', createdAt: ago(1) }],
    accounts: [{ _id: 'u1', name: 'Isha Rao', email: 'i@x.com', role: 'student', college: { name: 'LDRP' }, createdAt: ago(4) }],
  },
};
const render = (props = {}) =>
  renderToString(
    <MemoryRouter>
      <ApprovalsQueue data={data} loading={false} onApprove={() => {}} onReject={() => {}} now={now} {...props} />
    </MemoryRouter>
  );

describe('ApprovalsQueue', () => {
  it('lists every pending item with type, wait time and actions', () => {
    const html = render();
    expect(html).toContain('Approvals queue');
    expect(html).toContain('KV University');
    expect(html).toContain('Karan Mehta');
    expect(html).toContain('Isha Rao');
    expect(html).toContain('8 days');
    expect(html).toContain('Approve');
    expect(html).toContain('Reject');
    expect(html).toContain('Details'); // analysts have no reject here
  });
  it('shows tab counts', () => {
    const html = render();
    expect(html).toContain('All pending');
    expect(html).toMatch(/Colleges[\s\S]{0,60}>1</);
    expect(html).toMatch(/All pending[\s\S]{0,60}>3</);
  });
  it('shows an all-clear message when nothing is pending', () => {
    const html = render({ data: { recentPending: {}, totals: {}, pendingCounts: {} } });
    expect(html).toContain('Nothing waiting for approval');
  });
  it('shows a loading line', () => {
    expect(render({ loading: true })).toContain('Loading approvals');
  });
});
