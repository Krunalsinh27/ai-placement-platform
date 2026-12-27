import { useState } from 'react';
import { Check, X, MessageSquare } from 'lucide-react';
import { candidateStatus } from '../../utils/roundCandidates';

const TONES = {
  emerald: 'bg-emerald-50 text-emerald-700',
  rose: 'bg-rose-50 text-rose-700',
  slate: 'bg-slate-100 text-slate-600',
  sky: 'bg-sky-50 text-sky-700',
  amber: 'bg-amber-50 text-amber-700',
};

function Choice({ active, tone, disabled, onClick, children }) {
  const on = tone === 'good' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-rose-600 text-white border-rose-600';
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
      className={`px-2.5 py-1 text-[11px] font-bold border transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
        active ? on : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * One row per candidate with two plain choices: did they come, and did they pass.
 * `autoAttendance` is true for on-platform tests, where "came" is filled in by the test itself.
 */
export default function RoundCandidates({
  participants,
  selectedIds,
  locked = false,
  autoAttendance = false,
  hasBatches = false,
  onToggleOne,
  onToggleAll,
  onAttendance,
  onResult,
  onField,
  onMoveBatch,
}) {
  const [noteOpen, setNoteOpen] = useState([]);
  const toggleNote = (id) => setNoteOpen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const allSelected = participants.length > 0 && selectedIds.length === participants.length;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/80">
          <tr>
            <th className="py-3 px-4 w-10 text-center">
              <input
                type="checkbox"
                aria-label="Select everyone"
                checked={allSelected}
                onChange={() => onToggleAll(participants)}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
            </th>
            <th className="py-3 px-4">Candidate</th>
            <th className="py-3 px-4 text-center">Did they come?</th>
            <th className="py-3 px-4 text-center">Result</th>
            <th className="py-3 px-4">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {participants.length === 0 && (
            <tr>
              <td colSpan={5} className="py-12 text-center text-slate-400">
                No candidates match this filter.
              </td>
            </tr>
          )}
          {participants.map((p) => {
            const student = p.student;
            const status = candidateStatus(p);
            const absent = p.attendance === 'absent';
            const open = noteOpen.includes(p._id);
            const hasNote = Boolean(p.feedback) || (p.score !== '' && p.score !== null && p.score !== undefined);
            return [
              <tr key={p._id} className={selectedIds.includes(p._id) ? 'bg-brand-50/40' : 'hover:bg-slate-50/70'}>
                <td className="py-3 px-4 text-center">
                  <input
                    type="checkbox"
                    aria-label={`Select ${student?.user?.name || 'candidate'}`}
                    checked={selectedIds.includes(p._id)}
                    onChange={() => onToggleOne(p._id)}
                    className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                </td>
                <td className="py-3 px-4">
                  <div className="font-bold text-slate-900">{student?.user?.name}</div>
                  <div className="text-[11px] text-slate-500">
                    {[student?.enrollmentNo, student?.branch, student?.cgpa ? `CGPA ${student.cgpa}` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                  {hasBatches && p.batch?.batchName && (
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {p.batch.batchName}
                      {!locked && (
                        <button type="button" onClick={() => onMoveBatch(p)} className="ml-2 text-brand-600 hover:underline">
                          Change
                        </button>
                      )}
                    </div>
                  )}
                </td>
                <td className="py-3 px-4 text-center">
                  {autoAttendance ? (
                    <span className="text-[11px] text-slate-500">
                      {p.attendance === 'present' ? 'Took the test' : absent ? 'Missed the test' : 'Not yet'}
                    </span>
                  ) : (
                    <div className="inline-flex rounded-lg overflow-hidden">
                      <Choice active={p.attendance === 'present'} tone="good" disabled={locked} onClick={() => onAttendance(p._id, 'present')}>
                        Came
                      </Choice>
                      <Choice active={absent} tone="bad" disabled={locked} onClick={() => onAttendance(p._id, 'absent')}>
                        Didn't come
                      </Choice>
                    </div>
                  )}
                </td>
                <td className="py-3 px-4 text-center">
                  <div className="inline-flex rounded-lg overflow-hidden">
                    <Choice active={p.result === 'cleared'} tone="good" disabled={locked || absent} onClick={() => onResult(p._id, 'cleared')}>
                      <Check className="w-3 h-3 inline -mt-0.5 mr-0.5" />
                      Pass
                    </Choice>
                    <Choice active={p.result === 'rejected'} tone="bad" disabled={locked || absent} onClick={() => onResult(p._id, 'rejected')}>
                      <X className="w-3 h-3 inline -mt-0.5 mr-0.5" />
                      Reject
                    </Choice>
                  </div>
                </td>
                <td className="py-3 px-4">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${TONES[status.tone]}`}>{status.label}</span>
                    <button
                      type="button"
                      onClick={() => toggleNote(p._id)}
                      title="Add a score or a note"
                      className={`p-1 rounded-md hover:bg-slate-100 ${hasNote ? 'text-brand-600' : 'text-slate-400'}`}
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span className="sr-only">Score and note</span>
                    </button>
                  </div>
                </td>
              </tr>,
              open && (
                <tr key={`${p._id}-note`} className="bg-slate-50/60">
                  <td />
                  <td colSpan={4} className="py-2 px-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="text-[11px] font-semibold text-slate-500">
                        Score
                        <input
                          type="number"
                          value={p.score ?? ''}
                          onChange={(e) => onField(p._id, 'score', e.target.value)}
                          className="ml-2 w-20 px-2 py-1 text-xs rounded-lg border border-slate-200 text-center"
                        />
                      </label>
                      <input
                        type="text"
                        value={p.feedback || ''}
                        onChange={(e) => onField(p._id, 'feedback', e.target.value)}
                        placeholder="Note for your own records (optional)"
                        className="flex-1 min-w-[12rem] px-2 py-1 text-xs rounded-lg border border-slate-200"
                      />
                    </div>
                  </td>
                </tr>
              ),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}
