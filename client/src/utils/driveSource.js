// Is this drive (or application) an open, all-colleges one? Used for labels and filters.
export function isOpenItem(item) {
  if (!item) return false;
  return item.audience === 'all_students' || item.source === 'off-campus' || item.drive?.audience === 'all_students';
}

export const SOURCE_FILTERS = [
  { key: 'everything', label: 'Everything' },
  { key: 'campus', label: 'From my college' },
  { key: 'open', label: 'Open to all colleges' },
];

export function matchesSource(item, key) {
  if (key === 'campus') return !isOpenItem(item);
  if (key === 'open') return isOpenItem(item);
  return true;
}

export function sourceCounts(items = []) {
  const open = items.filter(isOpenItem).length;
  return { everything: items.length, campus: items.length - open, open };
}
