import React from 'react';
import { Building2, Globe2 } from 'lucide-react';
import { PrivacyBadge } from './PrivacyBadge';
import { hasOffCampus, sourceRows } from '../../utils/placementSource';

/** Placed students split by campus vs off-campus drives. Shows nothing until open hiring is used. */
export default function PlacementSourceCard({ split }) {
  if (!hasOffCampus(split)) return null;
  const rows = sourceRows(split);
  return (
    <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-5" data-testid="placement-source-card">
      <h3 className="text-sm font-bold text-slate-900">Where placements came from</h3>
      <p className="text-xs text-slate-500 mt-0.5">Placed students by type of drive. A student placed through both is counted in each.</p>
      <div className="mt-4 grid sm:grid-cols-2 gap-3">
        {rows.map((r) => (
          <div key={r.key} className="rounded-lg border border-slate-200 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              {r.key === 'campus' ? <Building2 className="w-4 h-4 text-brand-600" /> : <Globe2 className="w-4 h-4 text-sky-600" />}
              {r.label}
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-slate-900">
              {r.hidden ? <PrivacyBadge /> : r.value}
            </div>
            {r.share !== null && (
              <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                <div className={`h-full ${r.key === 'campus' ? 'bg-brand-500' : 'bg-sky-500'}`} style={{ width: `${r.share}%` }} />
              </div>
            )}
            {r.share !== null && <p className="text-[11px] text-slate-400 mt-1">{`${r.share}% of placed students`}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
