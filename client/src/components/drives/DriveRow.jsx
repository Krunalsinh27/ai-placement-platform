import React from 'react';
import { CheckCircle2, Clock, ExternalLink, Flag, Lightbulb, MapPin } from 'lucide-react';
import { formatISTDate } from '../../utils/dateTime';
import { daysLeft, deadlineTag, matchTone, requirementsLine } from '../../utils/driveList';

export default function DriveRow({ drive, applied, applying, onApply, onBridgeGap, onReport, now = Date.now() }) {
  const days = daysLeft(drive.lastDateToApply, now);
  const tag = drive.applicationsClosed ? null : deadlineTag(days);
  const score = drive.match?.score;
  const why = drive.whyRecommended || drive.match?.whyRecommended;
  const missing = drive.match?.missingSkills || [];
  const reqs = requirementsLine(drive);

  return (
    <article className="p-4 sm:p-5 border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60 transition-colors">
      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
        <div className="flex items-start gap-3 min-w-0 lg:w-[34%]">
          <div className="w-11 h-11 rounded-xl bg-brand-50 text-brand-700 font-extrabold flex items-center justify-center shrink-0">
            {drive.company?.name?.charAt(0) || 'C'}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-bold text-sm text-slate-900 truncate">{drive.company?.name}</h3>
              {drive.company?.website && (
                <a
                  href={drive.company.website}
                  target="_blank"
                  rel="noreferrer"
                  className="text-slate-400 hover:text-slate-600"
                  title="Visit company website"
                  aria-label={`${drive.company.name} website`}
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <p className="text-sm text-slate-700 truncate">{drive.role}</p>
            {drive.audience === 'all_students' && (
              <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-bold">
                Open to all colleges
              </span>
            )}
            {drive.company?.industry && <p className="text-[11px] text-slate-400 truncate">{drive.company.industry}</p>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 lg:flex-1 text-xs text-slate-600">
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">CTC</p>
            <p className="text-sm font-extrabold text-emerald-600">{`${drive.packageLpa} LPA`}</p>
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Location</p>
            <p className="flex items-center gap-1 font-medium text-slate-700">
              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{drive.location || (drive.audience === 'all_students' ? 'Remote' : 'Campus')}</span>
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">Apply by</p>
            <p className="flex items-center gap-1.5 font-medium text-slate-700">
              {formatISTDate(drive.lastDateToApply, { year: undefined })}
              {tag && (
                <span className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${tag.tone}`}>{tag.label}</span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-3 lg:w-[26%]">
          {score !== null && score !== undefined ? (
            <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${matchTone(score)}`}>{`${score}% match`}</span>
          ) : (
            <span />
          )}
          {applied ? (
            <span className="inline-flex items-center gap-1.5 py-2 px-4 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Applied
            </span>
          ) : drive.applicationsClosed ? (
            <span className="inline-flex items-center gap-1.5 py-2 px-4 rounded-xl bg-slate-100 text-slate-400 text-xs font-semibold">
              <Clock className="w-4 h-4" />
              Closed
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onApply(drive)}
              disabled={applying}
              className="inline-flex items-center justify-center min-w-[104px] py-2 px-4 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold shadow-xs disabled:opacity-60 cursor-pointer"
            >
              {applying ? (
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                'Apply now'
              )}
            </button>
          )}
        </div>
      </div>

      {(reqs || why || missing.length > 0 || (onReport && drive.audience === 'all_students')) && (
        <div className="mt-3 lg:pl-14 space-y-1.5 text-[11px] text-slate-500">
          {reqs && <p>Needs: {reqs}</p>}
          {onReport && drive.audience === 'all_students' && (
            <button
              type="button"
              onClick={() => onReport(drive)}
              className="inline-flex items-center gap-1 text-slate-400 hover:text-red-600 font-medium cursor-pointer"
            >
              <Flag className="w-3 h-3" /> Report this drive
            </button>
          )}
          {why && (
            <p className="flex items-start gap-1.5 text-slate-600">
              <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-px" />
              <span className="line-clamp-2">{why}</span>
            </p>
          )}
          {missing.length > 0 && (
            <p className="flex flex-wrap items-center gap-1">
              <span className="font-semibold text-rose-600">Missing skills:</span>
              {missing.slice(0, 4).map((sk) => (
                <span key={sk} className="px-1.5 py-0.5 rounded bg-white text-rose-700 border border-rose-200 text-[10px] font-medium">
                  {sk}
                </span>
              ))}
              <button
                type="button"
                onClick={onBridgeGap}
                className="text-[10px] font-bold text-brand-600 hover:text-brand-800 ml-1 underline cursor-pointer"
              >
                Bridge the gap
              </button>
            </p>
          )}
        </div>
      )}
    </article>
  );
}
