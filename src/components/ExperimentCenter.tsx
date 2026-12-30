import { useEffect, useRef, useState } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { Play, Square, Download, Trash2, GitCompare } from 'lucide-react';
import { apiRequest, getSessionToken } from '../api';
import type { Capability, Division, Experiment, ExperimentLog, Provider } from '../types';

interface ExperimentCenterProps {
  mode: 'lab' | 'runner' | 'console';
  initialDivision?: Division;
  initialCapabilityId?: string;
}

export function ExperimentCenter({ mode, initialDivision, initialCapabilityId }: ExperimentCenterProps) {
  const [division, setDivision] = useState<Division>(initialDivision || 'AI');
  const [capabilityId, setCapabilityId] = useState<string>(initialCapabilityId || 'AI-045');
  const [capabilities, setCapabilities] = useState<Capability[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [providerId, setProviderId] = useState('sandbox-local');
  const [name, setName] = useState('Anomaly & Regression Baseline');
  const [objective, setObjective] = useState('Measure deterministic Z-score anomaly detection, OLS fit, and reproducibility hash.');
  const [method, setMethod] = useState<'statistical_anomaly' | 'q_learning_grid' | 'safety_policy_audit'>('statistical_anomaly');
  const [seed, setSeed] = useState(42);
  const [iterations, setIterations] = useState(40);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [selectedExp, setSelectedExp] = useState<Experiment | null>(null);
  const [logs, setLogs] = useState<ExperimentLog[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const streamRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (initialDivision) {
      setDivision(initialDivision);
      setMethod(initialDivision === 'ASI' ? 'safety_policy_audit' : initialDivision === 'AGI' ? 'q_learning_grid' : 'statistical_anomaly');
    }
    if (initialCapabilityId) setCapabilityId(initialCapabilityId);
  }, [initialDivision, initialCapabilityId]);

  async function refreshList() {
    const res = await apiRequest<{ experiments: Experiment[] }>('/api/experiments');
    setExperiments(res.experiments);
    if (!selectedExp && res.experiments.length > 0) {
      void loadExperiment(res.experiments[0].id);
    }
  }

  useEffect(() => {
    void refreshList();
    apiRequest<{ providers: Provider[] }>('/api/models/providers').then((r) => setProviders(r.providers)).catch(() => {});
  }, []);

  useEffect(() => {
    apiRequest<{ items: Capability[] }>(`/api/capabilities?division=${division}&limit=200`)
      .then((r) => {
        setCapabilities(r.items);
        if (!initialCapabilityId && r.items.length > 0) {
          setCapabilityId(r.items[0].id);
        }
      })
      .catch(() => {});
  }, [division]);

  useEffect(() => {
    return () => {
      streamRef.current?.close();
    };
  }, []);

  async function loadExperiment(id: string) {
    streamRef.current?.close();
    try {
      const res = await apiRequest<{ experiment: Experiment; logs: ExperimentLog[] }>(`/api/experiments/${id}`);
      setSelectedExp(res.experiment);
      setLogs(res.logs);

      if (res.experiment.status === 'QUEUED' || res.experiment.status === 'RUNNING') {
        const token = getSessionToken() || '';
        const es = new EventSource(`/api/experiments/${id}/stream?token=${encodeURIComponent(token)}`);
        streamRef.current = es;
        es.addEventListener('log', (evt) => {
          const entry = JSON.parse((evt as MessageEvent).data) as ExperimentLog;
          setLogs((prev) => (prev.some((p) => p.id === entry.id) ? prev : [...prev, entry]));
        });
        es.addEventListener('status', (evt) => {
          const st = JSON.parse((evt as MessageEvent).data) as Partial<Experiment>;
          setSelectedExp((prev) => (prev ? { ...prev, ...st } : prev));
        });
        es.addEventListener('end', () => {
          es.close();
          void apiRequest<{ experiment: Experiment; logs: ExperimentLog[] }>(`/api/experiments/${id}`).then((fin) => {
            setSelectedExp(fin.experiment);
            setLogs(fin.logs);
            void refreshList();
          });
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load experiment.');
    }
  }

  async function handleRun(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const prov = providers.find((p) => p.id === providerId);
      const res = await apiRequest<{ experiment: Experiment }>('/api/experiments', {
        method: 'POST',
        body: JSON.stringify({
          name,
          division,
          capabilityId: capabilityId || null,
          providerId,
          modelName: prov?.default_model || 'deterministic-v1',
          objective,
          parameters: { method, seed: Number(seed), iterations: Number(iterations) },
        }),
      });
      await refreshList();
      await loadExperiment(res.experiment.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Experiment failed to start.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(id: string) {
    try {
      await apiRequest(`/api/experiments/${id}/cancel`, { method: 'POST' });
      await loadExperiment(id);
      await refreshList();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancel failed.');
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiRequest(`/api/experiments/${id}`, { method: 'DELETE' });
      if (selectedExp?.id === id) {
        setSelectedExp(null);
        setLogs([]);
      }
      await refreshList();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  function exportJson(exp: Experiment) {
    const blob = new Blob([JSON.stringify({ experiment: exp, logs }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exp.id}-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 2 ? [prev[1], id] : [...prev, id]
    );
  }

  const parsedOutput = (() => {
    try {
      return selectedExp ? (JSON.parse(selectedExp.output_json || '{}') as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  })();

  const chartSeries = (() => {
    if (Array.isArray(parsedOutput.seriesPreview)) {
      return (parsedOutput.seriesPreview as number[]).map((v, i) => ({ x: i + 1, value: v }));
    }
    if (Array.isArray(parsedOutput.rewardTrajectory)) {
      return (parsedOutput.rewardTrajectory as number[]).map((v, i) => ({ x: i + 1, value: v }));
    }
    return [];
  })();

  const comparedRuns = experiments.filter((e) => compareIds.includes(e.id));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">
          {mode === 'console' ? 'Live Execution Console' : mode === 'lab' ? 'Research Laboratory' : 'Experiment Runner'}
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Real asynchronous backend execution with SSE live logs, AbortController cancellation, reproducibility hashes, and run comparison.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left: Runner Configuration Form */}
        {mode !== 'console' && (
          <form onSubmit={handleRun} className="lg:col-span-5 bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-4">
            <h2 className="font-display text-base font-semibold text-white">Configure Experiment</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Division</label>
                <select
                  value={division}
                  onChange={(e) => {
                    const d = e.target.value as Division;
                    setDivision(d);
                    setMethod(d === 'ASI' ? 'safety_policy_audit' : d === 'AGI' ? 'q_learning_grid' : 'statistical_anomaly');
                  }}
                  className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
                >
                  <option value="AI">AI Division</option>
                  <option value="AGI">AGI Research</option>
                  <option value="ASI">ASI Safety</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Provider</label>
                <select
                  value={providerId}
                  onChange={(e) => setProviderId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
                >
                  <option value="sandbox-local">Local Sandbox (Offline)</option>
                  <option value="gemini-server">Gemini API (Server Env)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Target Capability</label>
              <select
                value={capabilityId}
                onChange={(e) => setCapabilityId(e.target.value)}
                className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-xs font-mono text-white"
              >
                {capabilities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.id} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Experiment Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Research Objective</label>
              <textarea
                rows={3}
                required
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-xs text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Execution Method</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as typeof method)}
                className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
              >
                <option value="statistical_anomaly">Statistical Fit & Z-Score Anomaly Detection</option>
                <option value="q_learning_grid">Tabular Q-Learning 4×4 Grid World (AGI-026)</option>
                <option value="safety_policy_audit">Safety & Oversight Policy Audit (ASI/Gov)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Random Seed</label>
                <input
                  type="number"
                  min={0}
                  max={999999}
                  value={seed}
                  onChange={(e) => setSeed(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm font-mono text-white tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Iterations / Episodes</label>
                <input
                  type="number"
                  min={5}
                  max={200}
                  value={iterations}
                  onChange={(e) => setIterations(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm font-mono text-white tabular-nums"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-[#060911] font-semibold text-sm rounded-lg cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {submitting ? 'Starting...' : 'Run Experiment'}
            </button>
          </form>
        )}

        {/* Right: Live Execution Console & Output Inspector */}
        <div className={`${mode === 'console' ? 'lg:col-span-12' : 'lg:col-span-7'} space-y-6`}>
          <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-4">
            {!selectedExp ? (
              <div className="py-10 text-center text-sm text-slate-400">
                Select a run below or launch a new experiment to inspect live logs and computed results.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1b2842] pb-4">
                  <div>
                    <div className="font-mono text-xs text-cyan-400">
                      {selectedExp.id} · {selectedExp.division} · {selectedExp.stage}
                    </div>
                    <h2 className="font-display text-lg font-semibold text-white mt-0.5">{selectedExp.name}</h2>
                    <div className="text-xs font-mono text-slate-400 mt-1 tabular-nums">
                      Status: <span className={selectedExp.status === 'COMPLETED' ? 'text-emerald-400' : selectedExp.status === 'FAILED' ? 'text-rose-400' : 'text-cyan-300'}>{selectedExp.status}</span> · {selectedExp.progress}% · {selectedExp.duration_ms}ms · Repro {selectedExp.repro_hash}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {(selectedExp.status === 'RUNNING' || selectedExp.status === 'QUEUED') && (
                      <button
                        onClick={() => void handleCancel(selectedExp.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 text-xs font-medium rounded-lg cursor-pointer"
                      >
                        <Square className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    )}
                    <button
                      onClick={() => exportJson(selectedExp)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#10192e] hover:bg-[#17233d] border border-[#27395c] text-slate-200 text-xs rounded-lg cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export
                    </button>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-1.5 bg-[#060911] rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      selectedExp.status === 'FAILED'
                        ? 'bg-rose-500'
                        : selectedExp.status === 'CANCELLED'
                          ? 'bg-amber-500'
                          : 'bg-cyan-400'
                    }`}
                    style={{ width: `${selectedExp.progress}%` }}
                  />
                </div>

                {/* Real Streamed Console Logs */}
                <div className="bg-[#060911] border border-[#1b2842] rounded-lg p-3.5 max-h-[220px] overflow-y-auto font-mono text-xs space-y-1.5">
                  {logs.length === 0 ? (
                    <div className="text-slate-500">Awaiting log stream...</div>
                  ) : (
                    logs.map((l) => (
                      <div key={l.id} className="flex gap-2">
                        <span className="text-slate-500 shrink-0 tabular-nums">{l.created_at.slice(11, 19)}</span>
                        <span
                          className={`shrink-0 w-12 ${
                            l.level === 'ERROR'
                              ? 'text-rose-400'
                              : l.level === 'WARN'
                                ? 'text-amber-400'
                                : l.level === 'STAGE'
                                  ? 'text-cyan-400'
                                  : 'text-slate-400'
                          }`}
                        >
                          {l.level}
                        </span>
                        <span className="text-slate-200 break-words">{l.message}</span>
                      </div>
                    ))
                  )}
                </div>

                {chartSeries.length > 0 && (
                  <div className="h-[180px] w-full pt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartSeries} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                        <CartesianGrid stroke="#1b2842" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="x" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                        <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                        <Tooltip contentStyle={{ backgroundColor: '#060911', borderColor: '#27395c', fontSize: '12px' }} />
                        <Line type="monotone" dataKey="value" stroke="#06b6d4" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {selectedExp.output_json && selectedExp.output_json !== '{}' && (
                  <pre className="bg-[#060911] border border-[#1b2842] rounded-lg p-3.5 text-xs font-mono text-slate-300 max-h-[220px] overflow-auto">
                    {JSON.stringify(parsedOutput, null, 2)}
                  </pre>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Comparison Strip */}
      {comparedRuns.length === 2 && (
        <div className="bg-[#0b1120] border border-cyan-500/30 rounded-xl p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-white mb-3">
            <GitCompare className="w-4 h-4 text-cyan-400" />
            Side-by-Side Run Comparison
          </div>
          <div className="grid md:grid-cols-2 gap-4 text-xs font-mono">
            {comparedRuns.map((r) => (
              <div key={r.id} className="bg-[#060911] border border-[#1b2842] rounded-lg p-4 space-y-1.5">
                <div className="text-cyan-300 font-semibold">{r.name} ({r.id})</div>
                <div className="text-slate-400">Division: {r.division} · Status: {r.status} · {r.duration_ms}ms</div>
                <div className="text-slate-400">Repro Hash: {r.repro_hash}</div>
                <pre className="text-slate-200 pt-2 whitespace-pre-wrap">{r.metrics_json}</pre>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Saved Experiments History */}
      <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1b2842] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white">Persisted Runs ({experiments.length})</h2>
          <span className="text-xs text-slate-400">Click checkboxes on 2 runs to compare</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#080d19] text-xs text-slate-400 border-b border-[#1b2842]">
              <tr>
                <th className="px-4 py-3 text-left w-10">Cmp</th>
                <th className="px-4 py-3 text-left">Run</th>
                <th className="px-4 py-3 text-left">Division</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Duration</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1b2842]">
              {experiments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400 text-sm">No saved experiments yet.</td>
                </tr>
              ) : (
                experiments.map((exp) => (
                  <tr
                    key={exp.id}
                    className={`hover:bg-white/[0.02] cursor-pointer ${selectedExp?.id === exp.id ? 'bg-cyan-500/5' : ''}`}
                    onClick={() => void loadExperiment(exp.id)}
                  >
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={compareIds.includes(exp.id)}
                        onChange={() => toggleCompare(exp.id)}
                        className="accent-cyan-500 cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-slate-100 font-medium">{exp.name}</div>
                      <div className="font-mono text-xs text-slate-500">{exp.id} · {exp.capability_id || 'general'}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{exp.division}</td>
                    <td className="px-4 py-3 font-mono text-xs text-cyan-300">{exp.status}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-300 tabular-nums">{exp.duration_ms} ms</td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => void handleDelete(exp.id)}
                        aria-label="Delete experiment"
                        className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
