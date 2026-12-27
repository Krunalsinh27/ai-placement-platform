import React, { useEffect, useMemo, useState } from 'react';
import { Globe2, Search } from 'lucide-react';
import api from '../../services/api';
import { STATUS_BADGES } from '../../utils/applicationTracker';
import { STATUS_CHOICES, filterOffCampus } from '../../utils/offCampusActivity';

const Stat = ({ label, value }) => (
  <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs">
    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
    <p className="text-2xl font-black text-slate-900 mt-1">{value}</p>
  </div>
);

const OffCampusActivity = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState({ summary: null, applications: [] });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  useEffect(() => {
    let alive = true;
    api
      .get('/applications/off-campus')
      .then((res) => {
        if (alive && res.data?.success) setData({ summary: res.data.summary, applications: res.data.applications || [] });
      })
      .catch((err) => {
        if (alive) setError(err.response?.data?.message || 'Could not load off-campus applications.');
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const rows = useMemo(() => filterOffCampus(data.applications, { search, status }), [data.applications, search, status]);
  const s = data.summary;

  return (
    <div className="space-y-5">
      <header>
        <div className="flex items-center gap-2">
          <Globe2 className="w-5 h-5 text-sky-600" />
          <h1 className="text-xl font-black text-slate-900">Off-campus hiring</h1>
        </div>
        <p className="text-sm text-slate-500 mt-1 max-w-2xl">
          Companies can run open drives that students of any college may join. This list shows only your own students who
          applied to them. The company runs those rounds, so you can follow progress here but not change it.
        </p>
      </header>

      {loading ? (
        <div className="flex items-center justify-center min-h-[30vh]">
          <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : error ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">{error}</div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <Stat label="Applications" value={s?.total ?? 0} />
            <Stat label="Students" value={s?.students ?? 0} />
            <Stat label="Companies" value={s?.companies ?? 0} />
            <Stat label="In progress" value={s?.active ?? 0} />
            <Stat label="Selected" value={s?.selected ?? 0} />
          </div>

          <section className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center gap-3">
              <div className="relative w-full sm:w-72">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search student, roll number, company or role"
                  aria-label="Search off-campus applications"
                  className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-500 focus:outline-none"
                />
              </div>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                aria-label="Filter by status"
                className="text-xs py-2 px-3 rounded-xl border border-slate-300 bg-white font-medium"
              >
                {STATUS_CHOICES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            {rows.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                {data.applications.length === 0
                  ? 'None of your students have applied to an open drive yet.'
                  : 'Nothing matches your search or filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200/80">
                    <tr>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Company and role</th>
                      <th className="py-3 px-4">Package</th>
                      <th className="py-3 px-4">Applied on</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((a) => {
                      const badge = STATUS_BADGES[a.status] || { bg: 'bg-slate-100 text-slate-700 border-slate-200', label: a.status };
                      return (
                        <tr key={a._id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{a.student?.user?.name || 'Student'}</div>
                            <div className="text-[11px] text-slate-500">
                              {[a.student?.enrollmentNo, a.student?.branch].filter(Boolean).join(' · ')}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">{a.drive?.company?.name || 'Company'}</div>
                            <div className="text-[11px] text-slate-500">{a.drive?.role}</div>
                          </td>
                          <td className="py-3 px-4 text-slate-700">
                            {a.drive?.packageLpa != null && a.drive?.packageLpa !== '' ? `${a.drive.packageLpa} LPA` : '—'}
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            {a.createdAt ? new Date(a.createdAt).toLocaleDateString('en-IN') : '—'}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${badge.bg}`}>
                              {badge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
};

export default OffCampusActivity;
