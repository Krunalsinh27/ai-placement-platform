import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, RotateCw, ChevronRight, Send, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { confirmAction } from '../../utils/confirmStore';

const SEVERITY_STYLES = {
  high: 'bg-red-50 text-red-700 border-red-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-slate-100 text-slate-600 border-slate-200',
};

const errorText = (err, fallback) => err?.response?.data?.message || fallback;

const SuggestionRow = ({ item, onDone }) => {
  const [reviewing, setReviewing] = useState(false);
  const [message, setMessage] = useState(item.draft?.message || '');
  const [busy, setBusy] = useState(false);
  const isNotify = item.action?.kind === 'notify_students';
  const isResolve = item.action?.kind === 'resolve_drive';
  const suggested = item.action?.payload?.suggestedOutcome;
  const appliedCount = item.evidence?.applicationCount ?? 0;
  const recipients = item.evidence?.notAppliedCount ?? item.action?.payload?.userIds?.length ?? 0;
  const capped = isNotify && recipients > (item.action?.payload?.userIds?.length || 0);

  const resolveDrive = async (outcome) => {
    if (outcome === 'cancelled') {
      const ok = await confirmAction({
        title: 'Cancel this drive?',
        message: `${appliedCount > 0 ? `${appliedCount} student${appliedCount === 1 ? ' has' : 's have'} applied and will be told it was cancelled. ` : ''}The recruiter will be notified too. This cannot be undone.`,
        confirmLabel: 'Cancel drive',
        tone: 'danger',
      });
      if (!ok) return;
    }
    setBusy(true);
    try {
      await api.post(`/agent/suggestions/${item._id}/approve`, { outcome });
      toast.success(outcome === 'completed' ? 'Drive marked as completed' : 'Drive cancelled and people notified');
      onDone(item._id);
    } catch (err) {
      toast.error(errorText(err, 'Something went wrong'));
      if (err?.response?.status === 404) onDone(item._id);
    } finally {
      setBusy(false);
    }
  };

  const act = async (kind) => {
    setBusy(true);
    try {
      const body = kind === 'approve' && isNotify ? { message } : {};
      const { data } = await api.post(`/agent/suggestions/${item._id}/${kind}`, body);
      if (kind === 'approve') {
        const r = data.data?.result;
        if (data.data?.status === 'failed') toast.error(r?.error || 'Action failed');
        else toast.success(isNotify ? `Reminder sent to ${r?.recipients ?? 0} students` : 'Marked as done');
      }
      onDone(item._id);
    } catch (err) {
      toast.error(errorText(err, 'Something went wrong'));
      if (err?.response?.status === 404) onDone(item._id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 shrink-0 text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded border ${SEVERITY_STYLES[item.severity] || SEVERITY_STYLES.low}`}>
          {item.severity}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{item.title}</p>
          <p className="text-xs text-slate-500 mt-0.5">{item.reason}</p>

          {reviewing && isNotify && (
            <div className="mt-2 space-y-2">
              <label className="text-xs font-medium text-slate-600" htmlFor={`msg-${item._id}`}>
                Message to {Math.min(recipients, item.action.payload.userIds.length)} students (you can edit it)
              </label>
              <textarea
                id={`msg-${item._id}`}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={500}
                rows={3}
                className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
              {capped && (
                <p className="text-xs text-amber-700">
                  {recipients} students haven't applied; the first {item.action.payload.userIds.length} will be notified.
                </p>
              )}
            </div>
          )}

          <div className="mt-2 flex flex-wrap items-center gap-2">
            {isNotify && !reviewing && (
              <button onClick={() => setReviewing(true)} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white cursor-pointer">
                Review reminder <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
            {isNotify && reviewing && (
              <button disabled={busy || !message.trim()} onClick={() => act('approve')} className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white disabled:opacity-60 cursor-pointer">
                <Send className="w-3.5 h-3.5" /> {busy ? 'Sending...' : 'Send now'}
              </button>
            )}
            {isResolve && (
              <>
                {[['completed', 'Mark completed'], ['cancelled', 'Cancel drive']].map(([outcome, label]) => (
                  <button
                    key={outcome}
                    disabled={busy}
                    onClick={() => resolveDrive(outcome)}
                    className={`text-xs font-semibold px-2.5 py-1.5 rounded-lg disabled:opacity-60 cursor-pointer ${
                      suggested === outcome
                        ? 'bg-brand-600 hover:bg-brand-700 text-white'
                        : 'border border-slate-300 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {label}{suggested === outcome ? ' (suggested)' : ''}
                  </button>
                ))}
                <Link to={item.link} className="text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50">
                  Reschedule
                </Link>
              </>
            )}
            {!isNotify && !isResolve && (
              <button disabled={busy} onClick={() => act('approve')} className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white disabled:opacity-60 cursor-pointer">
                Mark as done
              </button>
            )}
            {item.link && !isResolve && (
              <Link to={item.link} className="text-xs font-semibold text-brand-700 hover:underline">Open</Link>
            )}
            <button disabled={busy} onClick={() => act('dismiss')} className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer disabled:opacity-60">
              <X className="w-3.5 h-3.5" /> Dismiss
            </button>
          </div>
        </div>
      </div>
    </li>
  );
};

const TodaysActions = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/agent/suggestions');
      setItems(data.data || []);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      const { data } = await api.post('/agent/suggestions/refresh');
      setItems(data.data || []);
      setFailed(false);
    } catch (err) {
      toast.error(errorText(err, 'Could not check for new actions'));
    } finally {
      setRefreshing(false);
    }
  };

  const remove = (id) => setItems((prev) => prev.filter((i) => i._id !== id));

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-4" aria-label="Today's actions">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-brand-600" />
          <h2 className="text-sm font-bold text-slate-900">Today's actions</h2>
          {items.length > 0 && (
            <span className="text-[11px] font-semibold bg-brand-50 text-brand-700 rounded-full px-2 py-0.5">{items.length}</span>
          )}
        </div>
        <button onClick={refresh} disabled={refreshing} title="Check again" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer disabled:opacity-60">
          <RotateCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-slate-500">Checking your drives...</p>
      ) : failed ? (
        <p className="text-sm text-slate-500">Couldn't load suggestions right now.</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-500">Nothing needs your attention. Suggestions appear here when a deadline, test or approval needs action.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((item) => <SuggestionRow key={item._id} item={item} onDone={remove} />)}
        </ul>
      )}
      <p className="text-[11px] text-slate-400 mt-3">Suggestions are never sent automatically. You approve each one.</p>
    </section>
  );
};

export default TodaysActions;
