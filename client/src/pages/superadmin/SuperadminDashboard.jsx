import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import {
  Building2,
  Users,
  Briefcase,
  CheckCircle2,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { confirmAction } from '../../utils/confirmStore';
import ApprovalsQueue from '../../components/superadmin/ApprovalsQueue';

const SuperadminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState(null);

  const fetchOverview = async () => {
    setLoading(true);
    try {
      const res = await api.get('/superadmin/overview');
      if (res.data.success) {
        setData(res.data);
      }
    } catch (err) {
      toast.error('Failed to load platform overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleApprove = async (row) => {
    setBusyKey(row.key);
    try {
      if (row.kind === 'college') {
        await api.put(`/superadmin/colleges/${row.id}/status`, { status: 'approved' });
      } else if (row.kind === 'analyst') {
        await api.put(`/superadmin/analysts/${row.id}/status`, { status: 'approved' });
      } else {
        await api.put(`/superadmin/pending-accounts/${row.id}/approve`);
      }
      toast.success(`${row.name} approved`);
      fetchOverview();
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to approve ${row.name}`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleReject = async (row) => {
    const isCollege = row.kind === 'college';
    const ok = await confirmAction({
      title: isCollege ? 'Reject college' : 'Reject registration',
      message: isCollege
        ? `Reject ${row.name}? The college will be marked as rejected.`
        : `Reject and remove the registration for ${row.name}? This deletes the pending account.`,
      confirmLabel: isCollege ? 'Reject college' : 'Reject and remove',
      tone: 'danger',
    });
    if (!ok) return;
    setBusyKey(row.key);
    try {
      if (isCollege) {
        await api.put(`/superadmin/colleges/${row.id}/status`, { status: 'rejected' });
      } else {
        await api.put(`/superadmin/pending-accounts/${row.id}/reject`);
      }
      toast.success(`${row.name} rejected`);
      fetchOverview();
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to reject ${row.name}`);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="pb-2 border-b border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Platform Superadmin Overview
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Centralized administrative management across colleges, analysts, employers, and system records.
        </p>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Colleges */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span>Colleges</span>
            <Building2 className="w-4 h-4 text-brand-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {loading ? '...' : data?.totals?.colleges?.total ?? 0}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1 font-medium">
            <span className="text-emerald-600 font-semibold">{data?.totals?.colleges?.approved ?? 0} approved</span>
            <span>•</span>
            <span className="text-amber-600 font-semibold">{data?.totals?.colleges?.pending ?? 0} pending</span>
          </div>
        </div>

        {/* Students */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span>Total Students</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {loading ? '...' : data?.totals?.students ?? 0}
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Active enrolled profiles</span>
        </div>

        {/* Recruiters & Employers */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span>Employers</span>
            <Briefcase className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {loading ? '...' : data?.totals?.recruiters?.totalCompanies ?? 0}
          </div>
          <span className="text-[11px] font-semibold text-emerald-600 mt-1 block">
            {data?.totals?.recruiters?.verifiedCompanies ?? 0} verified companies
          </span>
        </div>

        {/* Drives */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span>Recruitment Drives</span>
            <TrendingUp className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900">
            {loading ? '...' : data?.totals?.drives ?? 0}
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Campus drives hosted</span>
        </div>

        {/* Placements */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span>Accepted Offers</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-600">
            {loading ? '...' : data?.totals?.placements ?? 0}
          </div>
          <span className="text-[10px] text-slate-400 mt-1 block">Verified placements</span>
        </div>

        {/* Pending Accounts Override Card */}
        <Link
          to="/superadmin/pending-accounts"
          className="bg-white p-4 rounded-xl border border-slate-200/80 shadow-xs hover:border-amber-300 transition-colors block group"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs mb-1">
            <span className="group-hover:text-amber-700 font-semibold">Pending Accounts</span>
            <UserCheck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-600">
            {loading ? '...' : data?.totals?.pendingAccounts ?? 0}
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-1 font-medium">
            <span className="text-purple-600 font-semibold">{data?.pendingCounts?.tpos ?? 0} TPO</span>
            <span>•</span>
            <span className="text-brand-600 font-semibold">{data?.pendingCounts?.students ?? 0} Student</span>
          </div>
        </Link>
      </div>

      {/* Approvals queue: colleges, analysts and accounts in one list */}
      <ApprovalsQueue
        data={data}
        loading={loading}
        busyKey={busyKey}
        onApprove={handleApprove}
        onReject={handleReject}
      />
    </div>
  );
};

export default SuperadminDashboard;

