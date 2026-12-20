export type UserRole = 'admin' | 'teacher' | 'student';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  rollNumber?: string;
  semester?: string;
  createdAt: string;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  department: string;
  semester: string;
  schedule: string;
  room: string;
  teacherId: string;
  teacherName?: string;
  studentIds: string[];
  enrolledCount?: number;
}

export interface AttendanceRecord {
  id: string;
  courseId: string;
  courseCode?: string;
  courseName?: string;
  studentId: string;
  studentName?: string;
  rollNumber?: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  remarks: string;
  markedBy: string;
  markedByName?: string;
  updatedAt: string;
}

export interface LeaveRequest {
  id: string;
  studentId: string;
  studentName?: string;
  rollNumber?: string;
  courseId: string;
  courseCode?: string;
  courseName?: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  reviewedBy?: string;
  reviewedByName?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DailyTrendPoint {
  date: string;
  label: string;
  rate: number;
  present: number;
  late: number;
  absent: number;
  excused: number;
  total: number;
}

export interface CourseSummaryStat {
  courseId: string;
  code: string;
  name: string;
  department: string;
  teacherName: string;
  totalSessions: number;
  presentCount: number;
  lateCount: number;
  absentCount: number;
  excusedCount: number;
  rate: number;
  studentCount: number;
}

export interface ShortageAlert {
  studentId: string;
  studentName: string;
  rollNumber: string;
  email: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  attended: number;
  total: number;
  rate: number;
  neededFor75: number;
}

export interface DashboardSummary {
  role: UserRole;
  kpis: {
    overallRate: number;
    totalStudents: number;
    totalTeachers: number;
    totalCourses: number;
    presentToday: number;
    absentToday: number;
    pendingLeaves: number;
    shortageCount: number;
    classesAttended: number;
    totalClasses: number;
    neededFor75: number;
  };
  trend: DailyTrendPoint[];
  courseStats: CourseSummaryStat[];
  shortages: ShortageAlert[];
  recentActivity: AttendanceRecord[];
  pendingLeaveRequests: LeaveRequest[];
}

export interface StudentCourseReportRow {
  studentId: string;
  studentName: string;
  rollNumber: string;
  email: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  present: number;
  late: number;
  absent: number;
  excused: number;
  total: number;
  rate: number;
  eligible: boolean;
}

export interface ExportFileEntry {
  path: string;
  language: string;
  description: string;
  content: string;
}

export interface DiagramEntry {
  id: string;
  title: string;
  description: string;
  svgFile: string;
  mdFile: string;
  svgUrl: string;
  mdUrl: string;
}

