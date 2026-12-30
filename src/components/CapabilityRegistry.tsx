import { useEffect, useState } from 'react';
import { Search, Play, X, Save } from 'lucide-react';
import { apiRequest } from '../api';
import type { Capability, CapabilityStatus, Division, ScreenId } from '../types';

interface CapabilityRegistryProps {
  initialDivision?: Division;
  onLaunchExperiment: (screen: ScreenId, opts: { division: Division; capabilityId: string }) => void;
}

const ALL_STATUSES: CapabilityStatus[] = [
  'WORKING',
  'PROTOTYPE',
  'TESTING',
  'IN_PROGRESS',
  'PLANNED',
  'NOT_STARTED',
  'BLOCKED',
  'UNSUPPORTED',
  'HYPOTHETICAL',
];

function statusColor(status: string): string {
  switch (status) {
    case 'WORKING':
      return 'text-emerald-400';
    case 'PROTOTYPE':
    case 'TESTING':
      return 'text-cyan-400';
    case 'BLOCKED':
    case 'UNSUPPORTED':
      return 'text-rose-400';
    case 'HYPOTHETICAL':
      return 'text-amber-400';
    default:
      return 'text-slate-400';
  }
}

export function CapabilityRegistry({ initialDivision, onLaunchExperiment }: CapabilityRegistryProps) {
  const [division, setDivision] = useState<string>(initialDivision || 'ALL');
  const [status, setStatus] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [items, setItems] = useState<Capability[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Capability | null>(null);
  const [versions, setVersions] = useState<Array<{ id: string; version: string; status: string; note: string; author_email: string; created_at: string }>>([]);
  const [editStatus, setEditStatus] = useState<CapabilityStatus>('PLANNED');
  const [editNote, setEditNote] = useState('');
  const [editResult, setEditResult] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');

  async function fetchList() {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        division,
        status,
        search,
        limit: '400',
      });
      const res = await apiRequest<{ total: number; items: Capability[] }>(`/api/capabilities?${qs.toString()}`);
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch capabilities.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void fetchList();
  }, [division, status, search]);

  useEffect(() => {
    if (initialDivision) setDivision(initialDivision);
  }, [initialDivision]);

  async function openDetail(cap: Capability) {
    setSelected(cap);
    setEditStatus(cap.impl_status);
    setEditResult(cap.last_result);
    setEditNote('');
    setFeedback('');
    try {
      const res = await apiRequest<{ capability: Capability; versions: typeof versions }>(`/api/capabilities/${cap.id}`);
      setSelected(res.capability);
      setVersions(res.versions);
    } catch {
      setVersions([]);
    }
  }

  async function saveUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    setFeedback('');
    try {
      const res = await apiRequest<{ capability: Capability }>(`/api/capabilities/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          impl_status: editStatus,
          last_result: editResult,
          note: editNote || 'Status updated via Registry UI',
        }),
      });
      setSelected(res.capability);
      setFeedback('Saved update and logged version history.');
      await fetchList();
      const det = await apiRequest<{ versions: typeof versions }>(`/api/capabilities/${selected.id}`);
      setVersions(det.versions);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">Capability Registry</h1>
          <p className="text-sm text-slate-400 mt-1">
            Database-backed registry tracking AI-001–125, AGI-001–145, and ASI-001–125 ({total} matching records).
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0b1120] border border-[#1b2842] rounded-lg text-xs">
          {['ALL', 'AI', 'AGI', 'ASI'].map((d) => (
            <button
              key={d}
              onClick={() => setDivision(d)}
              className={`px-3 py-1.5 rounded-md font-medium whitespace-nowrap cursor-pointer transition-colors ${
                division === d ? 'bg-[#17233d] text-cyan-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              {d === 'ALL' ? 'All (395)' : d}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="grid sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID (AI-001), name, category, or description..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#0b1120] border border-[#1b2842] rounded-lg text-sm text-white focus:outline-none focus:border-cyan-500"
          />
        </div>
        <div className="sm:col-span-4">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#0b1120] border border-[#1b2842] rounded-lg text-sm text-white focus:outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Statuses</option>
            {ALL_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>
      )}

      {/* Registry Table */}
      <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl overflow-hidden">
        <div className="overflow-x-auto max-h-[600px]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[#080d19] text-xs text-slate-400 border-b border-[#1b2842] z-10">
              <tr>
                <th className="text-left font-medium px-4 py-3">ID</th>
                <th className="text-left font-medium px-4 py-3">Capability</th>
                <th className="text-left font-medium px-4 py-3 hidden md:table-cell">Category</th>
                <th className="text-left font-medium px-4 py-3">Status</th>
                <th className="text-left font-medium px-4 py-3 hidden lg:table-cell">Safety</th>
                <th className="text-right font-medium px-4 py-3">Version</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1b2842]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">Loading registry from SQLite...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">No capabilities match your filter.</td>
                </tr>
              ) : (
                items.map((cap) => (
                  <tr
                    key={cap.id}
                    onClick={() => void openDetail(cap)}
                    className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3 font-mono text-xs text-cyan-300 whitespace-nowrap">{cap.id}</td>
                    <td className="px-4 py-3 font-medium text-slate-100">{cap.name}</td>
                    <td className="px-4 py-3 text-xs text-slate-400 hidden md:table-cell">{cap.category}</td>
                    <td className={`px-4 py-3 font-mono text-xs whitespace-nowrap ${statusColor(cap.impl_status)}`}>
                      {cap.impl_status}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400 hidden lg:table-cell">
                      {cap.safety_class}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                      {cap.version}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side Drawer Detail Panel */}
      {selected && (
        <div className="fixed inset-0 z-50 bg-black/60 flex justify-end" onClick={() => setSelected(null)}>
          <div
            className="w-full max-w-xl bg-[#0b1120] border-l border-[#1b2842] h-full overflow-y-auto p-6 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#1b2842] pb-4">
              <div>
                <div className="font-mono text-xs text-cyan-400">
                  {selected.id} · {selected.division} Division · {selected.category}
                </div>
                <h2 className="font-display text-xl font-semibold text-white mt-1">{selected.name}</h2>
              </div>
              <button onClick={() => setSelected(null)} aria-label="Close detail" className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <div>
                <div className="text-xs text-slate-400 mb-1">Description</div>
                <p className="text-slate-200 leading-relaxed">{selected.description}</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs text-slate-400 mb-1">Research Status</div>
                  <div className="text-slate-200">{selected.research_status}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-400 mb-1">Safety Class</div>
                  <div className="font-mono text-xs text-amber-300">{selected.safety_class}</div>
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">Technical Requirements</div>
                <p className="text-slate-300 text-xs">{selected.requirements}</p>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">Test Procedure</div>
                <p className="text-slate-300 text-xs">{selected.test_procedure}</p>
              </div>
              <div>
                <div className="text-xs text-slate-400 mb-1">Known Limitations</div>
                <p className="text-amber-200/80 text-xs">{selected.limitations}</p>
              </div>

              <button
                onClick={() => {
                  onLaunchExperiment('experiment-runner', { division: selected.division, capabilityId: selected.id });
                  setSelected(null);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Run Experiment for {selected.id}
              </button>
            </div>

            <form onSubmit={saveUpdate} className="space-y-3 border-t border-[#1b2842] pt-5">
              <h3 className="font-display text-sm font-semibold text-white">Update Evidence & Status</h3>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as CapabilityStatus)}
                className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <textarea
                rows={3}
                value={editResult}
                onChange={(e) => setEditResult(e.target.value)}
                placeholder="Actual execution evidence or test result..."
                className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-xs text-white"
              />
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                placeholder="Version change note"
                className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-xs text-white"
              />
              {feedback && <div className="text-xs text-cyan-300">{feedback}</div>}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#17233d] hover:bg-[#1e2e4f] border border-[#27395c] text-white text-xs font-medium rounded-lg cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Version'}
              </button>
            </form>

            <div className="border-t border-[#1b2842] pt-5">
              <h3 className="font-display text-sm font-semibold text-white mb-3">Version History</h3>
              <div className="space-y-2">
                {versions.map((v) => (
                  <div key={v.id} className="text-xs border-b border-[#1b2842] pb-2">
                    <div className="flex justify-between font-mono text-slate-400">
                      <span>v{v.version} · {v.status}</span>
                      <span>{v.created_at.slice(0, 10)}</span>
                    </div>
                    <div className="text-slate-300 mt-0.5">{v.note}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
