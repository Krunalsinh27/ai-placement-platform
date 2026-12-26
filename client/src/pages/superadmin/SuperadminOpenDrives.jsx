import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { confirmAction } from '../../utils/confirmStore';
import OpenDriveReviewList from '../../components/superadmin/OpenDriveReviewList';

export default function SuperadminOpenDrives() {
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/drives/moderation/queue');
      setDrives(res.data.drives || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load open drives');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const decide = async (drive, action) => {
    if (action === 'reject') {
      const ok = await confirmAction({
        title: 'Reject this open drive?',
        message: `"${drive.role}" at ${drive.company?.name || 'this company'} will be closed and hidden from students.`,
        confirmLabel: 'Reject drive',
        tone: 'danger',
      });
      if (!ok) return;
    }
    setBusyId(drive._id);
    try {
      await api.put(`/drives/${drive._id}/moderation`, { action });
      toast.success(action === 'approve' ? 'Drive approved and live' : 'Drive rejected');
      setDrives((prev) => prev.filter((d) => d._id !== drive._id));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update the drive');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Open drive review</h1>
        <p className="text-sm text-slate-500 mt-1">
          Open drives are visible to students of every college. Check first-time companies and flagged posts here before they go live.
        </p>
      </div>
      {loading ? (
        <div className="h-32 rounded-xl bg-slate-100 animate-pulse" />
      ) : (
        <OpenDriveReviewList
          drives={drives}
          busyId={busyId}
          onApprove={(d) => decide(d, 'approve')}
          onReject={(d) => decide(d, 'reject')}
        />
      )}
    </div>
  );
}
