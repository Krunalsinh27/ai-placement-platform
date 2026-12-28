import { useState } from 'react';
import { Send, Clock, CheckCircle2, Hourglass } from 'lucide-react';
import { OFFER_STATUS, offerNextStep, earliestOpenDeadline } from '../../utils/offerBoard';

const TONES = {
  action: 'bg-brand-50 border-brand-200',
  wait: 'bg-amber-50 border-amber-200',
  done: 'bg-emerald-50 border-emerald-200',
  idle: 'bg-slate-50 border-slate-200',
};

const fmt = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

function Count({ label, value, tone }) {
  return (
    <div className={`p-3 rounded-xl border text-center ${tone}`}>
      <p className="text-[10px] font-bold uppercase tracking-wider">{label}</p>
      <p className="text-xl font-black mt-0.5">{value}</p>
    </div>
  );
}

/**
 * The Offers tab: one clear next step, then one list showing every candidate and where they stand.
 * `rows` and `counts` come from utils/offerBoard.
 */
export default function OffersBoard({ rows, counts, role, packageLpa, onSend }) {
  const [selected, setSelected] = useState([]);
  const next = offerNextStep(counts, earliestOpenDeadline(rows));
  const sendable = rows.filter((r) => r.canSend);
  const readyIds = rows.filter((r) => r.status === 'ready').map((r) => r.studentId);
  const picked = selected.filter((id) => sendable.some((r) => r.studentId === id));
  const toggle = (id) => setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allPicked = sendable.length > 0 && picked.length === sendable.length;

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${TONES[next.tone]}`}>
        <div className="flex items-start gap-3">
          {next.tone === 'done' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5" />
          ) : next.tone === 'wait' ? (
            <Hourglass className="w-5 h-5 text-amber-600 mt-0.5" />
          ) : (
            <Send className="w-5 h-5 text-brand-600 mt-0.5" />
          )}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Next step</p>
            <h2 className="text-base font-black text-slate-900">{next.title}</h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-xl">{next.text}</p>
          </div>
        </div>
        {readyIds.length > 0 && (
          <button
            type="button"
            onClick={() => onSend(readyIds)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-sm self-start sm:self-auto cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Send offers to all {readyIds.length}
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Count label="Ready" value={counts.ready} tone="bg-sky-50 border-sky-200 text-sky-800" />
        <Count label="Waiting" value={counts.offered} tone="bg-amber-50 border-amber-200 text-amber-800" />
        <Count label="Accepted" value={counts.accepted} tone="bg-emerald-50 border-emerald-200 text-emerald-800" />
        <Count label="Declined or expired" value={counts.declined + counts.expired} tone="bg-slate-50 border-slate-200 text-slate-700" />
      </div>

      <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-bold text-slate-900 text-sm">Candidates who cleared all rounds</h3>
          {picked.length > 0 && (
            <button
              type="button"
              onClick={() => onSend(picked)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              Send to {picked.length} ticked
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/80">
              <tr>
                <th className="py-3 px-4 w-10 text-center">
                  <input
                    type="checkbox"
                    aria-label="Tick everyone who can get an offer"
                    checked={allPicked}
                    disabled={sendable.length === 0}
                    onChange={() => setSelected(allPicked ? [] : sendable.map((r) => r.studentId))}
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                </th>
                <th className="py-3 px-4">Candidate</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Offer</th>
                <th className="py-3 px-4">Reply by</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-400">
                    No candidates have cleared the last round yet. Publish its results to see them here.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const badge = OFFER_STATUS[r.status] || OFFER_STATUS.offered;
                  const o = r.offer;
                  const pkg = o?.packageLpa ?? packageLpa;
                  return (
                    <tr key={r.studentId} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-center">
                        <input
                          type="checkbox"
                          aria-label={`Tick ${r.student?.user?.name || 'candidate'}`}
                          disabled={!r.canSend}
                          checked={picked.includes(r.studentId)}
                          onChange={() => toggle(r.studentId)}
                          className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 disabled:opacity-30"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900">{r.student?.user?.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {[r.student?.enrollmentNo, r.student?.branch].filter(Boolean).join(' · ')}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.tone}`}>
                          {r.status === 'offered' && <Clock className="w-3 h-3" />}
                          {badge.label}
                        </span>
                        {o?.respondedAt && (
                          <div className="text-[10px] text-slate-400 mt-0.5">on {fmt(o.respondedAt)}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {o ? (
                          <>
                            <div className="font-semibold">{o.role || role}</div>
                            <div className="text-[11px] text-slate-500">
                              {pkg != null && pkg !== '' ? `${pkg} LPA` : 'Package not set'} · sent {fmt(o.offeredAt)}
                            </div>
                          </>
                        ) : (
                          <span className="text-slate-400">Not sent yet</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{o && r.status === 'offered' ? fmt(o.expiryDate) : '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
