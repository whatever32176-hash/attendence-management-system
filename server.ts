import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import JSZip from 'jszip';
import { getXamppPhpProjectFiles } from './oraclePhpProject.ts';

type UserRole = 'admin' | 'teacher' | 'student';
type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
type LeaveStatus = 'pending' | 'approved' | 'rejected';

interface StoredUser {
  id: string;
  name: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  role: UserRole;
  department: string;
  rollNumber?: string;
  semester?: string;
  createdAt: string;
}

interface StoredCourse {
  id: string;
  code: string;
  name: string;
  department: string;
  semester: string;
  schedule: string;
  room: string;
  teacherId: string;
  studentIds: string[];
}

interface StoredAttendance {
  id: string;
  courseId: string;
  studentId: string;
  date: string;
  status: AttendanceStatus;
  remarks: string;
  markedBy: string;
  updatedAt: string;
}

interface StoredLeave {
  id: string;
  studentId: string;
  courseId: string;
  startDate: string;
  endDate: string;
  reason: string;
  status: LeaveStatus;
  reviewedBy?: string;
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
}

interface DataStore {
  users: StoredUser[];
  courses: StoredCourse[];
  attendance: StoredAttendance[];
  leaves: StoredLeave[];
}

interface SessionRecord {
  userId: string;
  expiresAt: number;
}

interface AuthedRequest extends Request {
  currentUser?: StoredUser;
  sessionToken?: string;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, 'data');
const DATA_FILE = path.resolve(DATA_DIR, 'attendance_store.json');
const PORT = Number(process.env.PORT || 3000);
const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const sessions = new Map<string, SessionRecord>();

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function toPublicUser(u: StoredUser) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    department: u.department,
    rollNumber: u.rollNumber,
    semester: u.semester,
    createdAt: u.createdAt,
  };
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function recentWeekdays(count: number): string[] {
  const dates: string[] = [];
  const cursor = new Date();
  while (dates.length < count) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) {
      dates.push(isoDate(cursor));
    }
    cursor.setDate(cursor.getDate() - 1);
  }
  return dates.reverse();
}

function createSeedStore(): DataStore {
  const now = new Date().toISOString();
  const makeUser = (
    id: string,
    name: string,
    email: string,
    password: string,
    role: UserRole,
    department: string,
    rollNumber?: string,
    semester?: string
  ): StoredUser => {
    const { salt, hash } = hashPassword(password);
    return {
      id,
      name,
      email: email.toLowerCase(),
      passwordSalt: salt,
      passwordHash: hash,
      role,
      department,
      rollNumber,
      semester,
      createdAt: now,
    };
  };

  // Requested exact credentials preserved verbatim (including aysuh@gmail.com and prachi@gmail.com)
  const users: StoredUser[] = [
    makeUser('u-admin-1', 'Sanjay Verma', 'sanjay@gmail.com', 'sanjay', 'admin', 'Administration'),
    makeUser('u-tch-prachi', 'Prof. Prachi', 'prachi@gmail.com', 'prachi', 'teacher', 'Computer Science'),
    makeUser('u-tch-2', 'Prof. Vikram Rao', 'vikram@campus.edu', 'teacher', 'teacher', 'Information Systems'),
    makeUser('u-stu-1', 'Ayush Sharma', 'aysuh@gmail.com', 'ayush', 'student', 'Computer Science', 'CS2026-001', 'Semester 4'),
    makeUser('u-stu-2', 'Priya Patel', 'priya.patel@campus.edu', 'student123', 'student', 'Computer Science', 'CS2026-002', 'Semester 4'),
    makeUser('u-stu-3', 'Rohan Mehta', 'rohan.mehta@campus.edu', 'student123', 'student', 'Computer Science', 'CS2026-003', 'Semester 4'),
    makeUser('u-stu-4', 'Sneha Kulkarni', 'sneha.k@campus.edu', 'student123', 'student', 'Computer Science', 'CS2026-004', 'Semester 4'),
    makeUser('u-stu-5', 'Kabir Joshi', 'kabir.joshi@campus.edu', 'student123', 'student', 'Computer Science', 'CS2026-005', 'Semester 4'),
    makeUser('u-stu-6', 'Meera Iyer', 'meera.iyer@campus.edu', 'student123', 'student', 'Information Systems', 'CS2026-006', 'Semester 4'),
    makeUser('u-stu-7', 'Arjun Deshmukh', 'arjun.d@campus.edu', 'student123', 'student', 'Information Systems', 'CS2026-007', 'Semester 4'),
    makeUser('u-stu-8', 'Diya Menon', 'diya.menon@campus.edu', 'student123', 'student', 'Computer Science', 'CS2026-008', 'Semester 4'),
    makeUser('u-stu-9', 'Nikhil Gupta', 'nikhil.g@campus.edu', 'student123', 'student', 'Information Systems', 'CS2026-009', 'Semester 4'),
    makeUser('u-stu-10', 'Tanvi Kapoor', 'tanvi.k@campus.edu', 'student123', 'student', 'Computer Science', 'CS2026-010', 'Semester 4'),
  ];

  const allStudentIds = users.filter((u) => u.role === 'student').map((u) => u.id);

  const courses: StoredCourse[] = [
    {
      id: 'c-cs301',
      code: 'CS301',
      name: 'Database Management Systems',
      department: 'Computer Science',
      semester: 'Semester 4',
      schedule: 'Mon / Wed / Fri · 09:30',
      room: 'Hall B-204',
      teacherId: 'u-tch-prachi',
      studentIds: allStudentIds,
    },
    {
      id: 'c-cs304',
      code: 'CS304',
      name: 'Web Technologies & PHP',
      department: 'Computer Science',
      semester: 'Semester 4',
      schedule: 'Tue / Thu · 11:00',
      room: 'Lab C-102',
      teacherId: 'u-tch-prachi',
      studentIds: allStudentIds,
    },
    {
      id: 'c-cs309',
      code: 'CS309',
      name: 'Operating Systems',
      department: 'Information Systems',
      semester: 'Semester 4',
      schedule: 'Mon / Wed · 14:00',
      room: 'Hall A-108',
      teacherId: 'u-tch-2',
      studentIds: allStudentIds,
    },
  ];

  const days = recentWeekdays(14);
  const attendance: StoredAttendance[] = [];

  // Deterministic pattern so dashboards look rich & realistic with a couple of <75% shortages
  days.forEach((date, dayIdx) => {
    courses.forEach((course, courseIdx) => {
      course.studentIds.forEach((studentId, stuIdx) => {
        const seed = (dayIdx * 7 + stuIdx * 13 + courseIdx * 5) % 23;
        let status: AttendanceStatus = 'present';
        let remarks = '';

        if (studentId === 'u-stu-5' && course.id === 'c-cs301' && dayIdx % 2 === 0) {
          status = 'absent';
          remarks = 'Unexcused absence';
        } else if (studentId === 'u-stu-9' && course.id === 'c-cs304' && dayIdx % 3 !== 0) {
          status = 'absent';
          remarks = 'Missed lab session';
        } else if (studentId === 'u-stu-3' && course.id === 'c-cs309' && dayIdx % 2 === 1) {
          status = 'absent';
        } else if (studentId === 'u-stu-1' && course.id === 'c-cs304' && (dayIdx === 4 || dayIdx === 10)) {
          status = 'late';
          remarks = 'Arrived 10 min late';
        } else if (studentId === 'u-stu-1' && course.id === 'c-cs301' && dayIdx === 6) {
          status = 'absent';
          remarks = 'Medical leave';
        } else if (seed === 2 || seed === 17) {
          status = 'absent';
        } else if (seed === 9) {
          status = 'late';
          remarks = 'Transit delay';
        } else if (seed === 20 && dayIdx > 4) {
          status = 'excused';
          remarks = 'College symposium';
        }

        attendance.push({
          id: `att-${course.id}-${studentId}-${date}`,
          courseId: course.id,
          studentId,
          date,
          status,
          remarks,
          markedBy: course.teacherId,
          updatedAt: `${date}T10:15:00.000Z`,
        });
      });
    });
  });

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const twoDaysLater = new Date();
  twoDaysLater.setDate(twoDaysLater.getDate() + 3);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);

  const leaves: StoredLeave[] = [
    {
      id: 'lv-1',
      studentId: 'u-stu-1',
      courseId: 'c-cs301',
      startDate: isoDate(tomorrow),
      endDate: isoDate(twoDaysLater),
      reason: 'Scheduled dental procedure and recovery day.',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'lv-2',
      studentId: 'u-stu-4',
      courseId: 'c-cs309',
      startDate: isoDate(tomorrow),
      endDate: isoDate(tomorrow),
      reason: 'Representing the department at the inter-college hackathon.',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'lv-3',
      studentId: 'u-stu-2',
      courseId: 'c-cs304',
      startDate: isoDate(yesterday),
      endDate: isoDate(yesterday),
      reason: 'Family function out of town.',
      status: 'approved',
      reviewedBy: 'u-tch-prachi',
      reviewNote: 'Approved. Please review Lab 6 notes.',
      createdAt: yesterday.toISOString(),
      updatedAt: yesterday.toISOString(),
    },
  ];

  return { users, courses, attendance, leaves };
}

function ensureSeededAccounts(data: DataStore): boolean {
  let changed = false;
  let prachi = data.users.find((u) => u.email.toLowerCase() === 'prachi@gmail.com');
  if (!prachi) {
    const { salt, hash } = hashPassword('prachi');
    prachi = {
      id: 'u-tch-prachi',
      name: 'Prof. Prachi',
      email: 'prachi@gmail.com',
      passwordSalt: salt,
      passwordHash: hash,
      role: 'teacher',
      department: 'Computer Science',
      createdAt: new Date().toISOString(),
    };
    data.users.push(prachi);
    changed = true;
  }
  // Assign CS301 and CS304 to Prachi if still pointing to legacy u-tch-1
  data.courses.forEach((c) => {
    if ((c.code === 'CS301' || c.code === 'CS304') && c.teacherId === 'u-tch-1') {
      c.teacherId = prachi!.id;
      changed = true;
    }
  });
  data.leaves.forEach((l) => {
    if (l.reviewedBy === 'u-tch-1') {
      l.reviewedBy = prachi!.id;
      changed = true;
    }
  });
  data.attendance.forEach((a) => {
    if (a.markedBy === 'u-tch-1') {
      a.markedBy = prachi!.id;
      changed = true;
    }
  });
  return changed;
}

function loadStore(): DataStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    const seeded = createSeedStore();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seeded, null, 2), 'utf8');
    return seeded;
  }
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DataStore;
    if (ensureSeededAccounts(parsed)) {
      fs.writeFileSync(DATA_FILE, JSON.stringify(parsed, null, 2), 'utf8');
    }
    return parsed;
  } catch {
    const seeded = createSeedStore();
    fs.writeFileSync(DATA_FILE, JSON.stringify(seeded, null, 2), 'utf8');
    return seeded;
  }
}

let store: DataStore = loadStore();

function persistStore(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DATA_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

function extractToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return null;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    sessions.delete(token);
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  const user = store.users.find((u) => u.id === session.userId);
  if (!user) {
    sessions.delete(token);
    res.status(401).json({ error: 'Account no longer exists.' });
    return;
  }
  req.currentUser = user;
  req.sessionToken = token;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.currentUser || !roles.includes(req.currentUser.role)) {
      res.status(403).json({ error: 'You do not have permission to perform this action.' });
      return;
    }
    next();
  };
}

function calcRate(present: number, late: number, totalNonExcused: number): number {
  if (totalNonExcused === 0) return 100;
  return Math.round(((present + late) / totalNonExcused) * 1000) / 10;
}

function classesNeededFor75(attended: number, total: number): number {
  if (total === 0 || attended / total >= 0.75) return 0;
  // Solve (attended + x) / (total + x) >= 0.75 => x >= 3*total - 4*attended
  return Math.max(0, Math.ceil(3 * total - 4 * attended));
}

function csvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function isValidDateString(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function visibleCoursesFor(user: StoredUser): StoredCourse[] {
  if (user.role === 'admin') return store.courses;
  if (user.role === 'teacher') return store.courses.filter((c) => c.teacherId === user.id);
  return store.courses.filter((c) => c.studentIds.includes(user.id));
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// ---------- Authentication ----------
app.post('/api/auth/login', (req: Request, res: Response) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = store.users.find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, { userId: user.id, expiresAt: Date.now() + SESSION_TTL_MS });
  res.json({ token, user: toPublicUser(user) });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.sessionToken) {
    sessions.delete(req.sessionToken);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  res.json({ user: toPublicUser(req.currentUser!) });
});

app.patch('/api/auth/password', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!currentPassword || newPassword.length < 4) {
    res.status(400).json({ error: 'Current password and a new password (4+ characters) are required.' });
    return;
  }
  if (!verifyPassword(currentPassword, user.passwordSalt, user.passwordHash)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  const { salt, hash } = hashPassword(newPassword);
  user.passwordSalt = salt;
  user.passwordHash = hash;
  persistStore();
  res.json({ ok: true });
});

// ---------- Dashboard Summary ----------
app.get('/api/dashboard/summary', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const myCourses = visibleCoursesFor(user);
  const myCourseIds = new Set(myCourses.map((c) => c.id));
  const usersById = new Map(store.users.map((u) => [u.id, u]));
  const coursesById = new Map(store.courses.map((c) => [c.id, c]));

  const relevantAttendance = store.attendance.filter((a) => {
    if (!myCourseIds.has(a.courseId)) return false;
    if (user.role === 'student') return a.studentId === user.id;
    return true;
  });

  // Latest recorded date for "today" KPIs
  const uniqueDates = Array.from(new Set(relevantAttendance.map((a) => a.date))).sort();
  const latestDate = uniqueDates[uniqueDates.length - 1] || isoDate(new Date());

  const trendDates = uniqueDates.slice(-14);
  const trend = trendDates.map((date) => {
    const dayRows = relevantAttendance.filter((a) => a.date === date);
    const present = dayRows.filter((a) => a.status === 'present').length;
    const late = dayRows.filter((a) => a.status === 'late').length;
    const absent = dayRows.filter((a) => a.status === 'absent').length;
    const excused = dayRows.filter((a) => a.status === 'excused').length;
    const nonExcused = present + late + absent;
    const dt = new Date(`${date}T00:00:00Z`);
    const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
    return {
      date,
      label,
      rate: calcRate(present, late, nonExcused),
      present,
      late,
      absent,
      excused,
      total: dayRows.length,
    };
  });

  const courseStats = myCourses.map((c) => {
    const rows = relevantAttendance.filter((a) => a.courseId === c.id);
    const presentCount = rows.filter((a) => a.status === 'present').length;
    const lateCount = rows.filter((a) => a.status === 'late').length;
    const absentCount = rows.filter((a) => a.status === 'absent').length;
    const excusedCount = rows.filter((a) => a.status === 'excused').length;
    const totalSessions = new Set(rows.map((a) => a.date)).size;
    return {
      courseId: c.id,
      code: c.code,
      name: c.name,
      department: c.department,
      teacherName: usersById.get(c.teacherId)?.name || 'Unassigned',
      totalSessions,
      presentCount,
      lateCount,
      absentCount,
      excusedCount,
      rate: calcRate(presentCount, lateCount, presentCount + lateCount + absentCount),
      studentCount: c.studentIds.length,
    };
  });

  // Shortages (<75%)
  const shortages: Array<{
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
  }> = [];

  myCourses.forEach((c) => {
    const targetStudents = user.role === 'student' ? [user.id] : c.studentIds;
    targetStudents.forEach((sid) => {
      const stu = usersById.get(sid);
      if (!stu) return;
      const rows = relevantAttendance.filter((a) => a.courseId === c.id && a.studentId === sid);
      const attended = rows.filter((a) => a.status === 'present' || a.status === 'late').length;
      const total = rows.filter((a) => a.status !== 'excused').length;
      const rate = calcRate(
        rows.filter((a) => a.status === 'present').length,
        rows.filter((a) => a.status === 'late').length,
        total
      );
      if (total > 0 && rate < 75) {
        shortages.push({
          studentId: sid,
          studentName: stu.name,
          rollNumber: stu.rollNumber || '-',
          email: stu.email,
          courseId: c.id,
          courseCode: c.code,
          courseName: c.name,
          attended,
          total,
          rate,
          neededFor75: classesNeededFor75(attended, total),
        });
      }
    });
  });
  shortages.sort((a, b) => a.rate - b.rate);

  const presentTotal = relevantAttendance.filter((a) => a.status === 'present').length;
  const lateTotal = relevantAttendance.filter((a) => a.status === 'late').length;
  const absentTotal = relevantAttendance.filter((a) => a.status === 'absent').length;
  const nonExcusedTotal = presentTotal + lateTotal + absentTotal;
  const latestRows = relevantAttendance.filter((a) => a.date === latestDate);

  const relevantLeaves = store.leaves.filter((l) => {
    if (user.role === 'student') return l.studentId === user.id;
    return myCourseIds.has(l.courseId);
  });

  const pendingLeaveRequests = relevantLeaves
    .filter((l) => l.status === 'pending')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6)
    .map((l) => {
      const stu = usersById.get(l.studentId);
      const crs = coursesById.get(l.courseId);
      return {
        ...l,
        studentName: stu?.name || 'Unknown',
        rollNumber: stu?.rollNumber || '-',
        courseCode: crs?.code || '-',
        courseName: crs?.name || '-',
      };
    });

  const recentActivity = relevantAttendance
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 8)
    .map((a) => {
      const stu = usersById.get(a.studentId);
      const crs = coursesById.get(a.courseId);
      return {
        ...a,
        courseCode: crs?.code || '-',
        courseName: crs?.name || '-',
        studentName: stu?.name || 'Unknown',
        rollNumber: stu?.rollNumber || '-',
        markedByName: usersById.get(a.markedBy)?.name || 'System',
      };
    });

  const enrolledStudentCount =
    user.role === 'admin'
      ? store.users.filter((u) => u.role === 'student').length
      : new Set(myCourses.flatMap((c) => c.studentIds)).size;

  res.json({
    role: user.role,
    kpis: {
      overallRate: calcRate(presentTotal, lateTotal, nonExcusedTotal),
      totalStudents: enrolledStudentCount,
      totalTeachers: store.users.filter((u) => u.role === 'teacher').length,
      totalCourses: myCourses.length,
      presentToday: latestRows.filter((a) => a.status === 'present' || a.status === 'late').length,
      absentToday: latestRows.filter((a) => a.status === 'absent').length,
      pendingLeaves: relevantLeaves.filter((l) => l.status === 'pending').length,
      shortageCount: shortages.length,
      classesAttended: presentTotal + lateTotal,
      totalClasses: nonExcusedTotal,
      neededFor75: classesNeededFor75(presentTotal + lateTotal, nonExcusedTotal),
    },
    trend,
    courseStats,
    shortages,
    recentActivity,
    pendingLeaveRequests,
  });
});

// ---------- Users (Admin full CRUD; Teacher read students for dropdowns) ----------
app.get('/api/users', requireAuth, requireRole('admin', 'teacher'), (req: AuthedRequest, res: Response) => {
  const roleFilter = typeof req.query.role === 'string' ? req.query.role.toLowerCase() : '';
  let list = store.users;
  if (req.currentUser!.role === 'teacher') {
    const teacherCourses = visibleCoursesFor(req.currentUser!);
    const studentIds = new Set(teacherCourses.flatMap((c) => c.studentIds));
    list = list.filter((u) => u.role === 'student' && studentIds.has(u.id));
  }
  if (roleFilter === 'admin' || roleFilter === 'teacher' || roleFilter === 'student') {
    list = list.filter((u) => u.role === roleFilter);
  }
  res.json({
    users: list
      .slice()
      .sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name))
      .map(toPublicUser),
  });
});

app.post('/api/users', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const role = typeof req.body?.role === 'string' ? req.body.role.trim().toLowerCase() : '';
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : 'Computer Science';
  const rollNumber = typeof req.body?.rollNumber === 'string' ? req.body.rollNumber.trim() : undefined;
  const semester = typeof req.body?.semester === 'string' ? req.body.semester.trim() : undefined;

  if (!name || !isValidEmail(email) || password.length < 4) {
    res.status(400).json({ error: 'Name, valid email, and password (at least 4 characters) are required.' });
    return;
  }
  if (role !== 'admin' && role !== 'teacher' && role !== 'student') {
    res.status(400).json({ error: 'Role must be admin, teacher, or student.' });
    return;
  }
  if (store.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const { salt, hash } = hashPassword(password);
  const newUser: StoredUser = {
    id: `u-${crypto.randomUUID().slice(0, 8)}`,
    name,
    email,
    passwordSalt: salt,
    passwordHash: hash,
    role,
    department: department || 'Computer Science',
    rollNumber: role === 'student' ? rollNumber || undefined : undefined,
    semester: role === 'student' ? semester || 'Semester 4' : undefined,
    createdAt: new Date().toISOString(),
  };

  store.users.push(newUser);
  // Enroll new students in all existing courses for immediate attendance tracking
  if (newUser.role === 'student') {
    store.courses.forEach((c) => {
      if (!c.studentIds.includes(newUser.id)) {
        c.studentIds.push(newUser.id);
      }
    });
  }
  persistStore();
  res.status(201).json({ user: toPublicUser(newUser) });
});

app.patch('/api/users/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const user = store.users.find((u) => u.id === req.params.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (typeof req.body?.name === 'string' && req.body.name.trim()) {
    user.name = req.body.name.trim();
  }
  if (typeof req.body?.department === 'string' && req.body.department.trim()) {
    user.department = req.body.department.trim();
  }
  if (typeof req.body?.rollNumber === 'string') {
    user.rollNumber = req.body.rollNumber.trim() || undefined;
  }
  if (typeof req.body?.semester === 'string') {
    user.semester = req.body.semester.trim() || undefined;
  }
  if (typeof req.body?.role === 'string') {
    const nextRole = req.body.role.trim().toLowerCase();
    if (nextRole === 'admin' || nextRole === 'teacher' || nextRole === 'student') {
      if (nextRole === 'student' && store.courses.some((c) => c.teacherId === user.id)) {
        res.status(400).json({ error: 'Reassign this teacher\'s courses before changing their role to student.' });
        return;
      }
      user.role = nextRole;
    }
  }
  if (typeof req.body?.password === 'string' && req.body.password.length >= 4) {
    const { salt, hash } = hashPassword(req.body.password);
    user.passwordSalt = salt;
    user.passwordHash = hash;
  }

  persistStore();
  res.json({ user: toPublicUser(user) });
});

app.delete('/api/users/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  if (req.params.id === req.currentUser!.id) {
    res.status(400).json({ error: 'You cannot delete your own active admin account.' });
    return;
  }
  const idx = store.users.findIndex((u) => u.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const target = store.users[idx];
  const assignedCourses = store.courses.filter((c) => c.teacherId === target.id);
  if (assignedCourses.length > 0) {
    res.status(400).json({
      error: `Reassign ${assignedCourses.map((c) => c.code).join(', ')} to another teacher before deleting ${target.name}.`,
    });
    return;
  }
  const removed = store.users.splice(idx, 1)[0];
  store.courses.forEach((c) => {
    c.studentIds = c.studentIds.filter((id) => id !== removed.id);
  });
  store.attendance = store.attendance.filter((a) => a.studentId !== removed.id);
  store.leaves = store.leaves.filter((l) => l.studentId !== removed.id);
  for (const [tok, sess] of sessions.entries()) {
    if (sess.userId === removed.id) sessions.delete(tok);
  }
  persistStore();
  res.json({ deleted: true });
});

// ---------- Courses ----------
app.get('/api/courses', requireAuth, (req: AuthedRequest, res: Response) => {
  const usersById = new Map(store.users.map((u) => [u.id, u]));
  const courses = visibleCoursesFor(req.currentUser!).map((c) => ({
    ...c,
    teacherName: usersById.get(c.teacherId)?.name || 'Unassigned',
    enrolledCount: c.studentIds.length,
    students:
      req.query.includeStudents === '1' && req.currentUser!.role !== 'student'
        ? c.studentIds
            .map((id) => usersById.get(id))
            .filter((u): u is StoredUser => Boolean(u))
            .sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || '') || a.name.localeCompare(b.name))
            .map(toPublicUser)
        : undefined,
  }));
  res.json({ courses });
});

app.post('/api/courses', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : 'Computer Science';
  const semester = typeof req.body?.semester === 'string' ? req.body.semester.trim() : 'Semester 4';
  const schedule = typeof req.body?.schedule === 'string' ? req.body.schedule.trim() : 'Mon / Wed · 10:00';
  const room = typeof req.body?.room === 'string' ? req.body.room.trim() : 'Room 101';
  const teacherId = typeof req.body?.teacherId === 'string' ? req.body.teacherId.trim() : '';

  if (!code || !name || !teacherId) {
    res.status(400).json({ error: 'Course code, name, and assigned teacher are required.' });
    return;
  }
  if (store.courses.some((c) => c.code.toUpperCase() === code)) {
    res.status(409).json({ error: 'A course with this code already exists.' });
    return;
  }
  const teacher = store.users.find((u) => u.id === teacherId && (u.role === 'teacher' || u.role === 'admin'));
  if (!teacher) {
    res.status(400).json({ error: 'Selected teacher does not exist.' });
    return;
  }

  const studentIds = store.users.filter((u) => u.role === 'student').map((u) => u.id);
  const newCourse: StoredCourse = {
    id: `c-${crypto.randomUUID().slice(0, 8)}`,
    code,
    name,
    department,
    semester,
    schedule,
    room,
    teacherId: teacher.id,
    studentIds,
  };
  store.courses.push(newCourse);
  persistStore();
  res.status(201).json({
    course: {
      ...newCourse,
      teacherName: teacher.name,
      enrolledCount: newCourse.studentIds.length,
    },
  });
});

app.patch('/api/courses/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const course = store.courses.find((c) => c.id === req.params.id);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  if (typeof req.body?.code === 'string' && req.body.code.trim()) {
    const nextCode = req.body.code.trim().toUpperCase();
    if (store.courses.some((c) => c.id !== course.id && c.code.toUpperCase() === nextCode)) {
      res.status(409).json({ error: 'Another course already uses that code.' });
      return;
    }
    course.code = nextCode;
  }
  if (typeof req.body?.name === 'string' && req.body.name.trim()) {
    course.name = req.body.name.trim();
  }
  if (typeof req.body?.department === 'string' && req.body.department.trim()) {
    course.department = req.body.department.trim();
  }
  if (typeof req.body?.semester === 'string' && req.body.semester.trim()) {
    course.semester = req.body.semester.trim();
  }
  if (typeof req.body?.schedule === 'string' && req.body.schedule.trim()) {
    course.schedule = req.body.schedule.trim();
  }
  if (typeof req.body?.room === 'string' && req.body.room.trim()) {
    course.room = req.body.room.trim();
  }
  if (typeof req.body?.teacherId === 'string' && req.body.teacherId.trim()) {
    const teacher = store.users.find(
      (u) => u.id === req.body.teacherId && (u.role === 'teacher' || u.role === 'admin')
    );
    if (!teacher) {
      res.status(400).json({ error: 'Selected teacher does not exist.' });
      return;
    }
    course.teacherId = teacher.id;
  }
  if (Array.isArray(req.body?.studentIds)) {
    const validIds = new Set(store.users.filter((u) => u.role === 'student').map((u) => u.id));
    course.studentIds = Array.from(
      new Set(
        req.body.studentIds.filter((id: unknown): id is string => typeof id === 'string' && validIds.has(id))
      )
    );
  }

  persistStore();
  const teacher = store.users.find((u) => u.id === course.teacherId);
  res.json({
    course: {
      ...course,
      teacherName: teacher?.name || 'Unassigned',
      enrolledCount: course.studentIds.length,
    },
  });
});

app.delete('/api/courses/:id', requireAuth, requireRole('admin'), (req: AuthedRequest, res: Response) => {
  const idx = store.courses.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  const removed = store.courses.splice(idx, 1)[0];
  store.attendance = store.attendance.filter((a) => a.courseId !== removed.id);
  store.leaves = store.leaves.filter((l) => l.courseId !== removed.id);
  persistStore();
  res.json({ deleted: true });
});

// ---------- Attendance Ledger, Bulk Save, Reports & CSV ----------
app.get('/api/attendance', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const myCourses = visibleCoursesFor(user);
  const myCourseIds = new Set(myCourses.map((c) => c.id));
  const usersById = new Map(store.users.map((u) => [u.id, u]));
  const coursesById = new Map(store.courses.map((c) => [c.id, c]));

  const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : '';
  const date = typeof req.query.date === 'string' ? req.query.date : '';
  const from = typeof req.query.from === 'string' ? req.query.from : '';
  const to = typeof req.query.to === 'string' ? req.query.to : '';
  const studentId = typeof req.query.studentId === 'string' ? req.query.studentId : '';
  const status = typeof req.query.status === 'string' ? req.query.status.toLowerCase() : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  if (from && to && isValidDateString(from) && isValidDateString(to) && from > to) {
    res.status(400).json({ error: 'Start date cannot be later than end date.' });
    return;
  }

  const records = store.attendance
    .filter((a) => {
      if (!myCourseIds.has(a.courseId)) return false;
      if (user.role === 'student' && a.studentId !== user.id) return false;
      if (studentId && user.role !== 'student' && a.studentId !== studentId) return false;
      if (courseId && a.courseId !== courseId) return false;
      if (date && isValidDateString(date) && a.date !== date) return false;
      if (from && isValidDateString(from) && a.date < from) return false;
      if (to && isValidDateString(to) && a.date > to) return false;
      if (status && a.status !== status) return false;
      if (search) {
        const stu = usersById.get(a.studentId);
        const crs = coursesById.get(a.courseId);
        const hay = `${stu?.name || ''} ${stu?.rollNumber || ''} ${stu?.email || ''} ${crs?.code || ''} ${crs?.name || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      const stuA = usersById.get(a.studentId)?.rollNumber || '';
      const stuB = usersById.get(b.studentId)?.rollNumber || '';
      return stuA.localeCompare(stuB);
    })
    .map((a) => {
      const stu = usersById.get(a.studentId);
      const crs = coursesById.get(a.courseId);
      return {
        ...a,
        courseCode: crs?.code || '-',
        courseName: crs?.name || '-',
        studentName: stu?.name || 'Unknown',
        rollNumber: stu?.rollNumber || '-',
        markedByName: usersById.get(a.markedBy)?.name || 'System',
      };
    });

  res.json({ records });
});

app.post('/api/attendance/bulk', requireAuth, requireRole('admin', 'teacher'), (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId : '';
  const date = typeof req.body?.date === 'string' ? req.body.date : '';
  const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];

  if (!courseId || !isValidDateString(date) || entries.length === 0) {
    res.status(400).json({ error: 'Valid course, date, and attendance entries are required.' });
    return;
  }

  const course = store.courses.find((c) => c.id === courseId);
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  if (user.role === 'teacher' && course.teacherId !== user.id) {
    res.status(403).json({ error: 'You are not assigned to mark attendance for this course.' });
    return;
  }

  const allowedStatuses: AttendanceStatus[] = ['present', 'absent', 'late', 'excused'];
  const now = new Date().toISOString();
  let saved = 0;

  entries.forEach((entry: unknown) => {
    if (!entry || typeof entry !== 'object') return;
    const raw = entry as { studentId?: unknown; status?: unknown; remarks?: unknown };
    const studentId = typeof raw.studentId === 'string' ? raw.studentId : '';
    const status = typeof raw.status === 'string' ? raw.status.toLowerCase() : '';
    const remarks = typeof raw.remarks === 'string' ? raw.remarks.trim().slice(0, 200) : '';

    if (!course.studentIds.includes(studentId)) return;
    if (!allowedStatuses.includes(status as AttendanceStatus)) return;

    const existing = store.attendance.find(
      (a) => a.courseId === courseId && a.studentId === studentId && a.date === date
    );
    if (existing) {
      existing.status = status as AttendanceStatus;
      existing.remarks = remarks;
      existing.markedBy = user.id;
      existing.updatedAt = now;
    } else {
      store.attendance.push({
        id: `att-${courseId}-${studentId}-${date}`,
        courseId,
        studentId,
        date,
        status: status as AttendanceStatus,
        remarks,
        markedBy: user.id,
        updatedAt: now,
      });
    }
    saved++;
  });

  persistStore();
  res.json({ saved, date, courseId });
});

app.get('/api/attendance/report', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const myCourses = visibleCoursesFor(user);
  const usersById = new Map(store.users.map((u) => [u.id, u]));
  const courseFilter = typeof req.query.courseId === 'string' ? req.query.courseId : '';
  const from = typeof req.query.from === 'string' ? req.query.from : '';
  const to = typeof req.query.to === 'string' ? req.query.to : '';

  if (from && to && isValidDateString(from) && isValidDateString(to) && from > to) {
    res.status(400).json({ error: 'Start date cannot be later than end date.' });
    return;
  }

  const rows: Array<{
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
  }> = [];

  myCourses
    .filter((c) => !courseFilter || c.id === courseFilter)
    .forEach((c) => {
      const targetIds = user.role === 'student' ? [user.id] : c.studentIds;
      targetIds.forEach((sid) => {
        const stu = usersById.get(sid);
        if (!stu) return;
        const recs = store.attendance.filter((a) => {
          if (a.courseId !== c.id || a.studentId !== sid) return false;
          if (from && isValidDateString(from) && a.date < from) return false;
          if (to && isValidDateString(to) && a.date > to) return false;
          return true;
        });
        const present = recs.filter((a) => a.status === 'present').length;
        const late = recs.filter((a) => a.status === 'late').length;
        const absent = recs.filter((a) => a.status === 'absent').length;
        const excused = recs.filter((a) => a.status === 'excused').length;
        const nonExcused = present + late + absent;
        const rate = calcRate(present, late, nonExcused);
        rows.push({
          studentId: sid,
          studentName: stu.name,
          rollNumber: stu.rollNumber || '-',
          email: stu.email,
          courseId: c.id,
          courseCode: c.code,
          courseName: c.name,
          present,
          late,
          absent,
          excused,
          total: nonExcused,
          rate,
          eligible: rate >= 75,
        });
      });
    });

  rows.sort((a, b) => a.courseCode.localeCompare(b.courseCode) || a.rollNumber.localeCompare(b.rollNumber));
  res.json({ rows });
});

app.get('/api/attendance/export.csv', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const myCourses = visibleCoursesFor(user);
  const myCourseIds = new Set(myCourses.map((c) => c.id));
  const usersById = new Map(store.users.map((u) => [u.id, u]));
  const coursesById = new Map(store.courses.map((c) => [c.id, c]));
  const courseFilter = typeof req.query.courseId === 'string' ? req.query.courseId : '';
  const from = typeof req.query.from === 'string' ? req.query.from : '';
  const to = typeof req.query.to === 'string' ? req.query.to : '';

  if (from && to && isValidDateString(from) && isValidDateString(to) && from > to) {
    res.status(400).json({ error: 'Start date cannot be later than end date.' });
    return;
  }

  const filtered = store.attendance
    .filter((a) => {
      if (!myCourseIds.has(a.courseId)) return false;
      if (user.role === 'student' && a.studentId !== user.id) return false;
      if (courseFilter && a.courseId !== courseFilter) return false;
      if (from && isValidDateString(from) && a.date < from) return false;
      if (to && isValidDateString(to) && a.date > to) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const header = ['Date', 'Course Code', 'Course Name', 'Roll Number', 'Student Name', 'Status', 'Remarks'];
  const lines = [header.map(csvCell).join(',')];
  filtered.forEach((a) => {
    const stu = usersById.get(a.studentId);
    const crs = coursesById.get(a.courseId);
    lines.push(
      [
        a.date,
        crs?.code || '',
        crs?.name || '',
        stu?.rollNumber || '',
        stu?.name || '',
        a.status.toUpperCase(),
        a.remarks,
      ]
        .map(csvCell)
        .join(',')
    );
  });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="rollcall-attendance.csv"');
  res.send(lines.join('\r\n'));
});

// ---------- Leave Requests ----------
app.get('/api/leaves', requireAuth, (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const myCourseIds = new Set(visibleCoursesFor(user).map((c) => c.id));
  const usersById = new Map(store.users.map((u) => [u.id, u]));
  const coursesById = new Map(store.courses.map((c) => [c.id, c]));

  const leaves = store.leaves
    .filter((l) => {
      if (user.role === 'student') return l.studentId === user.id;
      return myCourseIds.has(l.courseId);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((l) => {
      const stu = usersById.get(l.studentId);
      const crs = coursesById.get(l.courseId);
      return {
        ...l,
        studentName: stu?.name || 'Unknown',
        rollNumber: stu?.rollNumber || '-',
        courseCode: crs?.code || '-',
        courseName: crs?.name || '-',
        reviewedByName: l.reviewedBy ? usersById.get(l.reviewedBy)?.name : undefined,
      };
    });

  res.json({ leaves });
});

app.post('/api/leaves', requireAuth, requireRole('student'), (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId : '';
  const startDate = typeof req.body?.startDate === 'string' ? req.body.startDate : '';
  const endDate = typeof req.body?.endDate === 'string' ? req.body.endDate : '';
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';

  if (!courseId || !isValidDateString(startDate) || !isValidDateString(endDate) || !reason) {
    res.status(400).json({ error: 'Course, valid start/end dates, and reason are required.' });
    return;
  }
  if (endDate < startDate) {
    res.status(400).json({ error: 'End date cannot be earlier than start date.' });
    return;
  }
  const course = store.courses.find((c) => c.id === courseId && c.studentIds.includes(user.id));
  if (!course) {
    res.status(400).json({ error: 'You are not enrolled in the selected course.' });
    return;
  }

  const now = new Date().toISOString();
  const leave: StoredLeave = {
    id: `lv-${crypto.randomUUID().slice(0, 8)}`,
    studentId: user.id,
    courseId: course.id,
    startDate,
    endDate,
    reason,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  store.leaves.push(leave);
  persistStore();
  res.status(201).json({ leave });
});

app.patch('/api/leaves/:id', requireAuth, requireRole('admin', 'teacher'), (req: AuthedRequest, res: Response) => {
  const user = req.currentUser!;
  const leave = store.leaves.find((l) => l.id === req.params.id);
  if (!leave) {
    res.status(404).json({ error: 'Leave request not found.' });
    return;
  }
  const course = store.courses.find((c) => c.id === leave.courseId);
  if (user.role === 'teacher' && course?.teacherId !== user.id) {
    res.status(403).json({ error: 'You can only review leave requests for your own courses.' });
    return;
  }

  if (leave.status !== 'pending') {
    res.status(400).json({ error: `This leave request has already been ${leave.status}.` });
    return;
  }

  const status = typeof req.body?.status === 'string' ? req.body.status.toLowerCase() : '';
  const reviewNote = typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.trim().slice(0, 240) : '';
  if (status !== 'approved' && status !== 'rejected') {
    res.status(400).json({ error: 'Status must be approved or rejected.' });
    return;
  }

  leave.status = status;
  leave.reviewedBy = user.id;
  leave.reviewNote = reviewNote;
  leave.updatedAt = new Date().toISOString();

  // Auto-mark approved leave weekdays as EXCUSED in attendance ledger
  let excusedDays = 0;
  if (status === 'approved' && isValidDateString(leave.startDate) && isValidDateString(leave.endDate)) {
    const start = new Date(`${leave.startDate}T00:00:00Z`);
    const end = new Date(`${leave.endDate}T00:00:00Z`);
    const cursor = new Date(start);
    const maxDays = 60;
    let steps = 0;
    while (cursor <= end && steps < maxDays) {
      const dow = cursor.getUTCDay();
      if (dow !== 0 && dow !== 6) {
        const dStr = cursor.toISOString().slice(0, 10);
        const existing = store.attendance.find(
          (a) => a.courseId === leave.courseId && a.studentId === leave.studentId && a.date === dStr
        );
        const note = `Approved leave: ${leave.reason.slice(0, 120)}`;
        if (existing) {
          existing.status = 'excused';
          existing.remarks = note;
          existing.markedBy = user.id;
          existing.updatedAt = leave.updatedAt;
        } else {
          store.attendance.push({
            id: `att-${leave.courseId}-${leave.studentId}-${dStr}`,
            courseId: leave.courseId,
            studentId: leave.studentId,
            date: dStr,
            status: 'excused',
            remarks: note,
            markedBy: user.id,
            updatedAt: leave.updatedAt,
          });
        }
        excusedDays++;
      }
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      steps++;
    }
  }

  persistStore();
  res.json({ leave, excusedDays });
});

// ---------- Diagrams (from /DIAGRAMS folder) ----------
const DIAGRAMS_DIR = path.resolve(__dirname, 'DIAGRAMS');
const DIAGRAM_CATALOG = [
  {
    id: 'er',
    title: 'ER Diagram',
    description: 'XAMPP MySQL/MariaDB relational tables in ams.sql (rc_users, rc_courses, rc_enrollments, rc_attendance, rc_leaves) and summary view.',
    svgFile: 'ER_Diagram.svg',
    mdFile: 'ER_Diagram.md',
  },
  {
    id: 'gantt',
    title: 'Gantt Chart',
    description: '10-week project timeline from requirements and ams.sql schema design to XAMPP PHP packaging and QA.',
    svgFile: 'Gantt_Chart.svg',
    mdFile: 'Gantt_Chart.md',
  },
  {
    id: 'flowchart',
    title: 'Flowchart',
    description: 'Authentication, role-based routing, roll call marking, approved leave auto-excuse sync, and reporting flow.',
    svgFile: 'Flowchart.svg',
    mdFile: 'Flowchart.md',
  },
  {
    id: 'class',
    title: 'Class Diagram',
    description: 'UML class hierarchy for Admin, Teacher, Student, Course, AttendanceRecord, LeaveRequest, and MySQLDatabase (PDO).',
    svgFile: 'Class_Diagram.svg',
    mdFile: 'Class_Diagram.md',
  },
];
const ALLOWED_DIAGRAM_FILES = new Set(
  DIAGRAM_CATALOG.flatMap((d) => [d.svgFile, d.mdFile]).concat(['README.md'])
);

app.get('/api/diagrams', requireAuth, (_req: AuthedRequest, res: Response) => {
  res.json({
    diagrams: DIAGRAM_CATALOG.map((d) => ({
      ...d,
      svgUrl: `/api/diagrams/${d.svgFile}`,
      mdUrl: `/api/diagrams/${d.mdFile}`,
    })),
  });
});

app.get('/api/diagrams/:filename', requireAuth, (req: AuthedRequest, res: Response) => {
  const filename = String(req.params.filename || '');
  if (!ALLOWED_DIAGRAM_FILES.has(filename)) {
    res.status(404).json({ error: 'Diagram file not found.' });
    return;
  }
  const resolved = path.resolve(DIAGRAMS_DIR, filename);
  if (!resolved.startsWith(DIAGRAMS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'Diagram file not available.' });
    return;
  }
  if (filename.endsWith('.svg')) {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  } else {
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  }
  if (req.query.download === '1') {
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  }
  res.sendFile(resolved);
});

// ---------- Downloadable HTML + JS + PHP + XAMPP MySQL (ams.sql) Project Kit ----------
const sendXamppFiles = (_req: AuthedRequest, res: Response) => {
  res.json({ files: getXamppPhpProjectFiles() });
};

const sendXamppZip = async (_req: AuthedRequest, res: Response) => {
  try {
    const zip = new JSZip();
    const root = zip.folder('rollcall-xampp-ams');
    if (root) {
      getXamppPhpProjectFiles().forEach((file) => {
        root.file(file.path, file.content);
      });
      // Bundle the DIAGRAMS folder inside the downloaded project ZIP
      const diagFolder = root.folder('DIAGRAMS');
      if (diagFolder && fs.existsSync(DIAGRAMS_DIR)) {
        for (const fname of ALLOWED_DIAGRAM_FILES) {
          const full = path.resolve(DIAGRAMS_DIR, fname);
          if (full.startsWith(DIAGRAMS_DIR + path.sep) && fs.existsSync(full)) {
            diagFolder.file(fname, fs.readFileSync(full, 'utf8'));
          }
        }
      }
    }
    const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="rollcall-xampp-ams.zip"');
    res.send(buffer);
  } catch {
    res.status(500).json({ error: 'Failed to generate XAMPP MySQL + PHP project archive.' });
  }
};

app.get('/api/export/xampp-mysql/files', requireAuth, sendXamppFiles);
app.get('/api/export/xampp-mysql.zip', requireAuth, sendXamppZip);
// Backward-compatible aliases
app.get('/api/export/php-oracle/files', requireAuth, sendXamppFiles);
app.get('/api/export/php-oracle.zip', requireAuth, sendXamppZip);

// ---------- Frontend Serving ----------
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RollCall server listening on http://localhost:${PORT}`);
  });
}

startServer();
