import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { ArrowRight, Play, ShieldAlert, Database, Cpu } from 'lucide-react';
import { apiRequest } from '../api';
import type { Division, Experiment, HealthData, ScreenId } from '../types';

interface SummaryResp {
  byDivision: Array<{ division: string; status: string; count: number }>;
  totals: Array<{ division: string; count: number }>;
  categories: Array<{ division: string; category: string; count: number }>;
}

interface CommandCenterProps {
  divisionFilter?: Division;
  onNavigate: (screen: ScreenId, opts?: { division?: Division; capabilityId?: string }) => void;
}

export function CommandCenter({ divisionFilter, onNavigate }: CommandCenterProps) {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [summary, setSummary] = useState<SummaryResp | null>(null);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    Promise.all([
      apiRequest<HealthData>('/api/health'),
      apiRequest<SummaryResp>('/api/capabilities/summary'),
      apiRequest<{ experiments: Experiment[] }>(
        divisionFilter ? `/api/experiments?division=${divisionFilter}` : '/api/experiments'
      ),
    ])
      .then(([h, s, e]) => {
        setHealth(h);
        setSummary(s);
        setExperiments(e.experiments);
        setError('');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load overview.'))
      .finally(() => setLoading(false));
  }, [divisionFilter]);

  const statusTotals = (div?: Division) => {
    const rows = (summary?.byDivision || []).filter((r) => !div || r.division === div);
    const map: Record<string, number> = {};
    for (const r of rows) map[r.status] = (map[r.status] || 0) + r.count;
    return map;
  };

  const chartData = ['WORKING', 'PROTOTYPE', 'PLANNED', 'BLOCKED', 'HYPOTHETICAL', 'UNSUPPORTED'].map(
    (status) => {
      const row: Record<string, string | number> = { status };
      for (const d of ['AI', 'AGI', 'ASI']) {
        const hit = summary?.byDivision.find((x) => x.division === d && x.status === status);
        row[d] = hit ? hit.count : 0;
      }
      return row;
    }
  );

  const activeMap = statusTotals(divisionFilter);
  const totalCaps = divisionFilter
    ? summary?.totals.find((t) => t.division === divisionFilter)?.count || 0
    : summary?.totals.reduce((s, t) => s + t.count, 0) || 0;

  const divCategories = (summary?.categories || []).filter(
    (c) => !divisionFilter || c.division === divisionFilter
  );

  const title =
    divisionFilter === 'AI'
      ? 'Advanced AI Division'
      : divisionFilter === 'AGI'
        ? 'AGI Research Division'
        : divisionFilter === 'ASI'
          ? 'ASI Safety & Research Division'
          : 'NEXUS Command Center';

  const subtitle =
    divisionFilter === 'AI'
      ? 'Practical AI capabilities implemented locally or routed through optional server-side model adapters.'
      : divisionFilter === 'AGI'
        ? 'Open research into reasoning, memory, planning, and adaptation. Not claimed achieved.'
        : divisionFilter === 'ASI'
          ? 'Hypothetical superintelligence safety, alignment, oversight, and governance boundaries.'
          : 'Unified workspace for backend health, 395 registered capabilities, live experiment runs, and safety controls.';

  return (
    <div className="space-y-6">
      {/* Hero Overview Split */}
      <div className="grid lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="font-mono text-xs text-cyan-400 tracking-wide">
              {divisionFilter ? `${divisionFilter} Division` : 'System Overview'} · Local-First SQLite
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-2 tracking-tight">
              {title}
            </h1>
            <p className="text-sm text-slate-400 mt-2 max-w-2xl leading-relaxed">{subtitle}</p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('experiment-runner', { division: divisionFilter || 'AI' })}
              className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              Run Experiment
            </button>
            <button
              onClick={() => onNavigate('registry', { division: divisionFilter })}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#10192e] hover:bg-[#17233d] border border-[#27395c] text-slate-100 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Registry
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => onNavigate('automation')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#10192e] hover:bg-[#17233d] border border-[#1b2842] text-slate-300 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Automation Builder
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-xl overflow-hidden border border-[#1b2842] bg-[#070b14] min-h-[200px]">
          <img
            src={
              divisionFilter === 'ASI'
                ? '/src/assets/images/nexus_neural_topology_1798568638302.jpg'
                : '/src/assets/images/nexus_lab_overview_1798568636439.jpg'
            }
            alt="NEXUS research architecture diagram"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060911]/90 via-transparent to-transparent" />
          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs font-mono text-slate-300">
            <span>DB: {health?.database.engine || 'sqlite'}</span>
            <span className="tabular-nums">RAM: {health?.memory.rssMb ?? '—'} MB</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">
          {error}
        </div>
      )}

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5">
          <div className="text-xs text-slate-400">Tracked Capabilities</div>
          <div className="font-mono text-3xl font-semibold text-white mt-2 tabular-nums">
            {loading ? '—' : totalCaps}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {activeMap.WORKING || 0} working · {activeMap.PROTOTYPE || 0} prototype
          </div>
        </div>
        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5">
          <div className="text-xs text-slate-400">Active Experiments</div>
          <div className="font-mono text-3xl font-semibold text-cyan-400 mt-2 tabular-nums">
            {health?.activeJobs.experiments ?? '—'}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {experiments.length} total recorded runs
          </div>
        </div>
        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5">
          <div className="text-xs text-slate-400">Blocked / Unsupported</div>
          <div className="font-mono text-3xl font-semibold text-amber-400 mt-2 tabular-nums">
            {loading ? '—' : (activeMap.BLOCKED || 0) + (activeMap.UNSUPPORTED || 0)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {activeMap.HYPOTHETICAL || 0} hypothetical ASI items
          </div>
        </div>
        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5">
          <div className="text-xs text-slate-400">Model Runtime Readiness</div>
          <div className="font-mono text-xl font-semibold text-emerald-400 mt-3">
            Sandbox Ready
          </div>
          <div className="text-xs text-slate-500 mt-1.5">
            Gemini: {health?.providers.geminiConfigured ? 'Configured' : 'Unset'} · SMTP:{' '}
            {health?.providers.smtpConfigured ? 'Set' : 'Dev Outbox'}
          </div>
        </div>
      </div>

      {/* Scientific Honesty Banner for AGI / ASI */}
      {(divisionFilter === 'AGI' || divisionFilter === 'ASI') && (
        <div className="flex items-start gap-3 p-4 bg-[#0b1120] border border-amber-500/30 rounded-xl text-sm text-amber-200/90">
          <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            {divisionFilter === 'AGI'
              ? 'AGI is an active research objective, not an implemented product claim. Prototype modules inside NEXUS are bounded toy/sandbox evaluations and do not constitute evidence of human-level general intelligence.'
              : 'All ASI entries are HYPOTHETICAL or bounded current-software safety/governance controls. No superintelligent system exists, and uncontrolled self-modification or self-replication is permanently prohibited.'}
          </div>
        </div>
      )}

      {/* Charts + Recent Experiments / Categories */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#0b1120] border border-[#1b2842] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-white">
              Capability Status Distribution
            </h2>
            <span className="font-mono text-xs text-slate-400">SQLite live aggregate</span>
          </div>
          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 8 }}>
                <CartesianGrid stroke="#1b2842" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="status" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#060911',
                    borderColor: '#27395c',
                    fontSize: '12px',
                    color: '#f1f5f9',
                  }}
                />
                {(!divisionFilter || divisionFilter === 'AI') && (
                  <Bar dataKey="AI" name="Advanced AI" fill="#06b6d4" radius={[3, 3, 0, 0]} />
                )}
                {(!divisionFilter || divisionFilter === 'AGI') && (
                  <Bar dataKey="AGI" name="AGI Research" fill="#3b82f6" radius={[3, 3, 0, 0]} />
                )}
                {(!divisionFilter || divisionFilter === 'ASI') && (
                  <Bar dataKey="ASI" name="ASI Research" fill="#64748b" radius={[3, 3, 0, 0]} />
                )}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-white">
              {divisionFilter ? `${divisionFilter} Categories` : 'System Health Snapshot'}
            </h2>
            <button
              onClick={() => onNavigate('diagnostics')}
              className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              Diagnostics
            </button>
          </div>

          {divisionFilter ? (
            <div className="divide-y divide-[#1b2842] overflow-y-auto max-h-[260px]">
              {divCategories.map((c) => (
                <button
                  key={`${c.division}-${c.category}`}
                  onClick={() => onNavigate('registry', { division: divisionFilter })}
                  className="w-full py-2.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
                >
                  <span className="text-sm text-slate-200 truncate pr-2">{c.category}</span>
                  <span className="font-mono text-xs text-cyan-400 tabular-nums">{c.count}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between py-2 border-b border-[#1b2842]">
                <span className="text-slate-400 flex items-center gap-2">
                  <Database className="w-4 h-4 text-cyan-400" />
                  Backend & SQLite
                </span>
                <span className="font-mono text-xs text-emerald-400">
                  {health?.status === 'OK' ? 'Healthy' : 'Checking'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#1b2842]">
                <span className="text-slate-400 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-blue-400" />
                  Process Memory
                </span>
                <span className="font-mono text-xs text-slate-200 tabular-nums">
                  {health?.memory.rssMb ?? 0} MB RSS / {health?.memory.heapUsedMb ?? 0} MB Heap
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-[#1b2842]">
                <span className="text-slate-400">Server Uptime</span>
                <span className="font-mono text-xs text-slate-200 tabular-nums">
                  {health?.uptimeSec ?? 0}s
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-400">Local Ollama Endpoint</span>
                <span className="font-mono text-xs text-slate-400 truncate max-w-[180px]">
                  {health?.providers.ollamaUrl}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent Experiment Runs */}
      <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1b2842] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white">Recent Experiment Runs</h2>
          <button
            onClick={() => onNavigate('live-console')}
            className="text-xs text-cyan-400 hover:text-cyan-300 cursor-pointer"
          >
            Live Console
          </button>
        </div>
        {experiments.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-400">
              No experiments recorded yet in this view. Launch a real execution to inspect logs, metrics, and reproducibility hashes.
            </p>
            <button
              onClick={() => onNavigate('experiment-runner', { division: divisionFilter || 'AI' })}
              className="mt-4 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
            >
              Launch First Experiment
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#080d19] text-xs text-slate-400 border-b border-[#1b2842]">
                <tr>
                  <th className="text-left font-medium px-6 py-3">Experiment</th>
                  <th className="text-left font-medium px-4 py-3">Division</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-4 py-3">Duration</th>
                  <th className="text-right font-medium px-6 py-3">Repro Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1b2842]">
                {experiments.slice(0, 8).map((exp) => (
                  <tr
                    key={exp.id}
                    onClick={() => onNavigate('live-console')}
                    className="hover:bg-white/[0.02] cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-3 text-slate-100 font-medium">{exp.name}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{exp.division}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span
                        className={
                          exp.status === 'COMPLETED'
                            ? 'text-emerald-400'
                            : exp.status === 'RUNNING'
                              ? 'text-cyan-400'
                              : exp.status === 'FAILED'
                                ? 'text-rose-400'
                                : 'text-amber-400'
                        }
                      >
                        {exp.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">
                      {exp.duration_ms} ms
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs text-slate-500">
                      {exp.repro_hash}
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
