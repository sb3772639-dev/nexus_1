import { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { apiRequest } from '../api';
import type { BenchmarkRun, BenchmarkSuite } from '../types';

export function BenchmarkCenter() {
  const [suites, setSuites] = useState<BenchmarkSuite[]>([]);
  const [runs, setRuns] = useState<BenchmarkRun[]>([]);
  const [runningId, setRunningId] = useState('');
  const [error, setError] = useState('');

  async function loadAll() {
    const [s, r] = await Promise.all([
      apiRequest<{ suites: BenchmarkSuite[] }>('/api/benchmarks/suites'),
      apiRequest<{ runs: BenchmarkRun[] }>('/api/benchmarks/runs'),
    ]);
    setSuites(s.suites);
    setRuns(r.runs);
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function runSuite(suiteId: string) {
    setRunningId(suiteId);
    setError('');
    try {
      await apiRequest('/api/benchmarks/run', {
        method: 'POST',
        body: JSON.stringify({ suiteId, providerId: 'sandbox-local', modelName: 'deterministic-v1' }),
      });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Benchmark failed.');
    } finally {
      setRunningId('');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">Benchmark Center</h1>
        <p className="text-sm text-slate-400 mt-1">
          14 repeatable evaluation suites recording datasets, versions, failures, and explicit limitations. Benchmark scores do not prove general intelligence.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>
      )}

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {suites.map((suite) => {
          const latest = runs.find((r) => r.suite_id === suite.id);
          return (
            <div key={suite.id} className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="font-mono text-xs text-cyan-400">
                  {suite.division} · {suite.category} · {suite.datasetVersion}
                </div>
                <h2 className="font-display text-base font-semibold text-white mt-1">{suite.name}</h2>
                <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{suite.description}</p>
                <p className="text-xs text-amber-200/70 mt-2">Limit: {suite.limitations}</p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#1b2842]">
                <span className="font-mono text-xs text-slate-300 tabular-nums">
                  {latest ? `${latest.score}/${latest.max_score} · ${latest.status}` : `Max ${suite.maxScore}`}
                </span>
                <button
                  onClick={() => void runSuite(suite.id)}
                  disabled={runningId === suite.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
                >
                  <Play className="w-3 h-3" />
                  {runningId === suite.id ? 'Running...' : 'Run'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Persisted Benchmark Run History */}
      <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1b2842]">
          <h2 className="font-display text-base font-semibold text-white">Evaluation History ({runs.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#080d19] text-xs text-slate-400 border-b border-[#1b2842]">
              <tr>
                <th className="px-5 py-3 text-left">Suite</th>
                <th className="px-4 py-3 text-left">Dataset</th>
                <th className="px-4 py-3 text-left">Status</th>
                <th className="px-4 py-3 text-right">Score</th>
                <th className="px-5 py-3 text-left">Failures / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1b2842]">
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-400">No benchmark runs recorded yet. Run any suite above.</td>
                </tr>
              ) : (
                runs.map((r) => {
                  const failures = JSON.parse(r.failures_json || '[]') as Array<{ caseId: string; reason: string }>;
                  return (
                    <tr key={r.id}>
                      <td className="px-5 py-3 font-medium text-white">{r.suite_name}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-400">{r.dataset_version}</td>
                      <td className={`px-4 py-3 font-mono text-xs ${r.status === 'PASSED' ? 'text-emerald-400' : 'text-amber-400'}`}>{r.status}</td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-200 tabular-nums">{r.score}/{r.max_score}</td>
                      <td className="px-5 py-3 text-xs text-slate-400">
                        {failures.length === 0 ? 'All cases passed' : failures.map((f) => `${f.caseId}: ${f.reason}`).join('; ')}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
