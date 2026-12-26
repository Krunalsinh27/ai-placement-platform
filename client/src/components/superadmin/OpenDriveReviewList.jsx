import React from 'react';
import { Check, X, ShieldAlert, ShieldCheck } from 'lucide-react';
import { reasonLabels, isRoutineOnly } from '../../utils/openDriveReview';
import { formatISTDate } from '../../utils/dateTime';

/** Open drives waiting for an admin decision. */
export default function OpenDriveReviewList({ drives = [], busyId, onApprove, onReject }) {
  if (drives.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200/80 p-10 text-center" data-testid="open-drive-empty">
        <ShieldCheck className="w-8 h-8 text-brand-600 mx-auto mb-2" />
        <h3 className="text-base font-bold text-slate-800">Nothing to review</h3>
        <p className="text-xs text-slate-500 mt-1">New open drives from first-time companies, and any flagged ones, show up here.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-3" data-testid="open-drive-list">
      {drives.map((d) => {
        const labels = reasonLabels(d.moderation?.reasons);
        const routine = isRoutineOnly(d.moderation?.reasons);
        return (
          <li key={d._id} className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 sm:p-5">
            <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 truncate">
                  {d.company?.name || 'Company'} <span className="font-medium text-slate-500">· {d.role}</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {`${d.packageLpa} LPA`} · {d.location} · Apply by {formatISTDate(d.lastDateToApply, { year: undefined })}
                  {d.company?.verified === false && <span className="text-red-600 font-semibold"> · Company not verified</span>}
                </p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {labels.map((l) => (
                    <span
                      key={l}
                      className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${
                        routine ? 'bg-slate-50 text-slate-600 border-slate-200' : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      {!routine && <ShieldAlert className="w-3 h-3 inline -mt-0.5 mr-1" />}
                      {l}
                    </span>
                  ))}
                  {d.reportCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full border bg-red-50 text-red-700 border-red-200 text-[11px] font-semibold">
                      {`${d.reportCount} report${d.reportCount === 1 ? '' : 's'}`}
                    </span>
                  )}
                </div>
                {(d.reports || []).filter((r) => r.reason).slice(0, 3).map((r, i) => (
                  <p key={i} className="text-[11px] text-slate-500 mt-1 italic">{`"${r.reason}"`}</p>
                ))}
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  type="button"
                  disabled={busyId === d._id}
                  onClick={() => onApprove(d)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Approve
                </button>
                <button
                  type="button"
                  disabled={busyId === d._id}
                  onClick={() => onReject(d)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold disabled:opacity-60 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Reject
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
