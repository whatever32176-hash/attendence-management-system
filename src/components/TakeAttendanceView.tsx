import { useEffect, useState, useCallback } from 'react';
import { Check, CheckCheck } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AttendanceRecord, AttendanceStatus, Course, User } from '../types';

interface CourseWithStudents extends Course {
  students?: User[];
}

interface TakeAttendanceViewProps {
  onSaved: (message: string) => void;
}

const STATUS_OPTIONS: Array<{ value: AttendanceStatus; label: string; activeClass: string }> = [
  { value: 'present', label: 'Present', activeClass: 'bg-[#15803D] text-white' },
  { value: 'absent', label: 'Absent', activeClass: 'bg-[#B91C1C] text-white' },
  { value: 'late', label: 'Late', activeClass: 'bg-[#B45309] text-white' },
  { value: 'excused', label: 'Excused', activeClass: 'bg-[#475569] text-white' },
];

export function TakeAttendanceView({ onSaved }: TakeAttendanceViewProps) {
  const [courses, setCourses] = useState<CourseWithStudents[]>([]);
  const [courseId, setCourseId] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entries, setEntries] = useState<Record<string, { status: AttendanceStatus; remarks: string }>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [loadedExisting, setLoadedExisting] = useState(false);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiRequest<{ courses: CourseWithStudents[] }>('/api/courses?includeStudents=1');
      setCourses(data.courses);
      if (data.courses.length > 0 && !courseId) {
        setCourseId(data.courses[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load courses.');
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const selectedCourse = courses.find((c) => c.id === courseId);

  const loadExistingRollCall = useCallback(async () => {
    if (!selectedCourse || !date) return;
    setError('');
    try {
      const data = await apiRequest<{ records: AttendanceRecord[] }>(
        `/api/attendance?courseId=${encodeURIComponent(selectedCourse.id)}&date=${encodeURIComponent(date)}`
      );
      const map: Record<string, { status: AttendanceStatus; remarks: string }> = {};
      (selectedCourse.students || []).forEach((s) => {
        const found = data.records.find((r) => r.studentId === s.id);
        map[s.id] = {
          status: found ? found.status : 'present',
          remarks: found ? found.remarks : '',
        };
      });
      setEntries(map);
      setLoadedExisting(data.records.length > 0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load existing attendance.');
    }
  }, [selectedCourse, date]);

  useEffect(() => {
    loadExistingRollCall();
  }, [loadExistingRollCall]);

  const setStudentStatus = (studentId: string, status: AttendanceStatus) => {
    setEntries((prev) => ({
      ...prev,
      [studentId]: { status, remarks: prev[studentId]?.remarks || '' },
    }));
  };

  const setStudentRemarks = (studentId: string, remarks: string) => {
    setEntries((prev) => ({
      ...prev,
      [studentId]: { status: prev[studentId]?.status || 'present', remarks },
    }));
  };

  const markAll = (status: AttendanceStatus) => {
    if (!selectedCourse?.students) return;
    const next: Record<string, { status: AttendanceStatus; remarks: string }> = {};
    selectedCourse.students.forEach((s) => {
      next[s.id] = { status, remarks: entries[s.id]?.remarks || '' };
    });
    setEntries(next);
  };

  const handleSave = async () => {
    if (!selectedCourse?.students?.length) return;
    setSaving(true);
    setError('');
    try {
      const payload = {
        courseId: selectedCourse.id,
        date,
        entries: selectedCourse.students.map((s) => ({
          studentId: s.id,
          status: entries[s.id]?.status || 'present',
          remarks: entries[s.id]?.remarks || '',
        })),
      };
      const result = await apiRequest<{ saved: number }>('/api/attendance/bulk', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLoadedExisting(true);
      onSaved(`Saved attendance for ${result.saved} students on ${date}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save attendance.');
    } finally {
      setSaving(false);
    }
  };

  const students = selectedCourse?.students || [];
  const summary = students.reduce(
    (acc, s) => {
      const st = entries[s.id]?.status || 'present';
      acc[st]++;
      return acc;
    },
    { present: 0, absent: 0, late: 0, excused: 0 }
  );

  if (loading) {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-8 text-sm text-[#64748B]">
        Loading courses and rosters...
      </div>
    );
  }

  if (courses.length === 0) {
    return (
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-10 text-sm text-[#64748B]">
        No courses are assigned to your account yet. Contact the administrator to assign a course.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          {error}
        </div>
      )}

      {/* Toolbar */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1 max-w-2xl">
          <div>
            <label htmlFor="att-course" className="block text-xs font-medium text-[#64748B] mb-1.5">
              Course
            </label>
            <select
              id="att-course"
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
            <label htmlFor="att-date" className="block text-xs font-medium text-[#64748B] mb-1.5">
              Session date
            </label>
            <input
              id="att-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-3 text-sm font-mono tabular-nums bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => markAll('present')}
            className="h-10 px-4 inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <CheckCheck className="w-4 h-4 text-[#15803D]" />
            Mark all present
          </button>
          <button
            type="button"
            disabled={saving || students.length === 0}
            onClick={handleSave}
            className="h-10 px-5 inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Saving...' : loadedExisting ? 'Update roll call' : 'Save roll call'}
          </button>
        </div>
      </div>

      {/* Live counts strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-1 text-xs text-[#475569]">
        <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
          <span>{students.length} students</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#15803D] font-medium">{summary.present} present</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#B91C1C] font-medium">{summary.absent} absent</span>
          <span aria-hidden="true">·</span>
          <span className="text-[#B45309] font-medium">{summary.late} late</span>
          <span aria-hidden="true">·</span>
          <span>{summary.excused} excused</span>
        </div>
        <div className="text-[#64748B]">
          {loadedExisting ? 'Editing existing saved session' : 'New unsaved session'}
        </div>
      </div>

      {/* Student Roster Table */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        <div className="overflow-x-auto clean-scroll">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-left text-xs font-medium text-[#64748B]">
                <th className="py-3 px-6 whitespace-nowrap">Roll number</th>
                <th className="py-3 px-4 whitespace-nowrap">Student</th>
                <th className="py-3 px-4 whitespace-nowrap">Status</th>
                <th className="py-3 px-6 whitespace-nowrap">Remarks (optional)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E4E7EC]">
              {students.map((student) => {
                const current = entries[student.id]?.status || 'present';
                const remarks = entries[student.id]?.remarks || '';
                return (
                  <tr key={student.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-6 font-mono tabular-nums text-xs text-[#475569] whitespace-nowrap">
                      {student.rollNumber || '-'}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F172A]">{student.name}</div>
                      <div className="text-xs text-[#64748B] font-mono">{student.email}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
                        {STATUS_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setStudentStatus(student.id, opt.value)}
                            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                              current === opt.value
                                ? opt.activeClass
                                : 'text-[#475569] hover:text-[#0F172A]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td className="py-3 px-6 min-w-[200px]">
                      <input
                        type="text"
                        value={remarks}
                        onChange={(e) => setStudentRemarks(student.id, e.target.value)}
                        placeholder="Add note..."
                        className="w-full h-9 px-3 text-xs bg-white border border-[#E4E7EC] rounded-md outline-none focus:border-[#1D4ED8]"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
