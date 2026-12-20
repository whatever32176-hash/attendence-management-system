import React, { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { ConfirmDialog } from './ConfirmDialog';
import type { User, UserRole } from '../types';

interface UsersViewProps {
  currentUser: User;
  onNotify: (msg: string) => void;
}

const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin',
  teacher: 'Teacher',
  student: 'Student',
};

export function UsersView({ currentUser, onNotify }: UsersViewProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('student');
  const [department, setDepartment] = useState('Computer Science');
  const [rollNumber, setRollNumber] = useState('');
  const [semester, setSemester] = useState('Semester 4');

  // Edit user & password reset state
  const [editing, setEditing] = useState<User | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('student');
  const [editDept, setEditDept] = useState('');
  const [editRoll, setEditRoll] = useState('');
  const [editSem, setEditSem] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [pendingDelete, setPendingDelete] = useState<User | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const q = roleFilter ? `?role=${encodeURIComponent(roleFilter)}` : '';
      const data = await apiRequest<{ users: User[] }>(`/api/users${q}`);
      setUsers(data.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const startEdit = (u: User) => {
    setShowAdd(false);
    setEditing(u);
    setEditName(u.name);
    setEditRole(u.role);
    setEditDept(u.department);
    setEditRoll(u.rollNumber || '');
    setEditSem(u.semester || 'Semester 4');
    setEditPassword('');
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
          role,
          department: department.trim(),
          rollNumber: role === 'student' ? rollNumber.trim() : undefined,
          semester: role === 'student' ? semester.trim() : undefined,
        }),
      });
      setName('');
      setEmail('');
      setPassword('');
      setRollNumber('');
      setShowAdd(false);
      onNotify('Account created successfully.');
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create account.');
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setError('');
    try {
      const body: Record<string, unknown> = {
        name: editName.trim(),
        role: editRole,
        department: editDept.trim(),
        rollNumber: editRole === 'student' ? editRoll.trim() : '',
        semester: editRole === 'student' ? editSem.trim() : '',
      };
      if (editPassword.trim().length > 0) {
        if (editPassword.length < 4) {
          setError('New password must be at least 4 characters.');
          return;
        }
        body.password = editPassword;
      }
      await apiRequest(`/api/users/${encodeURIComponent(editing.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      onNotify(`Updated ${editName.trim()}${editPassword ? ' and reset password' : ''}.`);
      setEditing(null);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update user.');
    }
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setError('');
    try {
      await apiRequest(`/api/users/${encodeURIComponent(pendingDelete.id)}`, { method: 'DELETE' });
      onNotify(`Removed ${pendingDelete.name}.`);
      setPendingDelete(null);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete user.');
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

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-[#E2E8F0]/60 rounded-md">
          {[
            { id: '', label: 'All accounts' },
            { id: 'admin', label: 'Admins' },
            { id: 'teacher', label: 'Teachers' },
            { id: 'student', label: 'Students' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setRoleFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                roleFilter === tab.id ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setShowAdd((prev) => !prev);
          }}
          className="h-9 px-4 inline-flex items-center gap-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {showAdd ? 'Close form' : 'Add user'}
        </button>
      </div>

      {showAdd && (
        <form onSubmit={handleAddUser} className="bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#0F172A]">Create user account</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Full name</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Email</label>
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="user@campus.edu" className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Initial password</label>
              <input required type="password" minLength={4} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimum 4 characters" className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Role</label>
              <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]">
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Department</label>
              <input required value={department} onChange={(e) => setDepartment(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            {role === 'student' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Roll number</label>
                  <input value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder="CS2026-011" className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Semester</label>
                  <input value={semester} onChange={(e) => setSemester(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
                </div>
              </>
            )}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAdd(false)} className="h-9 px-4 text-xs font-medium text-[#475569] border border-[#D0D5DD] rounded-md hover:bg-[#F8FAFC]">Cancel</button>
            <button type="submit" className="h-9 px-5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md">Create account</button>
          </div>
        </form>
      )}

      {/* Edit User & Reset Password Panel */}
      {editing && (
        <form onSubmit={handleSaveEdit} className="bg-white border border-[#1D4ED8]/40 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#0F172A]">
              Edit account · <span className="font-mono text-sm font-normal text-[#475569]">{editing.email}</span>
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Full name</label>
              <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Role</label>
              <select value={editRole} onChange={(e) => setEditRole(e.target.value as UserRole)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]">
                <option value="student">Student</option>
                <option value="teacher">Teacher</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Department</label>
              <input required value={editDept} onChange={(e) => setEditDept(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
            </div>
            {editRole === 'student' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Roll number</label>
                  <input value={editRoll} onChange={(e) => setEditRoll(e.target.value)} className="w-full h-10 px-3 text-sm font-mono bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#64748B] mb-1">Semester</label>
                  <input value={editSem} onChange={(e) => setEditSem(e.target.value)} className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]" />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-medium text-[#64748B] mb-1">Reset password (optional)</label>
              <input
                type="password"
                value={editPassword}
                onChange={(e) => setEditPassword(e.target.value)}
                placeholder="Leave blank to keep current"
                className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
              />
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
          <div className="p-8 text-sm text-[#64748B]">Loading accounts...</div>
        ) : (
          <div className="overflow-x-auto clean-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#E4E7EC] bg-[#F8FAFC] text-left text-xs font-medium text-[#64748B]">
                  <th className="py-3 px-6 whitespace-nowrap">Name</th>
                  <th className="py-3 px-4 whitespace-nowrap">Email</th>
                  <th className="py-3 px-4 whitespace-nowrap">Role</th>
                  <th className="py-3 px-4 whitespace-nowrap">Department</th>
                  <th className="py-3 px-4 whitespace-nowrap">Roll number</th>
                  <th className="py-3 px-6 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E4E7EC]">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-6 font-medium text-[#0F172A] whitespace-nowrap">{u.name}</td>
                    <td className="py-3 px-4 font-mono text-xs text-[#475569] whitespace-nowrap">{u.email}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#0F172A] whitespace-nowrap">{ROLE_LABEL[u.role]}</td>
                    <td className="py-3 px-4 text-xs text-[#475569] whitespace-nowrap">{u.department}</td>
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-[#475569] whitespace-nowrap">{u.rollNumber || '—'}</td>
                    <td className="py-3 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(u)}
                          aria-label={`Edit ${u.name}`}
                          className="p-1.5 text-[#64748B] hover:text-[#1D4ED8] transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        {u.id === currentUser.id ? (
                          <span className="text-xs text-[#94A3B8] ml-1">Current</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPendingDelete(u)}
                            aria-label={`Remove ${u.name}`}
                            className="p-1.5 text-[#64748B] hover:text-[#B91C1C] transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove user account"
        description={
          pendingDelete
            ? `Remove ${pendingDelete.name} (${pendingDelete.email})? This also clears their course enrollments, attendance entries, and leave requests.`
            : ''
        }
        confirmLabel="Remove account"
        destructive
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
