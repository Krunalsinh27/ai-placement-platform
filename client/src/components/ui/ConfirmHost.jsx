import React, { useEffect, useRef, useSyncExternalStore } from 'react';
import { AlertTriangle } from 'lucide-react';
import { getConfirmState, settleConfirm, subscribeConfirm } from '../../utils/confirmStore';

/** Renders the dialog requested through confirmAction(). Mount once near the app root. */
const ConfirmHost = () => {
  const state = useSyncExternalStore(subscribeConfirm, getConfirmState, getConfirmState);
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!state) return undefined;
    cancelRef.current?.focus();
    const onKeyDown = (e) => {
      if (e.key === 'Escape') settleConfirm(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [state]);

  if (!state) return null;

  const danger = state.tone === 'danger';

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) settleConfirm(false);
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl"
      >
        <div className="flex gap-4">
          {danger && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </span>
          )}
          <div className="min-w-0">
            <h2 id="confirm-title" className="text-base font-semibold text-slate-900">
              {state.title}
            </h2>
            {state.message && (
              <p id="confirm-message" className="mt-2 text-sm leading-relaxed text-slate-600">
                {state.message}
              </p>
            )}
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => settleConfirm(false)}
            className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
          >
            {state.cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => settleConfirm(true)}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-semibold text-white focus:outline-none focus:ring-2 focus:ring-offset-2 ${
              danger
                ? 'bg-rose-600 hover:bg-rose-700 focus:ring-rose-500/40'
                : 'bg-brand-600 hover:bg-brand-700 focus:ring-brand-500/40'
            }`}
          >
            {state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmHost;
