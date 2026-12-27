import React from 'react';
import ProgressDots from './ProgressDots';
import OpenDriveBadge from '../common/OpenDriveBadge';
import { isOpenItem } from '../../utils/driveSource';
import { STATUS_BADGES, progressNote } from '../../utils/applicationTracker';

export default function ApplicationRow({ app, selected, onSelect }) {
  const badge = STATUS_BADGES[app.status] || { bg: 'bg-slate-100 text-slate-700 border-slate-200', label: app.status };
  const company = app.drive?.company?.name || 'Company';
  const note = progressNote(app);
  const pkg = app.drive?.packageLpa;

  return (
    <button
      type="button"
      onClick={() => onSelect(app._id)}
      aria-pressed={selected}
      className={`w-full text-left p-4 flex flex-col gap-3 border-b border-slate-100 last:border-b-0 border-l-4 transition-colors cursor-pointer ${
        selected ? 'bg-brand-50/60 border-l-brand-600' : 'border-l-transparent hover:bg-slate-50'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 font-bold flex items-center justify-center shrink-0">
            {company.charAt(0)}
          </div>
          <div className="min-w-0">
            <p className="font-bold text-slate-900 text-sm truncate">{company}</p>
            <p className="text-xs text-slate-500 truncate">{app.drive?.role || 'Role'}</p>
            {isOpenItem(app) && <OpenDriveBadge className="mt-0.5" />}
            <p className="text-[11px] text-slate-400">
              {app.drive?.location || 'Campus / Virtual'}
              {pkg != null && pkg !== '' && (
                <>
                  {' · '}
                  <span className="font-semibold text-emerald-600">{`${pkg} LPA`}</span>
                </>
              )}
            </p>
          </div>
        </div>
        <span className={`shrink-0 inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.bg}`}>
          {badge.label}
        </span>
      </div>

      {(app.roundSummary?.steps?.length > 0 || note) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <ProgressDots steps={app.roundSummary?.steps} />
          {note && <span className="text-[11px] text-slate-500">{note}</span>}
        </div>
      )}
    </button>
  );
}
