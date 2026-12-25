import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { FileCheck2, ArrowRight, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { confirmAction } from '../../utils/confirmStore';
import ApplicationRow from '../../components/applications/ApplicationRow';
import ApplicationPanel from '../../components/applications/ApplicationPanel';
import {
  FILTERS,
  dayLabel,
  filterCounts,
  matchesFilter,
  matchesSearch,
  pickDefaultApplication,
  pickNextSlot,
  timeLabel,
} from '../../utils/applicationTracker';

const SummaryCard = ({ label, value, hint }) => (
  <div className="bg-white rounded-xl border border-slate-200/80 p-4 shadow-xs">
    <p className="text-xs font-medium text-slate-500">{label}</p>
    <p className="text-xl font-bold text-slate-900 mt-1">{value}</p>
    <p className="text-[11px] text-slate-500 mt-0.5 truncate">{hint}</p>
  </div>
);

const MyApplications = () => {
  const [loading, setLoading] = useState(true);
  const [applications, setApplications] = useState([]);
  const [interviewSlots, setInterviewSlots] = useState([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(null);
  const [timelineData, setTimelineData] = useState(null);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [respondingOffer, setRespondingOffer] = useState(false);
  const panelRef = useRef(null);
  const timelineRequest = useRef(0);

  const fetchApplications = async () => {
    // The spinner is only for the first load; later refreshes happen quietly.
    try {
      const [appsRes, slotsRes] = await Promise.allSettled([
        api.get('/applications/my'),
        api.get('/students/my-interview-slots'),
      ]);
      let apps = [];
      let slots = [];
      if (appsRes.status === 'fulfilled' && appsRes.value.data.success) {
        apps = appsRes.value.data.applications || [];
      }
      if (slotsRes.status === 'fulfilled' && slotsRes.value.data.success) {
        slots = slotsRes.value.data.slots || [];
      }
      setApplications(apps);
      setInterviewSlots(slots);
      setSelectedId((current) =>
        current && apps.some((a) => a._id === current) ? current : pickDefaultApplication(apps, slots)
      );
    } catch (err) {
      console.error('Failed to fetch applications:', err);
      toast.error('Unable to fetch applications');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications();
  }, []);

  const loadTimeline = async (appId) => {
    const ticket = ++timelineRequest.current;
    setTimelineLoading(true);
    try {
      const res = await api.get(`/applications/${appId}/timeline`);
      if (ticket !== timelineRequest.current) return; // a newer click won
      if (res.data.success) setTimelineData({ ...res.data, receivedAt: Date.now() });
    } catch (err) {
      if (ticket !== timelineRequest.current) return;
      console.error('Failed to load application timeline:', err);
      setTimelineData(null);
      toast.error('Unable to load progress details');
    } finally {
      if (ticket === timelineRequest.current) setTimelineLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedId) {
      setTimelineData(null);
      return;
    }
    setTimelineData(null);
    loadTimeline(selectedId);
  }, [selectedId]);

  const handleSelect = (id) => {
    setSelectedId(id);
    // On phones the panel sits below the list, so bring it into view.
    if (window.matchMedia && !window.matchMedia('(min-width: 1024px)').matches) {
      setTimeout(() => panelRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 50);
    }
  };

  const handleOfferResponse = async (offerId, action) => {
    const accept = action === 'accept';
    const ok = await confirmAction({
      title: accept ? 'Accept offer' : 'Decline offer',
      message: accept
        ? 'Are you sure you want to ACCEPT this employment offer? This will confirm your campus placement!'
        : 'Are you sure you want to DECLINE this employment offer?',
      confirmLabel: accept ? 'Accept offer' : 'Decline offer',
      tone: accept ? 'default' : 'danger',
    });
    if (!ok) return;

    setRespondingOffer(true);
    try {
      const res = await api.put(accept ? `/offers/${offerId}/accept` : `/offers/${offerId}/decline`);
      if (res.data.success) {
        toast.success(res.data.message);
        loadTimeline(selectedId);
        fetchApplications();
      }
    } catch (err) {
      console.error(`Offer ${action} error:`, err);
      toast.error(err.response?.data?.message || `Failed to ${action} offer`);
    } finally {
      setRespondingOffer(false);
    }
  };

  const counts = useMemo(() => filterCounts(applications), [applications]);
  const visible = useMemo(
    () => applications.filter((a) => matchesFilter(a, filter) && matchesSearch(a, search)),
    [applications, filter, search]
  );
  const selectedApp = applications.find((a) => a._id === selectedId) || null;

  const nextSlot = pickNextSlot(interviewSlots);
  const selectedNames = applications
    .filter((a) => a.status === 'selected')
    .map((a) => a.drive?.company?.name)
    .filter(Boolean);
  const closedNames = applications
    .filter((a) => a.status === 'rejected')
    .map((a) => a.drive?.company?.name)
    .filter(Boolean);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">My Applications</h1>
          <p className="text-sm text-slate-500">See where you stand in every drive and what happens next.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company or role..."
            aria-label="Search applications"
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-300 focus:ring-2 focus:ring-brand-500 focus:outline-none bg-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center min-h-[40vh]">
          <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : applications.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200/80 p-12 text-center">
          <div className="w-12 h-12 bg-slate-100 text-slate-400 rounded-full flex items-center justify-center mx-auto mb-3">
            <FileCheck2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-800">No applications yet</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto mb-4">
            You have not applied to any campus drives yet.
          </p>
          <Link
            to="/student/drives"
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold rounded-xl shadow-xs transition-colors"
          >
            <span>Browse eligible drives</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <SummaryCard
              label="Total applications"
              value={applications.length}
              hint={`${counts.progress} in progress · ${counts.offer} selected · ${counts.closed} closed`}
            />
            <SummaryCard
              label="Next interview"
              value={nextSlot ? `${dayLabel(nextSlot.startTime)}, ${timeLabel(nextSlot.startTime)}` : 'None scheduled'}
              hint={
                nextSlot
                  ? `${nextSlot.round?.name || 'Interview'} · ${nextSlot.round?.drive?.company?.name || 'Recruiter'}`
                  : 'It shows here once a round is booked'
              }
            />
            <SummaryCard
              label="Selected"
              value={counts.offer}
              hint={selectedNames.length ? selectedNames.join(', ') : 'No selections yet'}
            />
            <SummaryCard
              label="Closed"
              value={counts.closed}
              hint={closedNames.length ? `Not selected: ${closedNames.join(', ')}` : 'Nothing closed'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
            <section className="lg:col-span-3 bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex flex-wrap gap-2">
                {FILTERS.map((f) => {
                  const on = filter === f.key;
                  return (
                    <button
                      key={f.key}
                      type="button"
                      onClick={() => setFilter(f.key)}
                      aria-pressed={on}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                        on
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {f.label} <span className={on ? 'text-white/80' : 'text-slate-400'}>{counts[f.key]}</span>
                    </button>
                  );
                })}
              </div>
              {visible.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">No applications match your filter.</p>
              ) : (
                visible.map((app) => (
                  <ApplicationRow key={app._id} app={app} selected={app._id === selectedId} onSelect={handleSelect} />
                ))
              )}
            </section>

            <div className="lg:col-span-2" ref={panelRef}>
              <ApplicationPanel
                key={selectedId}
                app={selectedApp}
                timelineData={timelineData}
                loading={timelineLoading}
                slots={interviewSlots}
                onOfferResponse={handleOfferResponse}
                responding={respondingOffer}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default MyApplications;
