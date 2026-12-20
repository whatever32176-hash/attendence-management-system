import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar,
  ReferenceLine,
} from 'recharts';
import { ArrowRight } from 'lucide-react';
import type { DashboardSummary, User } from '../types';

interface OverviewViewProps {
  user: User;
  data: DashboardSummary;
  onNavigate: (tab: string) => void;
}

const STATUS_STYLE: Record<string, string> = {
  present: 'text-[#15803D]',
  late: 'text-[#B45309]',
  absent: 'text-[#B91C1C]',
  excused: 'text-[#475569]',
};

const STATUS_LABEL: Record<string, string> = {
  present: 'Present',
  late: 'Late',
  absent: 'Absent',
  excused: 'Excused',
};

export function OverviewView({ user, data, onNavigate }: OverviewViewProps) {
  const { kpis, trend, courseStats, shortages, recentActivity, pendingLeaveRequests } = data;
  const isStudent = user.role === 'student';

  const kpiItems = isStudent
    ? [
        {
          label: 'Overall attendance',
          value: `${kpis.overallRate.toFixed(1)}%`,
          sub: `${kpis.classesAttended} of ${kpis.totalClasses} classes attended`,
          tone: kpis.overallRate < 75 ? 'text-[#B91C1C]' : 'text-[#0F172A]',
        },
        {
          label: 'Enrolled courses',
          value: String(kpis.totalCourses),
          sub: user.semester || 'Active semester',
          tone: 'text-[#0F172A]',
        },
        {
          label: 'Courses below 75%',
          value: String(kpis.shortageCount),
          sub: kpis.shortageCount > 0 ? `${kpis.neededFor75} consecutive classes needed` : 'Meeting eligibility target',
          tone: kpis.shortageCount > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]',
        },
        {
          label: 'Pending leave requests',
          value: String(kpis.pendingLeaves),
          sub: 'Awaiting faculty review',
          tone: 'text-[#0F172A]',
        },
      ]
    : [
        {
          label: user.role === 'admin' ? 'Campus attendance rate' : 'My classes rate',
          value: `${kpis.overallRate.toFixed(1)}%`,
          sub: `${kpis.classesAttended} attended out of ${kpis.totalClasses} entries`,
          tone: 'text-[#0F172A]',
        },
        {
          label: user.role === 'admin' ? 'Total students' : 'Enrolled students',
          value: String(kpis.totalStudents),
          sub: `${kpis.totalCourses} active courses`,
          tone: 'text-[#0F172A]',
        },
        {
          label: 'Latest session',
          value: `${kpis.presentToday} / ${kpis.presentToday + kpis.absentToday}`,
          sub: `${kpis.absentToday} absent in most recent roll call`,
          tone: 'text-[#0F172A]',
        },
        {
          label: 'Below 75% threshold',
          value: String(kpis.shortageCount),
          sub: `${kpis.pendingLeaves} pending leave requests`,
          tone: kpis.shortageCount > 0 ? 'text-[#B91C1C]' : 'text-[#15803D]',
        },
      ];

  return (
    <div className="space-y-6">
      {/* Hairline-divided KPI row */}
      <div className="bg-white border border-[#E4E7EC] rounded-lg grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EC]">
        {kpiItems.map((item) => (
          <div key={item.label} className="px-6 py-5">
            <div className="text-xs font-medium text-[#64748B]">{item.label}</div>
            <div className={`mt-2 text-3xl font-semibold tracking-tight font-mono tabular-nums ${item.tone}`}>
              {item.value}
            </div>
            <div className="mt-1.5 text-xs text-[#64748B]">{item.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 bg-white border border-[#E4E7EC] rounded-lg p-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">14-day attendance trend</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Daily percentage across {isStudent ? 'your enrolled subjects' : 'assigned classes'} (75% target marked)
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#64748B] whitespace-nowrap shrink-0">
              {trend.length} sessions
            </span>
          </div>
          <div className="w-full h-64 min-h-[256px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="attArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1D4ED8" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#1D4ED8" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={{ stroke: '#E4E7EC' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E4E7EC',
                    borderRadius: '6px',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  }}
                  formatter={(value: unknown) => [`${Number(value).toFixed(1)}%`, 'Attendance']}
                />
                <ReferenceLine y={75} stroke="#B91C1C" strokeDasharray="4 4" strokeOpacity={0.55} />
                <Area
                  type="monotone"
                  dataKey="rate"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  fill="url(#attArea)"
                  activeDot={{ r: 4, fill: '#1D4ED8' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-5 bg-white border border-[#E4E7EC] rounded-lg p-6 flex flex-col">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">By course</h3>
              <p className="text-xs text-[#64748B] mt-0.5">Cumulative attendance percentage</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('courses')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 inline-flex items-center gap-1"
            >
              View courses
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="w-full h-64 min-h-[256px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseStats} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E4E7EC" vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fill: '#0F172A', fontSize: 12, fontWeight: 500 }}
                  axisLine={{ stroke: '#E4E7EC' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E4E7EC',
                    borderRadius: '6px',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  }}
                  formatter={(value: unknown) => [`${Number(value).toFixed(1)}%`, 'Rate']}
                />
                <ReferenceLine y={75} stroke="#B91C1C" strokeDasharray="4 4" strokeOpacity={0.55} />
                <Bar dataKey="rate" fill="#1D4ED8" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Data Grids */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Shortages / Alerts */}
        <div className="xl:col-span-6 bg-white border border-[#E4E7EC] rounded-lg overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">Attendance below 75%</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                {isStudent ? 'Subjects requiring extra attendance' : 'Students below minimum exam eligibility'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('records')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
            >
              Open report
            </button>
          </div>
          {shortages.length === 0 ? (
            <div className="px-6 py-10 text-sm text-[#64748B]">
              All attendance records are currently at or above the 75% eligibility requirement.
            </div>
          ) : (
            <div className="overflow-x-auto clean-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-left text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 px-6">Student</th>
                    <th className="py-2.5 px-4">Course</th>
                    <th className="py-2.5 px-4 text-right">Attended</th>
                    <th className="py-2.5 px-6 text-right">Rate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {shortages.slice(0, 6).map((s) => (
                    <tr key={`${s.courseId}-${s.studentId}`} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-6">
                        <div className="font-medium text-[#0F172A]">{s.studentName}</div>
                        <div className="text-xs text-[#64748B] font-mono tabular-nums">{s.rollNumber}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono text-xs text-[#0F172A]">{s.courseCode}</div>
                        <div className="text-xs text-[#64748B] truncate max-w-[160px]">{s.courseName}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#475569]">
                        {s.attended}/{s.total}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <div className="font-mono tabular-nums font-semibold text-[#B91C1C]">
                          {s.rate.toFixed(1)}%
                        </div>
                        <div className="text-xs text-[#64748B]">+{s.neededFor75} needed</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pending Leaves or Recent Roll Call Activity */}
        <div className="xl:col-span-6 bg-white border border-[#E4E7EC] rounded-lg overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#E4E7EC] flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A]">
                {pendingLeaveRequests.length > 0 ? 'Pending leave requests' : 'Recent roll call entries'}
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                {pendingLeaveRequests.length > 0
                  ? 'Requests awaiting approval'
                  : 'Latest saved classroom attendance'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate(pendingLeaveRequests.length > 0 ? 'leaves' : 'records')}
              className="text-xs font-medium text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0"
            >
              {pendingLeaveRequests.length > 0 ? 'Manage leaves' : 'View ledger'}
            </button>
          </div>
          {pendingLeaveRequests.length > 0 ? (
            <div className="divide-y divide-[#E4E7EC]">
              {pendingLeaveRequests.map((lv) => (
                <div key={lv.id} className="px-6 py-3.5 hover:bg-[#F8FAFC] transition-colors">
                  <div className="flex items-center justify-between gap-4">
                    <div className="font-medium text-sm text-[#0F172A]">{lv.studentName}</div>
                    <div className="text-xs font-mono tabular-nums text-[#64748B]">
                      {lv.startDate} to {lv.endDate}
                    </div>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-[#64748B]">
                    <span className="font-mono text-[#0F172A]">{lv.courseCode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{lv.reason}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : recentActivity.length === 0 ? (
            <div className="px-6 py-10 text-sm text-[#64748B]">
              No attendance entries have been recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto clean-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-left text-xs font-medium text-[#64748B]">
                    <th className="py-2.5 px-6">Student</th>
                    <th className="py-2.5 px-4">Course</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-6 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E7EC]">
                  {recentActivity.slice(0, 6).map((a) => (
                    <tr key={a.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-2.5 px-6 font-medium text-[#0F172A]">{a.studentName}</td>
                      <td className="py-2.5 px-4 font-mono text-xs text-[#475569]">{a.courseCode}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums text-xs text-[#475569]">{a.date}</td>
                      <td className={`py-2.5 px-6 text-right text-xs font-semibold ${STATUS_STYLE[a.status]}`}>
                        {STATUS_LABEL[a.status]}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
