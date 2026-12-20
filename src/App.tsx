import React, { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  ClipboardCheck,
  TableProperties,
  BookOpen,
  CalendarClock,
  Users,
  Code2,
  GitBranch,
  KeyRound,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { apiRequest, setAuthToken } from './lib/api';
import type { DashboardSummary, User } from './types';
import { LoginView } from './components/LoginView';
import { OverviewView } from './components/OverviewView';
import { TakeAttendanceView } from './components/TakeAttendanceView';
import { RecordsView } from './components/RecordsView';
import { LeavesView } from './components/LeavesView';
import { CoursesView } from './components/CoursesView';
import { UsersView } from './components/UsersView';
import { OracleKitView } from './components/OracleKitView';
import { DiagramsView } from './components/DiagramsView';

type TabId = 'overview' | 'mark' | 'records' | 'courses' | 'leaves' | 'users' | 'diagrams' | 'oracle-kit';

interface NavItem {
  id: TabId;
  label: string;
  icon: typeof LayoutDashboard;
  roles: User['role'][];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, roles: ['admin', 'teacher', 'student'] },
  { id: 'mark', label: 'Take attendance', icon: ClipboardCheck, roles: ['admin', 'teacher'] },
  { id: 'records', label: 'Attendance records', icon: TableProperties, roles: ['admin', 'teacher', 'student'] },
  { id: 'courses', label: 'Courses', icon: BookOpen, roles: ['admin', 'teacher', 'student'] },
  { id: 'leaves', label: 'Leave requests', icon: CalendarClock, roles: ['admin', 'teacher', 'student'] },
  { id: 'users', label: 'Users & roles', icon: Users, roles: ['admin'] },
  { id: 'diagrams', label: 'Diagrams', icon: GitBranch, roles: ['admin', 'teacher', 'student'] },
  { id: 'oracle-kit', label: 'Oracle & PHP kit', icon: Code2, roles: ['admin', 'teacher', 'student'] },
];

const ROLE_DISPLAY: Record<User['role'], string> = {
  admin: 'Administrator',
  teacher: 'Teacher',
  student: 'Student',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Self-service Change Password dialog
  const [pwdOpen, setPwdOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdError, setPwdError] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadSummary = useCallback(async () => {
    if (!user) return;
    setLoadingSummary(true);
    try {
      const data = await apiRequest<DashboardSummary>('/api/dashboard/summary');
      setSummary(data);
    } catch {
      // Errors handled inside views if session expired
    } finally {
      setLoadingSummary(false);
    }
  }, [user]);

  useEffect(() => {
    if (user && activeTab === 'overview') {
      loadSummary();
    }
  }, [user, activeTab, loadSummary]);

  const handleLogin = (token: string, nextUser: User) => {
    setAuthToken(token);
    setUser(nextUser);
    setActiveTab('overview');
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed clearing local state regardless
    }
    setAuthToken(null);
    setUser(null);
    setSummary(null);
    setActiveTab('overview');
    setMobileMenuOpen(false);
    setPwdOpen(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (newPassword.length < 4) {
      setPwdError('New password must be at least 4 characters.');
      return;
    }
    setPwdSaving(true);
    try {
      await apiRequest('/api/auth/password', {
        method: 'PATCH',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setPwdOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      showToast('Password updated successfully.');
    } catch (err) {
      setPwdError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setPwdSaving(false);
    }
  };

  if (!user) {
    return <LoginView onSuccess={handleLogin} />;
  }

  const allowedNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const currentNav = allowedNav.find((n) => n.id === activeTab) || allowedNav[0];

  const selectTab = (tabId: string) => {
    const match = allowedNav.find((n) => n.id === tabId);
    if (match) {
      setActiveTab(match.id);
      setMobileMenuOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-[#0F172A] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] shrink-0 bg-white border-r border-[#E4E7EC] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#E4E7EC]">
          <span className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap">
            RollCall
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto clean-scroll">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full px-3 py-2.5 rounded-md flex items-center gap-3 text-sm transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                    : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E7EC] space-y-2">
          <div className="px-2 mb-2">
            <div className="text-sm font-semibold text-[#0F172A] truncate">{user.name}</div>
            <div className="text-xs text-[#64748B] mt-0.5 truncate">
              {ROLE_DISPLAY[user.role]}
              {user.rollNumber ? ` · ${user.rollNumber}` : ''}
            </div>
            <div className="text-xs font-mono text-[#64748B] truncate mt-0.5">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPwdError('');
              setPwdOpen(true);
            }}
            className="w-full h-9 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-[#334155] bg-white border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-md transition-colors"
          >
            <KeyRound className="w-3.5 h-3.5" />
            Change password
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full h-9 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-[#334155] bg-white border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-md transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-[#0F172A]/40" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-white h-full flex flex-col border-r border-[#E4E7EC]">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[#E4E7EC]">
              <span className="text-lg font-bold tracking-tight text-[#0F172A]">RollCall</span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-[#475569]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {allowedNav.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full px-3 py-2.5 rounded-md flex items-center gap-3 text-sm ${
                      active
                        ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                        : 'text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E4E7EC] space-y-2">
              <div className="text-sm font-semibold text-[#0F172A] truncate">{user.name}</div>
              <div className="text-xs text-[#64748B] truncate mb-2">{user.email}</div>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setPwdOpen(true);
                }}
                className="w-full h-9 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-[#334155] border border-[#D0D5DD] rounded-md"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Change password
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full h-9 px-3 inline-flex items-center justify-center gap-2 text-xs font-medium text-[#334155] border border-[#D0D5DD] rounded-md"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Self-service Change Password Modal */}
      {pwdOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-[#0F172A]/40" onClick={() => setPwdOpen(false)} />
          <form
            onSubmit={handleChangePassword}
            className="relative w-full max-w-md bg-white border border-[#E4E7EC] rounded-lg p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F172A]">Change password</h2>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setPwdOpen(false)}
                className="p-1 text-[#64748B] hover:text-[#0F172A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {pwdError && (
              <div role="alert" className="px-3 py-2 text-xs text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md">
                {pwdError}
              </div>
            )}
            <div>
              <label htmlFor="cur-pwd" className="block text-xs font-medium text-[#64748B] mb-1">
                Current password
              </label>
              <input
                id="cur-pwd"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label htmlFor="new-pwd" className="block text-xs font-medium text-[#64748B] mb-1">
                New password
              </label>
              <input
                id="new-pwd"
                type="password"
                required
                minLength={4}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="w-full h-10 px-3 text-sm bg-white border border-[#D0D5DD] rounded-md outline-none focus:border-[#1D4ED8]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPwdOpen(false)}
                className="h-9 px-4 text-xs font-medium text-[#475569] border border-[#D0D5DD] rounded-md hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={pwdSaving}
                className="h-9 px-5 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md"
              >
                {pwdSaving ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-6 lg:px-8 bg-white border-b border-[#E4E7EC] flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-[#475569] hover:text-[#0F172A]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] hidden sm:inline whitespace-nowrap">
                {ROLE_DISPLAY[user.role]}
              </span>
              <span aria-hidden="true" className="text-[#CBD5E1] hidden sm:inline">/</span>
              <h1 className="text-base font-semibold text-[#0F172A] truncate">{currentNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user.role !== 'student' && activeTab !== 'mark' ? (
              <button
                type="button"
                onClick={() => selectTab('mark')}
                className="h-9 px-4 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Take attendance
              </button>
            ) : (
              <button
                type="button"
                onClick={() => selectTab(activeTab === 'oracle-kit' ? 'overview' : 'oracle-kit')}
                className="h-9 px-4 text-xs font-medium text-[#0F172A] bg-white border border-[#D0D5DD] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {activeTab === 'oracle-kit' ? 'Back to overview' : 'Oracle & PHP kit'}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1400px] w-full mx-auto">
          {toast && (
            <div
              role="status"
              className="mb-5 px-4 py-2.5 text-sm font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-md flex items-center justify-between gap-4"
            >
              <span>{toast}</span>
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setToast(null)}
                className="text-xs text-[#15803D]/75 hover:text-[#15803D]"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            loadingSummary && !summary ? (
              <div className="bg-white border border-[#E4E7EC] rounded-lg p-10 text-sm text-[#64748B]">
                Loading dashboard summary...
              </div>
            ) : summary ? (
              <OverviewView user={user} data={summary} onNavigate={selectTab} />
            ) : (
              <div className="bg-white border border-[#E4E7EC] rounded-lg p-10 text-sm text-[#64748B]">
                Could not load dashboard metrics. Try refreshing this view.
              </div>
            )
          )}

          {activeTab === 'mark' && (
            <TakeAttendanceView
              onSaved={(msg) => {
                showToast(msg);
                loadSummary();
              }}
            />
          )}

          {activeTab === 'records' && <RecordsView user={user} onNotify={showToast} />}

          {activeTab === 'courses' && <CoursesView user={user} onNotify={showToast} />}

          {activeTab === 'leaves' && <LeavesView user={user} onNotify={showToast} />}

          {activeTab === 'users' && user.role === 'admin' && (
            <UsersView currentUser={user} onNotify={showToast} />
          )}

          {activeTab === 'diagrams' && <DiagramsView onNotify={showToast} />}

          {activeTab === 'oracle-kit' && <OracleKitView onNotify={showToast} />}
        </main>
      </div>
    </div>
  );
}
