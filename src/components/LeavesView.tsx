import React, { useEffect, useState, useCallback } from 'react';
import { apiRequest } from '../lib/api';
import type { Course, LeaveRequest, User } from '../types';

interface LeavesViewProps {
  user: User;
  onNotify: (msg: string) => void;
}

const LEAVE_STYLE: Record<string, string> = {
  pending: 'text-[#B45309]',
  approved: 'text-[#15803D]',
  rejected: 'text-[#B91C1C]',
};

const LEAVE_LABEL: Record<string, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function LeavesView({ user, onNotify }: LeavesViewProps) {
  const [leaves, setLeaves] = useState<LeaveRequest[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Student form state
  const today = new Date().toISOString().slice(0, 10);
  const [courseId, setCourseId] = useState('');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadLeaves = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [lvData, crsData] = await Promise.all([
        apiRequest<{ leaves: LeaveRequest[] }>('/api/leaves'),
        apiRequest<{ courses: Course[] }>('/api/courses'),
      ]);
      setLeaves(lvData.leaves);
      setCourses(crsData.courses);
      if (crsData.courses.length > 0 && !courseId) {
        setCourseId(crsData.courses[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leave requests.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadLeaves();
  }, [loadLeaves]);

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiRequest('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({ courseId, startDate, endDate, reason: reason.trim() }),
      });
      setReason('');
      onNotify('Leave request submitted for faculty review.');
      await loadLeaves();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit leave request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    setError('');
    try {
      const res = await apiRequest<{ excusedDays?: number }>(`/api/leaves/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status,
          reviewNote:
            status === 'approved'
              ? 'Approved via RollCall dashboard. Matching weekdays marked Excused.'
              : 'Not approved.',
        }),
      });
      if (status === 'approved' && (res.excusedDays ?? 0) > 0) {
        onNotify(`Leave approved. Marked ${res.excusedDays} weekday(s) as Excused in attendance.`);
      } else {
        onNotify(`Leave request marked as ${status}.`);
      }
      await loadLeaves();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update leave request.');
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          {error}
        </div>
      )}

      {user.role === 'student' && (
        <form onSubmit={handleSubmitLeave} className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
          <div>
            <h3 className="text-base font-semibold text-[#0F172A]">Request leave</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              Submit an absence request to your course instructor for approval.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label htmlFor="lv-course" className="block text-xs font-medium text-[#64748B] mb-1.5">
                Course
              </label>
              <select
                id="lv-course"
                required
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="lv-start" className="block text-xs font-medium text-[#64748B] mb-1.5">
                Start date
              </label>
              <input
                id="lv-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="lv-end" className="block text-xs font-medium text-[#64748B] mb-1.5">
                End date
              </label>
              <input
                id="lv-end"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lv-reason" className="block text-xs font-medium text-[#64748B] mb-1.5">
              Reason for absence
            </label>
            <textarea
              id="lv-reason"
              required
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly describe the reason for your leave..."
              className="w-full px-3 py-2 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors"
            >
              {submitting ? 'Submitting...' : 'Submit leave request'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E4E7EC]">
          <h3 className="text-base font-semibold text-[#0F172A]">
            {user.role === 'student' ? 'My leave history' : 'Student leave requests'}
          </h3>
        </div>
        {loading ? (
          <div className="p-8 text-sm text-[#64748B]">Loading leave requests...</div>
        ) : leaves.length === 0 ? (
          <div className="p-10 text-sm text-[#64748B]">No leave requests found.</div>
        ) : (
          <div className="overflow-x-auto clean-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-left text-xs font-medium text-[#64748B]">
                  {user.role !== 'student' && <th className="py-3 px-6 whitespace-nowrap">Student</th>}
                  <th className="py-3 px-6 whitespace-nowrap">Course</th>
                  <th className="py-3 px-4 whitespace-nowrap">Dates</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4 whitespace-nowrap">Status</th>
                  {user.role !== 'student' && <th className="py-3 px-6 text-right whitespace-nowrap">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {leaves.map((lv) => (
                  <tr key={lv.id} className="hover:bg-[#F8FAFC] transition-colors">
                    {user.role !== 'student' && (
                      <td className="py-3 px-6 whitespace-nowrap">
                        <div className="font-medium text-[#0F172A]">{lv.studentName}</div>
                        <div className="text-xs font-mono tabular-nums text-[#64748B]">{lv.rollNumber}</div>
                      </td>
                    )}
                    <td className="py-3 px-6 whitespace-nowrap">
                      <div className="font-mono text-xs font-medium text-[#0F172A]">{lv.courseCode}</div>
                      <div className="text-xs text-[#64748B]">{lv.courseName}</div>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#475569] whitespace-nowrap">
                      {lv.startDate} to {lv.endDate}
                    </td>
                    <td className="py-3 px-4 text-xs text-[#334155] max-w-xs">
                      <div>{lv.reason}</div>
                      {lv.reviewNote && (
                        <div className="mt-1 text-[#64748B]">
                          Note: {lv.reviewNote}
                        </div>
                      )}
                    </td>
                    <td className={`py-3 px-4 text-xs font-semibold whitespace-nowrap ${LEAVE_STYLE[lv.status]}`}>
                      {LEAVE_LABEL[lv.status]}
                    </td>
                    {user.role !== 'student' && (
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        {lv.status === 'pending' ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleReview(lv.id, 'approved')}
                              className="px-3 py-1.5 text-xs font-medium text-[#15803D] border border-[#BBF7D0] bg-[#F0FDF4] hover:bg-[#DCFCE7] rounded-md transition-colors"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReview(lv.id, 'rejected')}
                              className="px-3 py-1.5 text-xs font-medium text-[#B91C1C] border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] rounded-md transition-colors"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-[#64748B]">
                            {lv.reviewedByName ? `By ${lv.reviewedByName}` : 'Reviewed'}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
