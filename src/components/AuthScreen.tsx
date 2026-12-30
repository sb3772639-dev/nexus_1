import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { apiRequest, setSessionToken } from '../api';
import type { User } from '../types';

interface AuthScreenProps {
  onAuthenticated: (user: User) => void;
}

type Mode = 'login' | 'register' | 'forgot' | 'reset';

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<Mode>('login');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    apiRequest<{ needsSetup: boolean; smtpConfigured: boolean }>('/api/auth/bootstrap-status')
      .then((res) => {
        setNeedsSetup(res.needsSetup);
        setSmtpConfigured(res.smtpConfigured);
        if (res.needsSetup) setMode('register');
      })
      .catch(() => {});
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await apiRequest<{ token: string; user: User; notice?: string }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ email, password, displayName }),
        });
        setSessionToken(res.token);
        onAuthenticated(res.user);
      } else if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: User }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setSessionToken(res.token);
        onAuthenticated(res.user);
      } else if (mode === 'forgot') {
        const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setNotice(res.message);
      } else {
        const res = await apiRequest<{ message: string }>('/api/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token: resetToken, newPassword: password }),
        });
        setNotice(res.message);
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#060911] text-slate-100 grid lg:grid-cols-12">
      {/* Left Visual Scientific Panel */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden border-r border-[#1b2842] bg-[#070b14] flex-col justify-between p-12">
        <img
          src="/src/assets/images/nexus_neural_topology_1798568638302.jpg"
          alt="NEXUS neural topology coordinate diagram"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060911] via-[#060911]/50 to-[#060911]/70" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="font-display text-xl font-bold tracking-tight text-white">NEXUS</div>
          <span className="font-mono text-xs text-cyan-300/90 tabular-nums">
            AI · AGI RESEARCH · ASI SAFETY
          </span>
        </div>

        <div className="relative z-10 max-w-xl">
          <h1 className="font-display text-4xl font-semibold tracking-tight text-white leading-tight [text-wrap:balance]">
            Next Generation Intelligence Research Platform
          </h1>
          <p className="mt-4 text-base text-slate-300 leading-relaxed">
            Local-first, zero-budget platform with a 395-record SQLite capability registry, live experiment execution engine, repeatable benchmarks, knowledge graph, and approval-gated automation workflows.
          </p>
          <div className="mt-8 grid grid-cols-3 gap-6 border-t border-white/10 pt-6 font-mono text-sm">
            <div>
              <div className="text-2xl font-semibold text-white tabular-nums">125</div>
              <div className="text-xs text-slate-400 mt-1">Advanced AI Records</div>
            </div>
            <div>
              <div className="text-2xl font-semibold text-cyan-400 tabular-nums">145</div>
              <div className="text-xs text-slate-400 mt-1">AGI Research Records</div>
            </div>
            <div>
              <div className="text-2xl font-semibold text-blue-400 tabular-nums">125</div>
              <div className="text-xs text-slate-400 mt-1">ASI Safety Records</div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
          <span>Scientific honesty enforced: NEXUS does not claim achieved AGI or ASI.</span>
        </div>
      </div>

      {/* Right Authentication Form */}
      <div className="lg:col-span-5 flex items-center justify-center p-6 sm:p-12 nexus-grid-bg">
        <div className="w-full max-w-md bg-[#0b1120] border border-[#1b2842] rounded-xl p-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-display text-2xl font-semibold text-white">
                {mode === 'login'
                  ? 'Sign In to NEXUS'
                  : mode === 'register'
                    ? needsSetup
                      ? 'Initialize First Admin Account'
                      : 'Create Researcher Account'
                    : mode === 'forgot'
                      ? 'Request Password Reset'
                      : 'Reset Password'}
              </h2>
              <p className="text-sm text-slate-400 mt-1">
                {needsSetup && mode === 'register'
                  ? 'No accounts exist yet. Your first registration becomes platform administrator.'
                  : 'Credentials are salted and hashed with scrypt inside local SQLite.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#060911] border border-[#1b2842] rounded-lg mb-6 text-xs">
            {(['login', 'register', 'forgot', 'reset'] as Mode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError('');
                  setNotice('');
                }}
                className={`flex-1 py-2 px-2 rounded-md font-medium whitespace-nowrap transition-colors ${
                  mode === m ? 'bg-[#17233d] text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m === 'login' ? 'Sign In' : m === 'register' ? 'Register' : m === 'forgot' ? 'Forgot' : 'Reset'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Dr. Ada Lovelace"
                  className="w-full px-3.5 py-2.5 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
            )}

            {(mode === 'login' || mode === 'register' || mode === 'forgot') && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="researcher@example.org"
                  className="w-full px-3.5 py-2.5 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Single-Use Reset Token</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste token from Dev Outbox or email"
                  className="w-full px-3.5 py-2.5 bg-[#060911] border border-[#1b2842] rounded-lg text-sm font-mono text-white focus:outline-none focus:border-cyan-500"
                />
              </div>
            )}

            {(mode === 'login' || mode === 'register' || mode === 'reset') && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {mode === 'reset' ? 'New Password' : 'Password'}
                </label>
                <div className="relative">
                  <input
                    type={showPass ? 'text' : 'password'}
                    required
                    minLength={mode === 'login' ? 1 : 8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={mode === 'login' ? 'Enter password' : 'Minimum 8 characters'}
                    className="w-full pl-3.5 pr-10 py-2.5 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white focus:outline-none focus:border-cyan-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  >
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-3">
                {error}
              </div>
            )}

            {notice && (
              <div className="text-xs text-cyan-200 bg-cyan-500/10 border border-cyan-500/30 rounded-lg p-3">
                {notice}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-[#060911] font-semibold text-sm rounded-lg transition-colors cursor-pointer"
            >
              {loading
                ? 'Processing...'
                : mode === 'login'
                  ? 'Sign In'
                  : mode === 'register'
                    ? 'Create Account'
                    : mode === 'forgot'
                      ? 'Send Reset Token'
                      : 'Update Password'}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[#1b2842] flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-500" />
              In-memory session token
            </span>
            <span>{smtpConfigured ? 'SMTP Ready' : 'SMTP: Local Dev Outbox'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
