import { useEffect, useState, useCallback, useMemo } from 'react';
import { Download, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../lib/api';
import type { AttendanceRecord, Course, StudentCourseReportRow, User } from '../types';

interface RecordsViewProps {
  user: User;
  onNotify: (msg: string) => void;
}

const STATUS_STYLE: Record<string, string> = {
  present: 'text-[#15803D]',
  late: 'text-[#B45309]',
  absent: 'text-[#B91C1C]',
  excused: 'text-[#475569]',
};

const CELL_STYLE: Record<string, string> = {
  present: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#15803D]',
  late: 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]',
  absent: 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]',
  excused: 'bg-[#F1F5F9] border-[#CBD5E1] text-[#475569]',
};

const STATUS_LABEL: Record<string, string> = {
  present: 'Present',
  late: 'Late',
  absent: 'Absent',
  excused: 'Excused',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function RecordsView({ user, onNotify }: RecordsViewProps) {
  const [mode, setMode] = useState<'ledger' | 'summary' | 'calendar'>('ledger');
  const [courses, setCourses] = useState<Course[]>([]);
  const [students, setStudents] = useState<User[]>([]);
  const [courseId, setCourseId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [summaryRows, setSummaryRows] = useState<StudentCourseReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ courses: Course[] }>('/api/courses')
      .then((d) => setCourses(d.courses))
      .catch(() => {});
    if (user.role !== 'student') {
      apiRequest<{ users: User[] }>('/api/users?role=student')
        .then((d) => {
          setStudents(d.users);
          if (d.users.length > 0 && !studentId) {
            setStudentId(d.users[0].id);
          }
        })
        .catch(() => {});
    }
  }, [user.role, studentId]);

  const monthRange = useMemo(() => {
    const first = new Date(Date.UTC(monthCursor.year, monthCursor.month, 1));
    const last = new Date(Date.UTC(monthCursor.year, monthCursor.month + 1, 0));
    return {
      from: first.toISOString().slice(0, 10),
      to: last.toISOString().slice(0, 10),
      daysInMonth: last.getUTCDate(),
      startWeekday: first.getUTCDay(),
      label: first.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    };
  }, [monthCursor]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (mode === 'ledger') {
        const params = new URLSearchParams();
        if (courseId) params.set('courseId', courseId);
        if (fromDate) params.set('from', fromDate);
        if (toDate) params.set('to', toDate);
        if (status) params.set('status', status);
        if (search.trim()) params.set('search', search.trim());
        const data = await apiRequest<{ records: AttendanceRecord[] }>(`/api/attendance?${params.toString()}`);
        setRecords(data.records);
      } else if (mode === 'summary') {
        const params = new URLSearchParams();
        if (courseId) params.set('courseId', courseId);
        if (fromDate) params.set('from', fromDate);
        if (toDate) params.set('to', toDate);
        const data = await apiRequest<{ rows: StudentCourseReportRow[] }>(
          `/api/attendance/report?${params.toString()}`
        );
        const q = search.trim().toLowerCase();
        setSummaryRows(
          q
            ? data.rows.filter((r) =>
                `${r.studentName} ${r.rollNumber} ${r.courseCode} ${r.courseName}`.toLowerCase().includes(q)
              )
            : data.rows
        );
      } else {
        const params = new URLSearchParams();
        params.set('from', monthRange.from);
        params.set('to', monthRange.to);
        if (courseId) params.set('courseId', courseId);
        if (user.role !== 'student' && studentId) params.set('studentId', studentId);
        const data = await apiRequest<{ records: AttendanceRecord[] }>(`/api/attendance?${params.toString()}`);
        setRecords(data.records);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load attendance data.');
    } finally {
      setLoading(false);
    }
  }, [mode, courseId, fromDate, toDate, status, search, monthRange, user.role, studentId]);

  useEffect(() => {
    const timer = setTimeout(loadData, 160);
    return () => clearTimeout(timer);
  }, [loadData]);

  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams();
      if (courseId) params.set('courseId', courseId);
      if (fromDate) params.set('from', fromDate);
      if (toDate) params.set('to', toDate);
      const q = params.toString() ? `?${params.toString()}` : '';
      await downloadAuthenticatedFile(`/api/attendance/export.csv${q}`, 'rollcall-attendance.csv');
      onNotify('Attendance CSV downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV export failed.');
    }
  };

  const shiftMonth = (delta: number) => {
    setMonthCursor((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  // Map calendar day -> records on that day
  const recordsByDate = useMemo(() => {
    const map = new Map<string, AttendanceRecord[]>();
    records.forEach((r) => {
      const arr = map.get(r.date) || [];
      arr.push(r);
      map.set(r.date, arr);
    });
    return map;
  }, [records]);

  const calendarCells = useMemo(() => {
    const cells: Array<{ day: number | null; date: string | null }> = [];
    for (let i = 0; i < monthRange.startWeekday; i++) {
      cells.push({ day: null, date: null });
    }
    const mm = String(monthCursor.month + 1).padStart(2, '0');
    for (let d = 1; d <= monthRange.daysInMonth; d++) {
      const dd = String(d).padStart(2, '0');
      cells.push({ day: d, date: `${monthCursor.year}-${mm}-${dd}` });
    }
    return cells;
  }, [monthCursor, monthRange]);

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
            {[
              { id: 'ledger', label: 'Daily ledger' },
              { id: 'summary', label: 'Summary report' },
              { id: 'calendar', label: 'Monthly calendar' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id as 'ledger' | 'summary' | 'calendar')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  mode === tab.id ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-4 inline-flex items-center gap-2 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Download CSV
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {mode !== 'calendar' ? (
            <div className="relative">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={user.role === 'student' ? 'Search course...' : 'Search student or course...'}
                className="w-full h-9 pl-9 pr-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
              />
            </div>
          ) : user.role !== 'student' ? (
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full h-9 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
            >
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.rollNumber ? `${s.rollNumber} · ` : ''}{s.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="h-9 px-3 flex items-center text-xs text-[#64748B] bg-[#F8FAFC] border border-[#E4E7EC] rounded-md">
              {user.name} · {user.rollNumber || user.email}
            </div>
          )}

          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="w-full h-9 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
          >
            <option value="">All courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>

          {mode !== 'calendar' ? (
            <>
              <div className="relative">
                <span className="text-[10px] font-medium text-[#64748B] absolute -top-2 left-2 bg-white px-1">From</span>
                <input
                  type="date"
                  aria-label="From date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full h-9 px-3 text-sm font-mono tabular-nums bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
                />
              </div>
              <div className="relative">
                <span className="text-[10px] font-medium text-[#64748B] absolute -top-2 left-2 bg-white px-1">To</span>
                <input
                  type="date"
                  aria-label="To date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full h-9 px-3 text-sm font-mono tabular-nums bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
                />
              </div>
              {mode === 'ledger' ? (
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full h-9 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
                >
                  <option value="">All statuses</option>
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="late">Late</option>
                  <option value="excused">Excused</option>
                </select>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                    setCourseId('');
                    setSearch('');
                  }}
                  className="h-9 px-3 text-xs font-medium text-[#475569] border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-md transition-colors"
                >
                  Clear filters
                </button>
              )}
            </>
          ) : (
            <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-end gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="h-9 w-9 inline-flex items-center justify-center border border-[#D0D5DD] rounded-md hover:bg-[#F8FAFC]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="min-w-[140px] text-center text-sm font-semibold text-[#0F172A]">
                {monthRange.label}
              </span>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="h-9 w-9 inline-flex items-center justify-center border border-[#D0D5DD] rounded-md hover:bg-[#F8FAFC]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          {error}
        </div>
      )}

      {/* Body View */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-[#64748B]">Loading records...</div>
        ) : mode === 'calendar' ? (
          <div className="p-5">
            <div className="grid grid-cols-7 gap-2 mb-2 text-center text-xs font-semibold text-[#64748B]">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="py-1">{wd}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-2">
              {calendarCells.map((cell, idx) => {
                if (!cell.day || !cell.date) {
                  return <div key={`empty-${idx}`} className="h-24 rounded-md bg-[#F8FAFC]/60" />;
                }
                const dayRecs = recordsByDate.get(cell.date) || [];
                return (
                  <div
                    key={cell.date}
                    className="min-h-[96px] p-2 rounded-md border border-[#E4E7EC] bg-white flex flex-col gap-1"
                  >
                    <div className="text-xs font-mono tabular-nums font-semibold text-[#475569]">
                      {cell.day}
                    </div>
                    <div className="flex flex-col gap-1 overflow-hidden">
                      {dayRecs.slice(0, 3).map((rec) => (
                        <div
                          key={rec.id}
                          title={`${rec.courseCode}: ${STATUS_LABEL[rec.status]}${rec.remarks ? ` — ${rec.remarks}` : ''}`}
                          className={`px-1.5 py-0.5 text-[10.5px] font-medium border rounded truncate ${CELL_STYLE[rec.status]}`}
                        >
                          {courseId ? STATUS_LABEL[rec.status] : `${rec.courseCode} · ${STATUS_LABEL[rec.status]}`}
                        </div>
                      ))}
                      {dayRecs.length > 3 && (
                        <span className="text-[10px] text-[#64748B]">+{dayRecs.length - 3} more</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 pt-4 border-t border-[#E4E7EC] flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
              <span className="text-[#15803D] font-medium">Present</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#B45309] font-medium">Late</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#B91C1C] font-medium">Absent</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#475569] font-medium">Excused (includes approved leaves)</span>
            </div>
          </div>
        ) : mode === 'ledger' ? (
          records.length === 0 ? (
            <div className="p-10 text-sm text-[#64748B]">No attendance records match the current filters.</div>
          ) : (
            <div className="overflow-x-auto clean-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-left text-xs font-medium text-[#64748B]">
                    <th className="py-3 px-6 whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 whitespace-nowrap">Course</th>
                    <th className="py-3 px-4 whitespace-nowrap">Roll No</th>
                    <th className="py-3 px-4 whitespace-nowrap">Student</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-6 whitespace-nowrap">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {records.slice(0, 120).map((r) => (
                    <tr key={r.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-2.5 px-6 font-mono tabular-nums text-xs text-[#475569] whitespace-nowrap">
                        {r.date}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <span className="font-mono text-xs font-medium text-[#0F172A]">{r.courseCode}</span>
                        <span className="text-xs text-[#64748B] ml-2 hidden md:inline">{r.courseName}</span>
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#475569] whitespace-nowrap">
                        {r.rollNumber}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#0F172A] whitespace-nowrap">{r.studentName}</td>
                      <td className={`py-2.5 px-4 text-xs font-semibold whitespace-nowrap ${STATUS_STYLE[r.status]}`}>
                        {STATUS_LABEL[r.status]}
                      </td>
                      <td className="py-2.5 px-6 text-xs text-[#64748B] max-w-[240px] truncate">
                        {r.remarks || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {records.length > 120 && (
                <div className="px-6 py-3 border-t border-[#E4E7EC] text-xs text-[#64748B]">
                  Showing the latest 120 of {records.length} matching records. Narrow dates or download CSV for the complete export.
                </div>
              )}
            </div>
          )
        ) : summaryRows.length === 0 ? (
          <div className="p-10 text-sm text-[#64748B]">No summary rows match your filters.</div>
        ) : (
          <div className="overflow-x-auto clean-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-left text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6 whitespace-nowrap">Roll No</th>
                  <th className="py-3 px-4 whitespace-nowrap">Student</th>
                  <th className="py-3 px-4 whitespace-nowrap">Course</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Present</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Late</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Absent</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Excused</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Rate</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">Eligibility</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {summaryRows.map((row) => (
                  <tr key={`${row.courseId}-${row.studentId}`} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-2.5 px-6 font-mono tabular-nums text-xs text-[#475569]">{row.rollNumber}</td>
                    <td className="py-2.5 px-4 font-medium text-[#0F172A]">{row.studentName}</td>
                    <td className="py-2.5 px-4">
                      <span className="font-mono text-xs text-[#0F172A]">{row.courseCode}</span>
                      <span className="text-xs text-[#64748B] ml-2 hidden lg:inline">{row.courseName}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#15803D]">{row.present}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#B45309]">{row.late}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#B91C1C]">{row.absent}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-[#475569]">{row.excused}</td>
                    <td className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${row.eligible ? 'text-[#0F172A]' : 'text-[#B91C1C]'}`}>
                      {row.rate.toFixed(1)}%
                    </td>
                    <td className={`py-2.5 px-6 text-right text-xs font-semibold whitespace-nowrap ${row.eligible ? 'text-[#15803D]' : 'text-[#B91C1C]'}`}>
                      {row.eligible ? 'Eligible' : 'Shortage'}
                    </td>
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
