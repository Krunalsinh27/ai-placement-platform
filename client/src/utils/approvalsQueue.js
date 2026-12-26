// Builds one combined approvals queue (colleges, analysts, accounts)
// from the /superadmin/overview response. Pure, so it is easy to test.

export const QUEUE_TABS = [
  { key: 'all', label: 'All pending' },
  { key: 'college', label: 'Colleges' },
  { key: 'analyst', label: 'Analysts' },
  { key: 'account', label: 'Accounts' },
];

const DAY = 24 * 60 * 60 * 1000;

export function waitingDays(createdAt, now = Date.now()) {
  if (!createdAt) return null;
  const t = new Date(createdAt).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now - t) / DAY));
}

/** Label and colour for how long something has been waiting. */
export function waitingTag(days) {
  if (days === null) return { label: '—', tone: 'text-slate-400' };
  if (days === 0) return { label: 'Today', tone: 'bg-slate-50 text-slate-600 border-slate-200' };
  if (days >= 7) return { label: `${days} days`, tone: 'bg-rose-50 text-rose-700 border-rose-200' };
  if (days >= 3) return { label: `${days} days`, tone: 'bg-amber-50 text-amber-700 border-amber-200' };
  return { label: days === 1 ? '1 day' : `${days} days`, tone: 'bg-slate-50 text-slate-600 border-slate-200' };
}

const ROLE_LABEL = { tpo: 'TPO', student: 'Student', recruiter: 'Recruiter' };

export function buildQueueRows(data, now = Date.now()) {
  const pending = data?.recentPending || {};
  const rows = [];

  (pending.colleges || []).forEach((c) => {
    rows.push({
      key: `college:${c._id}`,
      kind: 'college',
      id: c._id,
      name: c.name,
      contact: [c.city, c.state].filter(Boolean).join(', '),
      typeLabel: 'College',
      detail: c.code ? `Code ${c.code}` : '',
      createdAt: c.createdAt,
      canReject: true,
      reviewLink: '/superadmin/colleges',
    });
  });

  (pending.analysts || []).forEach((a) => {
    rows.push({
      key: `analyst:${a._id}`,
      kind: 'analyst',
      id: a._id,
      name: a.name,
      contact: a.email,
      typeLabel: 'Analyst',
      detail: [a.organisation, a.designation].filter(Boolean).join(' · '),
      createdAt: a.createdAt,
      canReject: false,
      reviewLink: '/superadmin/analysts',
    });
  });

  (pending.accounts || []).forEach((acc) => {
    rows.push({
      key: `account:${acc._id}`,
      kind: 'account',
      id: acc._id,
      name: acc.name,
      contact: acc.email,
      typeLabel: ROLE_LABEL[acc.role] || acc.role,
      detail: acc.role === 'recruiter' ? acc.company?.name || 'Unassigned company' : acc.college?.name || 'Unassigned college',
      createdAt: acc.createdAt,
      canReject: true,
      reviewLink: '/superadmin/pending-accounts',
    });
  });

  // Longest-waiting first, so nothing sits at the bottom forgotten.
  return rows
    .map((r) => ({ ...r, waitingDays: waitingDays(r.createdAt, now) }))
    .sort((a, b) => (b.waitingDays ?? -1) - (a.waitingDays ?? -1));
}

export function tabCounts(data) {
  const colleges = data?.totals?.colleges?.pending ?? 0;
  const analysts = data?.pendingCounts?.analysts ?? 0;
  const accounts = data?.pendingCounts?.accounts ?? 0;
  return { all: colleges + analysts + accounts, college: colleges, analyst: analysts, account: accounts };
}

export function filterRows(rows, tab) {
  return tab === 'all' ? rows : rows.filter((r) => r.kind === tab);
}

export const VIEW_ALL_LINK = {
  all: null,
  college: { to: '/superadmin/colleges', label: 'Manage colleges' },
  analyst: { to: '/superadmin/analysts', label: 'View all analysts' },
  account: { to: '/superadmin/pending-accounts', label: 'Manage accounts' },
};
