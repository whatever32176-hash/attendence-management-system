import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Pencil, Users } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { ConfirmDialog } from './ConfirmDialog';
import type { Course, User } from '../types';

interface CoursesViewProps {
  user: User;
  onNotify: (msg: string) => void;
}

export function CoursesView({ user, onNotify }: CoursesViewProps) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [teachers, setTeachers] = useState<User[]>([]);
  const [allStudents, setAllStudents] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('Computer Science');
  const [semester, setSemester] = useState('Semester 4');
  const [schedule, setSchedule] = useState('Mon / Wed · 10:00');
  const [room, setRoom] = useState('Hall B-101');
  const [teacherId, setTeacherId] = useState('');

  // Edit course & enrollment state
  const [editing, setEditing] = useState<Course | null>(null);
  const [editCode, setEditCode] = useState('');
  const [editName, setEditName] = useState('');
  const [editDept, setEditDept] = useState('');
  const [editSem, setEditSem] = useState('');
  const [editSchedule, setEditSchedule] = useState('');
  const [editRoom, setEditRoom] = useState('');
  const [editTeacherId, setEditTeacherId] = useState('');
  const [editStudentIds, setEditStudentIds] = useState<string[]>([]);
  const [pendingDelete, setPendingDelete] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const courseRes = await apiRequest<{ courses: Course[] }>('/api/courses');
      setCourses(courseRes.courses);
      if (user.role === 'admin') {
        const [tchRes, stuRes] = await Promise.all([
          apiRequest<{ users: User[] }>('/api/users?role=teacher'),
          apiRequest<{ users: User[] }>('/api/users?role=student'),
        ]);
        setTeachers(tchRes.users);
        setAllStudents(stuRes.users);
        if (tchRes.users.length > 0 && !teacherId) {
          setTeacherId(tchRes.users[0].id);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load courses.');
    } finally {
      setLoading(false);
    }
  }, [user.role, teacherId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const startEdit = (course: Course) => {
    setShowCreate(false);
    setEditing(course);
    setEditCode(course.code);
    setEditName(course.name);
    setEditDept(course.department);
    setEditSem(course.semester);
    setEditSchedule(course.schedule);
    setEditRoom(course.room);
    setEditTeacherId(course.teacherId);
    setEditStudentIds(course.studentIds.slice());
  };

  const toggleEnrollStudent = (sid: string) => {
    setEditStudentIds((prev) =>
      prev.includes(sid) ? prev.filter((id) => id !== sid) : [...prev, sid]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/courses', {
        method: 'POST',
        body: JSON.stringify({ code, name, department, semester, schedule, room, teacherId }),
      });
      setCode('');
      setName('');
      setShowCreate(false);
      onNotify(`Course ${code.toUpperCase()} added.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create course.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    try {
      await apiRequest(`/api/courses/${encodeURIComponent(editing.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          code: editCode,
          name: editName,
          department: editDept,
          semester: editSem,
          schedule: editSchedule,
          room: editRoom,
          teacherId: editTeacherId,
          studentIds: editStudentIds,
        }),
      });
      onNotify(`Updated ${editCode.toUpperCase()} and enrollment (${editStudentIds.length} students).`);
      setEditing(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update course.');
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/api/courses/${encodeURIComponent(pendingDelete.id)}`, { method: 'DELETE' });
      onNotify(`Removed ${pendingDelete.code}.`);
      setPendingDelete(null);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove course.');
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div role="alert" className="px-4 py-3 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
          {error}
        </div>
      )}

      {user.role === 'admin' && (
        <div className="flex items-center justify-between gap-4">
          <p className="text-sm text-[#64748B]">
            Manage courses, classroom schedules, assigned teachers, and student enrollments.
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setShowCreate((prev) => !prev);
            }}
            className="h-9 px-4 inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            {showCreate ? 'Close form' : 'Add course'}
          </button>
        </div>
      )}

      {user.role === 'admin' && showCreate && (
        <form onSubmit={handleCreate} className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#0F172A]">Create new course</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Course code</label>
              <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="CS402" className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">Course title</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Computer Networks" className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Department</label>
              <input required value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Schedule</label>
              <input required value={schedule} onChange={(e) => setSchedule(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Room</label>
              <input required value={room} onChange={(e) => setRoom(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Semester</label>
              <input required value={semester} onChange={(e) => setSemester(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">Assigned teacher</label>
              <select required value={teacherId} onChange={(e) => setTeacherId(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]">
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.email})</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="h-9 px-4 text-xs font-medium text-[#475569] border border-[#D0D5DD] rounded-md hover:bg-[#F8FAFC]">Cancel</button>
            <button type="submit" className="h-9 px-5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md">Create course</button>
          </div>
        </form>
      )}

      {/* Edit Course & Enrollment Manager */}
      {user.role === 'admin' && editing && (
        <form onSubmit={handleSaveEdit} className="bg-white border border-[#1D4ED8]/40 rounded-lg p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Edit {editing.code} &amp; manage student enrollment
            </h3>
            <span className="text-xs font-mono tabular-nums text-[#64748B]">
              {editStudentIds.length} of {allStudents.length} students enrolled
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Course code</label>
              <input required value={editCode} onChange={(e) => setEditCode(e.target.value)} className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">Course title</label>
              <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Department</label>
              <input required value={editDept} onChange={(e) => setEditDept(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Schedule</label>
              <input required value={editSchedule} onChange={(e) => setEditSchedule(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Room</label>
              <input required value={editRoom} onChange={(e) => setEditRoom(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Semester</label>
              <input required value={editSem} onChange={(e) => setEditSem(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#64748B] mb-1">Assigned teacher</label>
              <select required value={editTeacherId} onChange={(e) => setEditTeacherId(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]">
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>{t.name} ({t.email})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E4E7EC]">
            <div className="flex items-center justify-between mb-3">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                <Users className="w-3.5 h-3.5 text-[#1D4ED8]" />
                Enrolled students
              </div>
              <div className="flex items-center gap-3 text-xs">
                <button type="button" onClick={() => setEditStudentIds(allStudents.map((s) => s.id))} className="text-[#1D4ED8] hover:underline">
                  Select all
                </button>
                <button type="button" onClick={() => setEditStudentIds([])} className="text-[#64748B] hover:underline">
                  Clear all
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-56 overflow-y-auto clean-scroll">
              {allStudents.map((s) => {
                const checked = editStudentIds.includes(s.id);
                return (
                  <label
                    key={s.id}
                    className={`px-3 py-2 rounded-md border flex items-center gap-2.5 text-xs cursor-pointer transition-colors ${
                      checked ? 'border-[#1D4ED8]/40 bg-[#EFF6FF]/60' : 'border-[#E4E7EC] bg-white hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleEnrollStudent(s.id)}
                      className="accent-[#1D4ED8]"
                    />
                    <span className="truncate">
                      <span className="font-medium text-[#0F172A]">{s.name}</span>
                      <span className="text-[#64748B] font-mono ml-1.5">{s.rollNumber || ''}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className="h-9 px-4 text-xs font-medium text-[#475569] border border-[#D0D5DD] rounded-md hover:bg-[#F8FAFC]">Cancel</button>
            <button type="submit" className="h-9 px-5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md">Save changes</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E4E7EC] rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-sm text-[#64748B]">Loading courses...</div>
        ) : courses.length === 0 ? (
          <div className="p-10 text-sm text-[#64748B]">No courses available.</div>
        ) : (
          <div className="overflow-x-auto clean-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-left text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6 whitespace-nowrap">Code</th>
                  <th className="py-3 px-4 whitespace-nowrap">Course</th>
                  <th className="py-3 px-4 whitespace-nowrap">Instructor</th>
                  <th className="py-3 px-4 whitespace-nowrap">Schedule</th>
                  <th className="py-3 px-4 whitespace-nowrap">Room</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">Enrolled</th>
                  {user.role === 'admin' && <th className="py-3 px-6 text-right whitespace-nowrap">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {courses.map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-6 font-mono text-xs font-semibold text-[#1D4ED8] whitespace-nowrap">{c.code}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#0F172A]">{c.name}</div>
                      <div className="text-xs text-[#64748B]">{c.department} · {c.semester}</div>
                    </td>
                    <td className="py-3 px-4 text-[#334155] whitespace-nowrap">{c.teacherName}</td>
                    <td className="py-3 px-4 text-xs text-[#475569] font-mono whitespace-nowrap">{c.schedule}</td>
                    <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">{c.room}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-[#0F172A]">
                      {c.enrolledCount ?? c.studentIds.length}
                    </td>
                    {user.role === 'admin' && (
                      <td className="py-3 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => startEdit(c)}
                            aria-label={`Edit ${c.code}`}
                            className="p-1.5 text-[#64748B] hover:text-[#1D4ED8] transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(c)}
                            aria-label={`Delete ${c.code}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove course"
        description={
          pendingDelete
            ? `Remove ${pendingDelete.code} (${pendingDelete.name})? All attendance entries and leave requests tied to this course will also be removed.`
            : ''
        }
        confirmLabel="Remove course"
        destructive
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
