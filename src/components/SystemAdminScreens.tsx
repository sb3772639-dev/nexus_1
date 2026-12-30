import { useEffect, useState } from 'react';
import { Download, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api';
import type { AuditLog, User } from '../types';

interface SystemAdminProps {
  screen: 'profile' | 'security' | 'diagnostics' | 'reports';
  user: User;
  onUserUpdated: (user: User) => void;
}

export function SystemAdminScreens({ screen, user, onUserUpdated }: SystemAdminProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [bio, setBio] = useState(user.bio);
  const [organization, setOrganization] = useState(user.organization);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [diagnostics, setDiagnostics] = useState<Record<string, unknown> | null>(null);
  const [outbox, setOutbox] = useState<Array<{ id: string; to_email: string; subject: string; body: string; created_at: string }>>([]);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setFeedback('');
    setError('');
    if (screen === 'security') {
      apiRequest<{ logs: AuditLog[] }>('/api/audit?limit=100').then((r) => setAuditLogs(r.logs)).catch((e) => setError(String(e)));
    }
    if (screen === 'diagnostics') {
      apiRequest<Record<string, unknown>>('/api/diagnostics').then(setDiagnostics).catch((e) => setError(String(e)));
    }
    if (screen === 'profile' && user.role === 'admin') {
      apiRequest<{ messages: typeof outbox }>('/api/auth/dev-outbox').then((r) => setOutbox(r.messages)).catch(() => {});
    }
  }, [screen, user.role]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest<{ user: User }>('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ displayName, bio, organization }),
      });
      onUserUpdated(res.user);
      setFeedback('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    }
  }

  async function changePass(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setFeedback('');
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setFeedback('Password changed and other active sessions revoked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password change failed.');
    }
  }

  if (screen === 'profile') {
    return (
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">User Profile & Account Settings</h1>
          <p className="text-sm text-slate-400 mt-1">
            Signed in as {user.email} · Role: {user.role} · Email verified: {user.emailVerified ? 'Yes' : 'Pending (SMTP unconfigured)'}
          </p>
        </div>

        {error && <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>}
        {feedback && <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-sm text-cyan-200">{feedback}</div>}

        <div className="grid md:grid-cols-2 gap-6">
          <form onSubmit={saveProfile} className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">Researcher Profile</h2>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Display name" className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white" />
            <input value={organization} onChange={(e) => setOrganization(e.target.value)} placeholder="Organization / Lab" className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white" />
            <textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Research focus" className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white" />
            <button type="submit" className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer">
              Save Profile
            </button>
          </form>

          <form onSubmit={changePass} className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">Change Password</h2>
            <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white" />
            <input type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (8+ chars)" className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white" />
            <button type="submit" className="px-4 py-2 bg-[#17233d] hover:bg-[#1e2e4f] border border-[#27395c] text-white text-xs font-medium rounded-lg cursor-pointer">
              Update Password
            </button>
          </form>
        </div>

        {user.role === 'admin' && (
          <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-white">Local Dev Email Outbox (Admin Testing Only)</h2>
            <p className="text-xs text-slate-400">
              When SMTP_URL is unset, single-use password reset tokens appear here so local flows can be tested honestly without claiming an email was sent.
            </p>
            {outbox.length === 0 ? (
              <div className="text-xs text-slate-500">No local outbox messages yet.</div>
            ) : (
              outbox.map((m) => (
                <div key={m.id} className="p-3 bg-[#060911] border border-[#1b2842] rounded-lg text-xs font-mono">
                  <div className="text-cyan-400">{m.to_email} · {m.created_at.slice(0, 19)}</div>
                  <div className="text-slate-200 mt-1">{m.body}</div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  if (screen === 'security') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl font-semibold text-white">Security & Audit Center</h1>
            <p className="text-sm text-slate-400 mt-1">
              Persistent SQLite audit trail of authentication, capability edits, experiments, workflows, and exports.
            </p>
          </div>
          <button
            onClick={() => apiRequest<{ logs: AuditLog[] }>('/api/audit?limit=100').then((r) => setAuditLogs(r.logs))}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#10192e] border border-[#27395c] text-xs text-white rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl overflow-hidden">
          <div className="overflow-x-auto max-h-[560px]">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-[#080d19] text-slate-400 border-b border-[#1b2842]">
                <tr>
                  <th className="px-4 py-3 text-left">Timestamp</th>
                  <th className="px-4 py-3 text-left">Actor</th>
                  <th className="px-4 py-3 text-left">Action</th>
                  <th className="px-4 py-3 text-left">Resource</th>
                  <th className="px-4 py-3 text-left">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1b2842] font-mono">
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-2.5 text-slate-400 tabular-nums">{l.created_at.slice(0, 19)}</td>
                    <td className="px-4 py-2.5 text-slate-200">{l.actor_email}</td>
                    <td className="px-4 py-2.5 text-cyan-300">{l.action}</td>
                    <td className="px-4 py-2.5 text-slate-400">{l.resource_type} {l.resource_id}</td>
                    <td className={`px-4 py-2.5 ${l.status === 'SUCCESS' ? 'text-emerald-400' : 'text-rose-400'}`}>{l.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (screen === 'diagnostics') {
    const tables = (diagnostics?.tables as Array<{ table: string; rows: number }>) || [];
    const mem = (diagnostics?.memory as { rssMb: number; heapUsedMb: number; heapTotalMb: number }) || { rssMb: 0, heapUsedMb: 0, heapTotalMb: 0 };
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">System Health & Diagnostics</h1>
          <p className="text-sm text-slate-400 mt-1">
            Live runtime memory footprint, SQLite table row counts, and applied schema migrations.
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5">
            <div className="text-xs text-slate-400">Runtime</div>
            <div className="font-mono text-lg text-white mt-2">{String(diagnostics?.nodeVersion || '—')}</div>
          </div>
          <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5">
            <div className="text-xs text-slate-400">Memory RSS</div>
            <div className="font-mono text-lg text-cyan-400 mt-2 tabular-nums">{mem.rssMb} MB</div>
          </div>
          <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5">
            <div className="text-xs text-slate-400">SQLite Size</div>
            <div className="font-mono text-lg text-white mt-2 tabular-nums">{String(diagnostics?.databaseFileSizeKb ?? '—')} KB</div>
          </div>
          <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5">
            <div className="text-xs text-slate-400">Uptime</div>
            <div className="font-mono text-lg text-emerald-400 mt-2 tabular-nums">{String(diagnostics?.uptimeSec ?? '—')} s</div>
          </div>
        </div>

        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6">
          <h2 className="font-display text-base font-semibold text-white mb-4">Database Table Row Counts</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 font-mono text-xs">
            {tables.map((t) => (
              <div key={t.table} className="flex justify-between p-3 bg-[#060911] border border-[#1b2842] rounded-lg">
                <span className="text-slate-300">{t.table}</span>
                <span className="text-cyan-400 tabular-nums">{t.rows}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">Reports & Export Center</h1>
        <p className="text-sm text-slate-400 mt-1">
          Download authenticated, verifiable snapshots of the capability registry, experiments, benchmarks, and research notes.
        </p>
      </div>

      {error && <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>}
      {feedback && <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-sm text-cyan-200">{feedback}</div>}

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">Full Capability Registry (CSV)</h2>
          <p className="text-xs text-slate-400">
            Exports all 395 AI, AGI, and ASI records with division, category, status, safety classification, version, and last recorded evidence.
          </p>
          <button
            onClick={() =>
              downloadAuthenticatedFile('/api/exports/capabilities.csv', 'nexus-capabilities.csv')
                .then(() => setFeedback('Downloaded nexus-capabilities.csv'))
                .catch((e) => setError(String(e)))
            }
            className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download CSV
          </button>
        </div>

        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">Platform Full Report (JSON)</h2>
          <p className="text-xs text-slate-400">
            Comprehensive backup report containing capabilities, recent experiment runs, benchmark results, and knowledge notes.
          </p>
          <button
            onClick={() =>
              downloadAuthenticatedFile('/api/exports/full-report', 'nexus-full-report.json')
                .then(() => setFeedback('Downloaded nexus-full-report.json'))
                .catch((e) => setError(String(e)))
            }
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#17233d] hover:bg-[#1e2e4f] border border-[#27395c] text-white text-xs font-medium rounded-lg cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download JSON
          </button>
        </div>
      </div>

      <div className="flex items-start gap-3 p-4 bg-[#0b1120] border border-[#1b2842] rounded-xl text-xs text-slate-400">
        <ShieldAlert className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <span>All exports omit secrets, password hashes, session tokens, and password reset tokens.</span>
      </div>
    </div>
  );
}
