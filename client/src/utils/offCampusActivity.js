// Filtering for the TPO "Off-Campus" list.

export const STATUS_CHOICES = [
  { value: 'all', label: 'All statuses' },
  { value: 'active', label: 'Still in progress' },
  { value: 'selected', label: 'Selected' },
  { value: 'rejected', label: 'Rejected' },
];

const ACTIVE = ['applied', 'shortlisted', 'interview'];

export function filterOffCampus(applications = [], { search = '', status = 'all' } = {}) {
  const q = search.trim().toLowerCase();
  return applications.filter((a) => {
    if (status === 'active' && !ACTIVE.includes(a.status)) return false;
    if ((status === 'selected' || status === 'rejected') && a.status !== status) return false;
    if (!q) return true;
    return [a.student?.user?.name, a.student?.enrollmentNo, a.drive?.company?.name, a.drive?.role].some((v) =>
      (v || '').toLowerCase().includes(q)
    );
  });
}
