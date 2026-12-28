import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import OffersBoard from './OffersBoard';
import { buildOfferRows, offerCounts } from '../../utils/offerBoard';

const s = (id, name) => ({ _id: id, user: { name }, enrollmentNo: 'EN' + id, branch: 'CSE' });
const render = (eligible, offers) => {
  const rows = buildOfferRows(eligible, offers);
  return renderToString(<OffersBoard rows={rows} counts={offerCounts(rows)} role="Dev" packageLpa={3} onSend={() => {}} />);
};

describe('OffersBoard', () => {
  it('tells the recruiter to send offers when candidates are ready', () => {
    const html = render([{ student: s('1', 'Asha') }, { student: s('2', 'Ravi') }], []);
    expect(html).toContain('Send offers to 2 candidates');
    expect(html).toContain('Send offers to all');
    expect(html).toContain('Ready for an offer');
    expect(html).toContain('Not sent yet');
  });
  it('shows the real reply for each offer, not a guess', () => {
    const html = render(
      [{ student: s('1', 'Asha') }, { student: s('2', 'Ravi') }],
      [
        { student: s('1', 'Asha'), status: 'accepted', role: 'Dev', packageLpa: 3, offeredAt: '2026-12-20', respondedAt: '2026-12-22' },
        { student: s('2', 'Ravi'), status: 'declined', role: 'Dev', packageLpa: 3, offeredAt: '2026-12-20' },
      ]
    );
    expect(html).toContain('Accepted');
    expect(html).toContain('Declined');
    expect(html).not.toContain('Pending Acceptance');
  });
  it('explains an empty list', () => {
    expect(render([], [])).toContain('No candidates have cleared the last round yet');
  });
});
