import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, Building2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { User } from '../types';

interface LoginViewProps {
  onSuccess: (token: string, user: User) => void;
}

const DEMO_ACCOUNTS = [
  {
    label: 'Administrator',
    email: 'sanjay@gmail.com',
    password: 'sanjay',
    note: 'Full control · Users, courses, reports, XAMPP kit',
  },
  {
    label: 'Teacher',
    email: 'prachi@gmail.com',
    password: 'prachi',
    note: 'Assigned classes · Daily roll call & leave reviews',
  },
  {
    label: 'Student',
    email: 'aysuh@gmail.com',
    password: 'ayush',
    note: 'Personal ledger · Attendance rate & leave requests',
  },
];

export function LoginView({ onSuccess }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      onSuccess(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const applyAccount = (accEmail: string, accPassword: string) => {
    setEmail(accEmail);
    setPassword(accPassword);
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] grid lg:grid-cols-12 items-stretch">
      {/* Left architectural campus panel */}
      <div className="hidden lg:flex lg:col-span-6 xl:col-span-7 relative overflow-hidden bg-[#1E293B]">
        {!imgFailed ? (
          <img
            src="/src/assets/images/campus_login_hall_1797734053747.jpg"
            alt="Modern sunlit university corridor and lecture halls"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-800 via-slate-700 to-slate-900 text-slate-200 p-12">
            <Building2 className="w-12 h-12 mb-4 opacity-70" />
            <p className="text-lg font-medium">RollCall Academic Campus</p>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/35 to-[#0F172A]/10" />
        <div className="absolute inset-x-0 bottom-0 p-10 xl:p-14 text-white max-w-2xl">
          <p className="text-sm font-medium text-white/80 tracking-wide mb-3">
            RollCall Academic Ledger
          </p>
          <h1
            className="text-3xl xl:text-4xl font-semibold tracking-tight leading-tight text-white mb-4"
            style={{ textWrap: 'balance' }}
          >
            Accurate attendance tracking across every classroom and semester.
          </h1>
          <p className="text-sm text-white/80 leading-relaxed max-w-xl">
            Dedicated dashboards for administrators, teachers, and students, paired with a complete downloadable HTML, JavaScript, PHP, and XAMPP MySQL (ams.sql) project ready for phpMyAdmin and VS Code.
          </p>
          <div className="mt-8 pt-6 border-t border-white/20 flex items-center gap-6 text-xs text-white/75 font-mono tabular-nums">
            <span>3 Roles</span>
            <span aria-hidden="true">·</span>
            <span>XAMPP MySQL · ams.sql</span>
            <span aria-hidden="true">·</span>
            <span>75% Eligibility Tracking</span>
          </div>
        </div>
      </div>

      {/* Right login form panel */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-14 bg-white">
        <div className="w-full max-w-md mx-auto">
          <div className="mb-8">
            <div className="text-xl font-bold tracking-tight text-[#0F172A]">RollCall</div>
            <h2 className="mt-6 text-2xl font-semibold tracking-tight text-[#0F172A]">
              Sign in to your account
            </h2>
            <p className="mt-2 text-sm text-[#64748B]">
              Enter your institutional email and password to open your role dashboard.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-sm text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-md"
              >
                {error}
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (error) setError('');
                }}
                placeholder="sanjay@gmail.com"
                className="w-full h-11 px-3.5 text-sm bg-white text-[#0F172A] border border-[#D0D5DD] rounded-md outline-none transition-colors focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-[#0F172A] mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError('');
                  }}
                  placeholder="Enter your password"
                  className="w-full h-11 pl-3.5 pr-11 text-sm bg-white text-[#0F172A] border border-[#D0D5DD] rounded-md outline-none transition-colors focus:border-[#1D4ED8] focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 px-3 flex items-center text-[#64748B] hover:text-[#0F172A] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 px-4 mt-2 inline-flex items-center justify-center gap-2 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          {/* Quick-fill accounts */}
          <div className="mt-10 pt-6 border-t border-[#E4E7EC]">
            <p className="text-xs font-medium text-[#64748B] mb-3">
              Select a configured account to fill credentials
            </p>
            <div className="divide-y divide-[#E4E7EC] border border-[#E4E7EC] rounded-md overflow-hidden">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => applyAccount(acc.email, acc.password)}
                  className="w-full px-3.5 py-2.5 text-left bg-white hover:bg-[#F8FAFC] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-semibold text-[#0F172A]">{acc.label}</span>
                      <span aria-hidden="true" className="text-[#94A3B8]">·</span>
                      <span className="font-mono text-xs text-[#475569] truncate">{acc.email}</span>
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5 truncate">{acc.note}</p>
                  </div>
                  <span className="text-xs font-medium text-[#1D4ED8] whitespace-nowrap shrink-0">
                    Use
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
