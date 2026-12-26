// Side-by-side table for the analyst college comparison.
// Small cohorts arrive from the server as the string 'lt5' (k-anonymity, k=5).
// Those cells stay masked, and a row that contains one never names a "best"
// college, because the hidden value could have been the best.

export const SUPPRESSED = 'lt5';

const ROWS = [
  { key: 'students', label: 'Total cohort', field: 'students', suffix: '', higherIsBetter: false },
  { key: 'placed', label: 'Placed (unique)', field: 'placed', suffix: '', higherIsBetter: false },
  { key: 'rate', label: 'Placement rate', phrase: 'the highest placement rate', field: 'placementPercentage', suffix: '%', higherIsBetter: true },
  { key: 'avg', label: 'Average package', phrase: 'the highest average package', field: 'averagePackage', suffix: ' LPA', higherIsBetter: true },
  { key: 'median', label: 'Median package', phrase: 'the highest median package', field: 'medianPackage', suffix: ' LPA', higherIsBetter: true },
  { key: 'max', label: 'Highest package', phrase: 'the top package', field: 'highestPackage', suffix: ' LPA', higherIsBetter: true },
];

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

function cellFor(raw, suffix) {
  if (raw === SUPPRESSED) return { raw, kind: 'suppressed', text: '', best: false };
  if (isNum(raw)) return { raw, kind: 'number', text: `${raw}${suffix}`, best: false };
  return { raw, kind: 'missing', text: '-', best: false };
}

export function buildCompareMatrix(colleges = []) {
  return ROWS.map((def) => {
    const cells = colleges.map((c) => cellFor(c?.[def.field], def.suffix));
    let hasBest = false;
    if (def.higherIsBetter) {
      const nums = cells.filter((c) => c.kind === 'number').map((c) => c.raw);
      const anyHidden = cells.some((c) => c.kind === 'suppressed');
      if (!anyHidden && nums.length >= 2) {
        const max = Math.max(...nums);
        const min = Math.min(...nums);
        if (max > min) {
          cells.forEach((c) => {
            if (c.kind === 'number' && c.raw === max) c.best = true;
          });
          hasBest = true;
        }
      }
    }
    return { key: def.key, label: def.label, cells, hasBest, phrase: def.phrase };
  });
}

/** Plain-language lines, only where there is one clear leader. */
export function compareHighlights(colleges = []) {
  const rows = buildCompareMatrix(colleges);
  const out = [];
  rows.forEach((row) => {
    if (!row.hasBest) return;
    const winners = row.cells.map((c, i) => (c.best ? i : -1)).filter((i) => i >= 0);
    if (winners.length !== 1) return;
    const college = colleges[winners[0]];
    const name = college.code || college.name;
    out.push(`${name} has ${row.phrase} (${row.cells[winners[0]].text})`);
  });
  return out;
}
