// Rows and counts for the recruiter's Offers tab. Pure functions, no React.

export const OFFER_STATUS = {
  ready: { label: 'Ready for an offer', tone: 'bg-sky-50 text-sky-700 border-sky-200' },
  offered: { label: 'Waiting for reply', tone: 'bg-amber-50 text-amber-700 border-amber-200' },
  accepted: { label: 'Accepted', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  declined: { label: 'Declined', tone: 'bg-rose-50 text-rose-700 border-rose-200' },
  expired: { label: 'Expired', tone: 'bg-slate-100 text-slate-600 border-slate-200' },
};

// Candidates who cleared the last round, plus anyone who already has an offer.
export function buildOfferRows(eligible = [], offers = []) {
  const byStudent = new Map();
  offers.forEach((o) => {
    const id = o.student?._id || o.student;
    if (id && !byStudent.has(String(id))) byStudent.set(String(id), o);
  });

  const rows = [];
  const seen = new Set();
  eligible.forEach((p) => {
    const student = p.student;
    const id = String(student?._id || '');
    if (!id || seen.has(id)) return;
    seen.add(id);
    const offer = byStudent.get(id) || null;
    rows.push({ studentId: id, student, offer, status: offer ? offer.status : 'ready' });
  });
  offers.forEach((o) => {
    const id = String(o.student?._id || o.student || '');
    if (!id || seen.has(id)) return;
    seen.add(id);
    rows.push({ studentId: id, student: o.student, offer: o, status: o.status });
  });

  return rows.map((r) => ({ ...r, canSend: ['ready', 'declined', 'expired'].includes(r.status) }));
}

export function offerCounts(rows = []) {
  const counts = { ready: 0, offered: 0, accepted: 0, declined: 0, expired: 0 };
  rows.forEach((r) => {
    if (counts[r.status] !== undefined) counts[r.status] += 1;
  });
  return counts;
}

// What the recruiter should do next, in one sentence.
export function offerNextStep(counts, earliestDeadline) {
  const total = counts.ready + counts.offered + counts.accepted + counts.declined + counts.expired;
  if (total === 0) {
    return { tone: 'idle', title: 'No offers yet', text: 'Offers can be sent to candidates who clear the last round. Publish that round first.' };
  }
  if (counts.ready > 0) {
    return {
      tone: 'action',
      title: `Send offers to ${counts.ready} candidate${counts.ready === 1 ? '' : 's'}`,
      text: 'They cleared every round. Tick them below and press the button, or send to all at once.',
    };
  }
  if (counts.offered > 0) {
    return {
      tone: 'wait',
      title: `Waiting for ${counts.offered} repl${counts.offered === 1 ? 'y' : 'ies'}`,
      text: earliestDeadline ? 'The first offer closes soon. Students answer from their own page.' : 'Students answer from their own page.',
    };
  }
  if (counts.declined + counts.expired > 0 && counts.accepted === 0) {
    return { tone: 'action', title: 'No one has accepted yet', text: 'You can send the offer again to anyone who declined or let it expire.' };
  }
  return { tone: 'done', title: 'All replies are in', text: `${counts.accepted} accepted.` };
}

// Pre-filled values so the form needs one click for most drives.
export function offerFormDefaults(drive, now = new Date()) {
  const deadline = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  const ist = new Date(deadline.getTime() + 5.5 * 60 * 60 * 1000);
  return {
    role: drive?.role || '',
    packageLpa: drive?.packageLpa != null && !Number.isNaN(Number(drive.packageLpa)) ? String(drive.packageLpa) : '',
    joiningDate: '',
    expiryDate: `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}`,
  };
}

export function earliestOpenDeadline(rows = []) {
  const times = rows
    .filter((r) => r.status === 'offered' && r.offer?.expiryDate)
    .map((r) => new Date(r.offer.expiryDate).getTime())
    .filter((t) => !Number.isNaN(t));
  return times.length ? new Date(Math.min(...times)) : null;
}
