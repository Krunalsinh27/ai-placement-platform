import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, X } from 'lucide-react';
import { QUEUE_TABS, VIEW_ALL_LINK, buildQueueRows, filterRows, tabCounts, waitingTag } from '../../utils/approvalsQueue';

const TYPE_STYLE = {
  College: 'bg-sky-50 text-sky-700 border-sky-200',
  Analyst: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  TPO: 'bg-purple-50 text-purple-700 border-purple-200',
  Student: 'bg-brand-50 text-brand-700 border-brand-200',
  Recruiter: 'bg-amber-50 text-amber-800 border-amber-300',
};

/** One combined list of everything waiting for superadmin approval. */
export default function ApprovalsQueue({ data, loading, busyKey, onApprove, onReject, now = Date.now() }) {
  const [tab, setTab] = useState('all');
  const rows = buildQueueRows(data, now);
  const counts = tabCounts(data);
  const visible = filterRows(rows, tab);
  const viewAll = VIEW_ALL_LINK[tab];
  const hiddenCount = Math.max(0, counts[tab] - visible.length);

  return (
    <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden" data-testid="approvals-queue">
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Approvals queue</h2>
          <p className="text-[11px] text-slate-500">Longest-waiting first. Showing the oldest few of each type.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {QUEUE_TABS.map((t) => {
            const on = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                aria-pressed={on}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                  on ? 'bg-brand-600 text-white border-brand-600' : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {t.label} <span className={on ? 'text-white/80' : 'text-slate-400'}>{counts[t.key]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <p className="p-10 text-center text-xs text-slate-400">Loading approvals...</p>
      ) : visible.length === 0 ? (
        <div className="p-10 text-center space-y-1">
          <Check className="w-7 h-7 text-emerald-500 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">Nothing waiting for approval</p>
          <p className="text-xs text-slate-400">New registrations will appear here.</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50/75 text-slate-500 uppercase tracking-wider font-semibold text-[11px] border-b border-slate-200/80">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4 hidden md:table-cell">Details</th>
                <th className="py-3 px-4">Waiting</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visible.map((row) => {
                const wait = waitingTag(row.waitingDays);
                const busy = busyKey === row.key;
                return (
                  <tr key={row.key} className="hover:bg-slate-50/75 transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{row.name}</p>
                      <p className="text-[11px] text-slate-500 truncate max-w-[220px]">{row.contact}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${TYPE_STYLE[row.typeLabel] || 'bg-slate-50 text-slate-600 border-slate-200'}`}>
                        {row.typeLabel}
                      </span>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell text-slate-600">{row.detail || '—'}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-bold ${wait.tone}`}>{wait.label}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onApprove(row)}
                          disabled={busy}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve
                        </button>
                        {row.canReject ? (
                          <button
                            type="button"
                            onClick={() => onReject(row)}
                            disabled={busy}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 cursor-pointer disabled:opacity-50"
                          >
                            <X className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        ) : (
                          <Link
                            to={row.reviewLink}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
                          >
                            Details
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {(viewAll || hiddenCount > 0) && !loading && (
        <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-between text-xs">
          <span className="text-slate-500">{hiddenCount > 0 ? `${hiddenCount} more not shown here` : ''}</span>
          {viewAll && (
            <Link to={viewAll.to} className="font-semibold text-brand-700 hover:text-brand-800 inline-flex items-center gap-1">
              {viewAll.label}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      )}
    </section>
  );
}
