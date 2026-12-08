import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Compass, ArrowRight, X } from 'lucide-react';
import api from '../../services/api';

const SEVERITY_DOT = { high: 'bg-red-500', medium: 'bg-amber-500', low: 'bg-slate-400' };

const NextSteps = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/student-agent/suggestions');
      setItems(data.data || []);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const dismiss = async (key) => {
    const previous = items;
    setItems((prev) => prev.filter((i) => i.dedupeKey !== key));
    try {
      await api.post('/student-agent/suggestions/dismiss', { dedupeKey: key });
    } catch {
      setItems(previous);
    }
  };

  // Stay out of the way: no card at all when there is nothing to show or the service is unavailable.
  if (loading || failed || items.length === 0) return null;

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-4" aria-label="Your next steps">
      <div className="flex items-center gap-2 mb-3">
        <Compass className="w-4 h-4 text-brand-600" />
        <h2 className="text-sm font-bold text-slate-900">Your next steps</h2>
        <span className="text-[11px] font-semibold bg-brand-50 text-brand-700 rounded-full px-2 py-0.5">{items.length}</span>
      </div>
      <ul className="divide-y divide-slate-100">
        {items.map((item) => (
          <li key={item.dedupeKey} className="py-2.5 first:pt-0 last:pb-0 flex items-start gap-3">
            <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${SEVERITY_DOT[item.severity] || SEVERITY_DOT.low}`} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900">{item.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">{item.reason}</p>
              {item.tip && <p className="text-xs text-brand-700 mt-1">Tip: {item.tip}</p>}
            </div>
            <Link to={item.link} className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:underline">
              Go <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <button onClick={() => dismiss(item.dedupeKey)} title="Dismiss for a week" aria-label="Dismiss" className="shrink-0 p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

export default NextSteps;
