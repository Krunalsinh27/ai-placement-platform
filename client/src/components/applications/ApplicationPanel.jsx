import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, ExternalLink, Video, X } from 'lucide-react';
import RoundTimelineDetails from '../../pages/student/RoundTimelineDetails';
import OpenDriveBadge from '../common/OpenDriveBadge';
import { isOpenItem } from '../../utils/driveSource';
import { formatISTDate, formatISTDateTime, formatISTTime } from '../../utils/dateTime';
import {
  canJoinSlot,
  firstCurrentRoundId,
  roundBadge,
  roundStepState,
} from '../../utils/applicationTracker';

const shortDate = (d) => (d ? formatISTDate(d, { day: 'numeric', month: 'short', year: undefined }) : '');

function StepMarker({ state }) {
  if (state === 'done') {
    return (
      <span className="w-6 h-6 rounded-full bg-brand-600 text-white flex items-center justify-center">
        <Check className="w-3.5 h-3.5 stroke-[3]" />
      </span>
    );
  }
  if (state === 'fail') {
    return (
      <span className="w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center">
        <X className="w-3.5 h-3.5 stroke-[3]" />
      </span>
    );
  }
  if (state === 'current') {
    return (
      <span className="w-6 h-6 rounded-full bg-white border-2 border-amber-500 flex items-center justify-center">
        <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
      </span>
    );
  }
  return <span className="block w-6 h-6 rounded-full bg-white border-2 border-slate-300" />;
}

function SlotBox({ slot }) {
  return (
    <div className="mt-2.5 p-3 rounded-xl bg-brand-50/70 border border-brand-200 text-xs space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-bold text-brand-900 flex items-center gap-1.5">
          <Video className="w-3.5 h-3.5 text-brand-600" />
          Interview slot · Queue #{slot.queueNumber}
        </span>
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-brand-100 text-brand-800">
          {String(slot.status || '').replace('_', ' ')}
        </span>
      </div>
      <div className="text-[11px] text-brand-700 font-medium">
        Panel: {slot.panel?.name} · {formatISTDateTime(slot.startTime)} – {formatISTTime(slot.endTime)} IST
      </div>
      <Link
        to={`/student/interview/${slot._id}`}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
      >
        <Video className="w-3.5 h-3.5" />
        Enter interview room
        <ExternalLink className="w-3 h-3" />
      </Link>
      {slot.evaluation && (
        <div className="pt-2 border-t border-brand-200/60 text-[11px] text-slate-700 space-y-1">
          <span className="font-bold text-brand-900">
            Evaluation: {slot.evaluation.score}%
            {slot.evaluation.recommendation ? ` · ${slot.evaluation.recommendation.replace('_', ' ')}` : ''}
          </span>
          {slot.evaluation.comments && <p className="text-slate-600 italic">"{slot.evaluation.comments}"</p>}
        </div>
      )}
    </div>
  );
}

function NextStepBox({ currentRound, slot, summaryState, now }) {
  if (!currentRound) {
    const text =
      summaryState === 'eliminated'
        ? 'This application has ended. Keep an eye on Find Drives for the next one.'
        : 'Waiting for the recruiter to schedule your next round.';
    return (
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Next step</p>
        <p className="text-sm text-slate-600 mt-1">{text}</p>
      </div>
    );
  }

  const joinable = canJoinSlot(slot, now);
  return (
    <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4 space-y-2">
      <p className="text-[11px] font-bold uppercase tracking-wider text-brand-700">Next step</p>
      <p className="text-sm font-bold text-slate-900">{currentRound.name}</p>
      {slot ? (
        <>
          <p className="text-xs text-slate-600">
            {formatISTDateTime(slot.startTime)} – {formatISTTime(slot.endTime)} IST
            {slot.panel?.name ? ` · ${slot.panel.name} (queue #${slot.queueNumber})` : ''}
          </p>
          {slot.panel?.interviewers?.length > 0 && (
            <p className="text-xs text-slate-500">
              Interviewers: {slot.panel.interviewers.map((iv) => iv.name).join(', ')}
            </p>
          )}
          {slot.meetingLink &&
            (joinable ? (
              <a
                href={slot.meetingLink}
                target="_blank"
                rel="noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
              >
                <Video className="w-4 h-4" />
                {slot.status === 'in_progress' ? 'Join now (you have been called)' : 'Join meeting'}
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            ) : (
              <div className="rounded-lg bg-white border border-slate-200 text-center text-[11px] text-slate-500 py-2">
                Join opens 10 minutes before the start
              </div>
            ))}
        </>
      ) : currentRound.deliveryMode === 'platform_test' && currentRound.testWindowStart ? (
        <p className="text-xs text-slate-600">
          Test window: {formatISTDateTime(currentRound.testWindowStart)}
          {currentRound.testWindowEnd ? ` – ${formatISTDateTime(currentRound.testWindowEnd)}` : ''} IST. The start
          button is in the timeline below.
        </p>
      ) : (
        <p className="text-xs text-slate-600">The schedule and venue appear in the timeline below once they are set.</p>
      )}
    </div>
  );
}

function OfferCard({ offer, onRespond, responding }) {
  const tone =
    offer.status === 'accepted'
      ? 'bg-emerald-50 border-emerald-300'
      : offer.status === 'declined'
      ? 'bg-slate-100 border-slate-300'
      : 'bg-amber-50 border-amber-300';
  return (
    <div className={`rounded-xl p-4 border ${tone} space-y-3`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Placement offer</p>
          <p className="text-sm font-bold text-slate-900">{offer.role}</p>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-white border border-slate-200 text-slate-700">
          {offer.status}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <span className="text-slate-400 block">Annual CTC</span>
          <span className="font-bold text-emerald-600 text-sm">
            {offer.packageLpa != null && !isNaN(offer.packageLpa) ? `${offer.packageLpa} LPA` : 'As per policy'}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block">Reply by</span>
          <span className="font-semibold text-slate-800">{offer.expiryDate ? formatISTDate(offer.expiryDate) : '—'}</span>
        </div>
        {offer.joiningDate && (
          <div>
            <span className="text-slate-400 block">Joining date</span>
            <span className="font-semibold text-slate-800">{formatISTDate(offer.joiningDate)}</span>
          </div>
        )}
      </div>
      {offer.status === 'offered' && (
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-amber-200/60">
          <button
            type="button"
            onClick={() => onRespond(offer._id, 'decline')}
            disabled={responding}
            className="px-4 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-300 disabled:opacity-50"
          >
            Decline
          </button>
          <button
            type="button"
            onClick={() => onRespond(offer._id, 'accept')}
            disabled={responding}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
          >
            <Check className="w-4 h-4 stroke-[3]" />
            {responding ? 'Processing...' : 'Accept offer'}
          </button>
        </div>
      )}
    </div>
  );
}

export default function ApplicationPanel({
  app,
  timelineData,
  loading,
  slots = [],
  onOfferResponse,
  responding = false,
  now = new Date(),
}) {
  const [toggled, setToggled] = useState(() => new Set());
  if (!app) return null;

  const rounds = timelineData?.rounds || [];
  const offer = timelineData?.offer || null;
  const currentId = firstCurrentRoundId(rounds);
  const currentRound = rounds.find((r) => r.roundId === currentId) || null;
  const slotFor = (roundId) => slots.find((s) => s.round?._id === roundId);
  const eliminated = rounds.some((r) => r.result === 'rejected');

  const toggle = (id) =>
    setToggled((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const company = app.drive?.company?.name || 'Company';
  const pkg = app.drive?.packageLpa;

  return (
    <aside className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden" data-testid="application-panel">
      <div className="p-5 border-b border-slate-100">
        <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">Selected application</p>
        <h2 className="text-base font-bold text-slate-900 mt-0.5">{company}</h2>
        <p className="text-xs text-slate-500">
          {app.drive?.role}
          {pkg != null && pkg !== '' ? ` · ${pkg} LPA` : ''} · Applied {formatISTDate(app.appliedOn)}
        </p>
        {isOpenItem(app) && (
          <p className="mt-2 text-[11px] text-slate-500 flex items-start gap-2">
            <OpenDriveBadge className="shrink-0" />
            <span>The company runs this hiring for students of any college. Your college officer can see that you applied.</span>
          </p>
        )}
      </div>

      <div className="p-5 space-y-5">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3">
            <div className="w-7 h-7 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-xs text-slate-500">Loading your progress...</span>
          </div>
        ) : (
          <>
            {offer && offer.status === 'offered' ? (
              <OfferCard offer={offer} onRespond={onOfferResponse} responding={responding} />
            ) : (
              <NextStepBox
                currentRound={currentRound}
                slot={currentRound ? slotFor(currentRound.roundId) : null}
                summaryState={eliminated ? 'eliminated' : app.roundSummary?.state}
                now={now.getTime()}
              />
            )}

            <div>
              <p className="text-xs font-bold text-slate-700 mb-3">Progress</p>
              <ol>
                <li className="relative pl-10 pb-5">
                  <span className="absolute left-0 top-0"><StepMarker state="done" /></span>
                  <span className="absolute left-3 top-7 bottom-0 w-0.5 bg-slate-200" />
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Application submitted</p>
                      <p className="text-xs text-slate-500">Profile shared with the employer</p>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">{shortDate(timelineData?.application?.appliedOn || app.appliedOn)}</span>
                  </div>
                </li>

                {rounds.length === 0 && (
                  <li className="pl-10 text-xs text-slate-400 italic pb-2">
                    Rounds will appear here once the recruiter announces them.
                  </li>
                )}

                {rounds.map((r, i) => {
                  const state = roundStepState(r, currentId);
                  const badge = roundBadge(r, now);
                  const isLast = i === rounds.length - 1 && !offer;
                  const defaultOpen = state === 'current' || state === 'fail';
                  const open = toggled.has(r.roundId) ? !defaultOpen : defaultOpen;
                  const slot = slotFor(r.roundId);
                  return (
                    <li key={r.roundId} className={`relative pl-10 ${isLast ? '' : 'pb-5'}`}>
                      <span className="absolute left-0 top-0"><StepMarker state={state} /></span>
                      {!isLast && <span className="absolute left-3 top-7 bottom-0 w-0.5 bg-slate-200" />}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className={`text-sm font-semibold ${state === 'todo' && !r.isEnrolled ? 'text-slate-400' : 'text-slate-900'}`}>
                            {r.name}
                          </p>
                          <span className={`inline-flex mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.color}`}>
                            {badge.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {r.date && <span className="text-[11px] text-slate-400">{shortDate(r.date)}</span>}
                          {r.isEnrolled && (
                            <button
                              type="button"
                              onClick={() => toggle(r.roundId)}
                              aria-expanded={open}
                              aria-label={`${open ? 'Hide' : 'Show'} details for ${r.name}`}
                              className="p-1 rounded-md hover:bg-slate-100 text-slate-500 cursor-pointer"
                            >
                              <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180' : ''}`} />
                            </button>
                          )}
                        </div>
                      </div>
                      {open && r.isEnrolled && (
                        <div className="text-xs text-slate-600">
                          <RoundTimelineDetails round={r} interviewSlots={slots} timelineData={timelineData} />
                          {slot && <SlotBox slot={slot} />}
                        </div>
                      )}
                      {!r.isEnrolled && state === 'todo' && eliminated && (
                        <p className="text-[11px] text-slate-400 italic mt-1">Not reached.</p>
                      )}
                    </li>
                  );
                })}

                {offer && offer.status !== 'offered' && (
                  <li className="relative pl-10 pt-5">
                    <span className="absolute left-0 top-5">
                      <span className="w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center text-xs font-bold">★</span>
                    </span>
                    <OfferCard offer={offer} onRespond={onOfferResponse} responding={responding} />
                  </li>
                )}
              </ol>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
