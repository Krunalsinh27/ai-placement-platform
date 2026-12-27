import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Globe2, Building2, ShieldAlert, PlayCircle } from 'lucide-react';
import { closesIn } from '../../utils/recruiterDrives';
import { formatISTDate } from '../../utils/dateTime';

function DriveCard({ drive, kind, now }) {
  const open = drive.audience === 'all_students';
  const chip =
    kind === 'review'
      ? { label: 'In review', cls: 'bg-amber-50 text-amber-800 border-amber-300', Icon: ShieldAlert }
      : kind === 'collecting'
      ? { label: 'Applications open', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', Icon: Clock }
      : { label: 'Rounds and offers', cls: 'bg-sky-50 text-sky-700 border-sky-200', Icon: PlayCircle };
  const line =
    kind === 'review'
      ? 'An admin checks new open drives once. It goes live right after approval.'
      : kind === 'collecting'
      ? `Apply by ${formatISTDate(drive.lastDateToApply, { year: undefined })} · ${closesIn(drive.lastDateToApply, now)}`
      : `Drive date ${formatISTDate(drive.driveDate, { year: undefined })}`;

  return (
    <li className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 flex flex-col justify-between gap-3" data-testid="active-drive">
      <div>
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-bold text-slate-900 text-sm line-clamp-1">{drive.role}</h3>
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold shrink-0 ${chip.cls}`}>
            <chip.Icon className="w-3 h-3" /> {chip.label}
          </span>
        </div>
        <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
          {open ? <Globe2 className="w-3.5 h-3.5 text-sky-600" /> : <Building2 className="w-3.5 h-3.5 text-brand-600" />}
          {open ? 'Open to all colleges' : 'Campus drive'} · {`${drive.packageLpa} LPA`}
        </p>
        <p className="text-xs text-slate-600 mt-2">{line}</p>
      </div>
      {kind !== 'review' && (
        <Link
          to={`/recruiter/drives/${drive._id}/pipeline`}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-bold"
        >
          Open pipeline <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      )}
    </li>
  );
}

/** What the recruiter is working on right now. Finished drives are not shown here. */
export default function ActiveDrives({ groups, now = Date.now() }) {
  const items = [
    ...groups.review.map((d) => ({ d, kind: 'review' })),
    ...groups.collecting.map((d) => ({ d, kind: 'collecting' })),
    ...groups.running.map((d) => ({ d, kind: 'running' })),
  ];

  return (
    <section className="space-y-3" aria-labelledby="active-drives-heading">
      <div className="flex items-center justify-between">
        <div>
          <h2 id="active-drives-heading" className="text-base font-bold text-slate-900">Your active drives</h2>
          <p className="text-xs text-slate-500 mt-0.5">Drives that need something from you now.</p>
        </div>
        <Link to="/recruiter/pipeline" className="text-xs font-semibold text-brand-600 hover:text-brand-800 inline-flex items-center gap-1">
          All drives <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center" data-testid="no-active-drives">
          <p className="text-sm font-semibold text-slate-700">No active drives right now</p>
          <p className="text-xs text-slate-500 mt-1">Ask a college for a campus drive, or post an open drive for students of every college.</p>
        </div>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map(({ d, kind }) => <DriveCard key={d._id} drive={d} kind={kind} now={now} />)}
        </ul>
      )}
    </section>
  );
}
