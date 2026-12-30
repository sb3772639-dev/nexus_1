import { useEffect, useState } from 'react';
import {
  Play,
  Plus,
  CheckCircle2,
  XCircle,
  Square,
  Trash2,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { apiRequest } from '../api';
import type { Division, Workflow, WorkflowNode, WorkflowRun } from '../types';

export function AutomationCenter() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [runs, setRuns] = useState<WorkflowRun[]>([]);
  const [selectedWfId, setSelectedWfId] = useState<string>('');
  const [name, setName] = useState('Research Verification Pipeline');
  const [division, setDivision] = useState<Division>('AI');
  const [retryLimit, setRetryLimit] = useState(1);
  const [triggerType, setTriggerType] = useState<'manual' | 'schedule'>('manual');
  const [scheduleCron, setScheduleCron] = useState('');
  const [draftNodes, setDraftNodes] = useState<WorkflowNode[]>([
    { id: 'n1', type: 'trigger', label: 'Manual Start', config: {}, x: 40, y: 80 },
    { id: 'n2', type: 'condition', label: 'Verify Registry >= 395', config: {}, x: 240, y: 80 },
    { id: 'n3', type: 'approval', label: 'Human Oversight Gate', config: {}, x: 440, y: 80 },
    { id: 'n4', type: 'action', label: 'Write Summary Note', config: { action: 'create_note' }, x: 640, y: 80 },
    { id: 'n5', type: 'output', label: 'Audit Complete', config: {}, x: 840, y: 80 },
  ]);
  const [previewRunWf, setPreviewRunWf] = useState<Workflow | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadAll() {
    const res = await apiRequest<{ workflows: Workflow[]; runs: WorkflowRun[] }>('/api/workflows');
    setWorkflows(res.workflows);
    setRuns(res.runs);
    if (!selectedWfId && res.workflows.length > 0) {
      setSelectedWfId(res.workflows[0].id);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function addNode(type: WorkflowNode['type']) {
    const nextIdx = draftNodes.length + 1;
    const labelMap: Record<WorkflowNode['type'], string> = {
      trigger: 'Schedule Trigger',
      condition: 'Check Condition',
      action: 'Audit Experiments',
      approval: 'Human Approval Gate',
      output: 'Finalize Report',
    };
    const newNode: WorkflowNode = {
      id: `n${Date.now().toString(36)}`,
      type,
      label: labelMap[type],
      config: type === 'action' ? { action: 'registry_audit' } : {},
      x: 40 + (nextIdx - 1) * 190,
      y: 80,
    };
    setDraftNodes((prev) => [...prev, newNode]);
  }

  function removeNode(id: string) {
    if (draftNodes.length <= 2) return;
    setDraftNodes((prev) => prev.filter((n) => n.id !== id));
  }

  async function saveWorkflow(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      const edges = draftNodes.slice(0, -1).map((n, i) => ({
        id: `e${i}`,
        from: n.id,
        to: draftNodes[i + 1].id,
      }));
      const res = await apiRequest<{ workflow: Workflow }>('/api/workflows', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description: `${draftNodes.length}-step workflow with explicit safety gates.`,
          division,
          triggerType,
          scheduleCron,
          retryLimit,
          nodes: draftNodes,
          edges,
        }),
      });
      setSelectedWfId(res.workflow.id);
      setNotice(`Saved workflow "${res.workflow.name}".`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save workflow.');
    }
  }

  async function confirmAndRun(wf: Workflow) {
    setPreviewRunWf(null);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{ run: WorkflowRun }>(`/api/workflows/${wf.id}/run`, {
        method: 'POST',
      });
      setNotice(
        res.run.status === 'AWAITING_APPROVAL'
          ? 'Workflow paused at human approval gate. Review and approve below to resume.'
          : `Workflow finished with status: ${res.run.status}`
      );
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Workflow failed to start.');
    }
  }

  async function decideApproval(runId: string, approved: boolean) {
    setError('');
    try {
      await apiRequest(`/api/workflows/runs/${runId}/approve`, {
        method: 'POST',
        body: JSON.stringify({ approved }),
      });
      setNotice(approved ? 'Approval granted — workflow resumed and finalized.' : 'Approval rejected — workflow halted safely.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Approval action failed.');
    }
  }

  async function cancelRun(runId: string) {
    await apiRequest(`/api/workflows/runs/${runId}/cancel`, { method: 'POST' });
    await loadAll();
  }

  async function deleteWorkflow(id: string) {
    await apiRequest(`/api/workflows/${id}`, { method: 'DELETE' });
    if (selectedWfId === id) setSelectedWfId('');
    await loadAll();
  }

  const activeWf = workflows.find((w) => w.id === selectedWfId) || workflows[0];
  const activeNodes = activeWf ? (JSON.parse(activeWf.nodes_json || '[]') as WorkflowNode[]) : [];

  function nodeColor(type: WorkflowNode['type']): string {
    if (type === 'approval') return 'border-amber-500/60 bg-amber-500/10 text-amber-200';
    if (type === 'trigger') return 'border-cyan-500/60 bg-cyan-500/10 text-cyan-200';
    if (type === 'condition') return 'border-blue-500/60 bg-blue-500/10 text-blue-200';
    if (type === 'output') return 'border-emerald-500/60 bg-emerald-500/10 text-emerald-200';
    return 'border-[#27395c] bg-[#10192e] text-slate-200';
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">Automation & Workflow Builder</h1>
        <p className="text-sm text-slate-400 mt-1">
          Visual node pipeline with conditional branches, retries, pre-run safety preview, human approval gates, and persistent execution history.
        </p>
      </div>

      {error && <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>}
      {notice && <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-sm text-cyan-200">{notice}</div>}

      {/* Visual Builder Card */}
      <form onSubmit={saveWorkflow} className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-base font-semibold text-white">Build Reusable Workflow</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {(['condition', 'action', 'approval', 'output'] as WorkflowNode['type'][]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => addNode(t)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#10192e] hover:bg-[#17233d] border border-[#27395c] text-slate-200 rounded-lg cursor-pointer"
              >
                <Plus className="w-3 h-3 text-cyan-400" />
                {t}
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-12 gap-3">
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Workflow name"
            className="sm:col-span-4 px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
          />
          <select
            value={division}
            onChange={(e) => setDivision(e.target.value as Division)}
            className="sm:col-span-2 px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
          >
            <option value="AI">AI</option>
            <option value="AGI">AGI</option>
            <option value="ASI">ASI</option>
          </select>
          <select
            value={triggerType}
            onChange={(e) => setTriggerType(e.target.value as 'manual' | 'schedule')}
            className="sm:col-span-2 px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
          >
            <option value="manual">Manual</option>
            <option value="schedule">Scheduled</option>
          </select>
          <input
            value={scheduleCron}
            onChange={(e) => setScheduleCron(e.target.value)}
            placeholder="Cron (optional)"
            className="sm:col-span-2 px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-xs font-mono text-white"
          />
          <input
            type="number"
            min={0}
            max={5}
            value={retryLimit}
            onChange={(e) => setRetryLimit(Number(e.target.value))}
            title="Retry limit"
            className="sm:col-span-2 px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-xs font-mono text-white"
          />
        </div>

        {/* Visual Pipeline Canvas */}
        <div className="bg-[#060911] border border-[#1b2842] rounded-xl p-5 overflow-x-auto nexus-grid-bg">
          <div className="flex items-center gap-3 min-w-max">
            {draftNodes.map((node, idx) => (
              <div key={node.id} className="flex items-center gap-3">
                <div className={`w-48 p-3.5 rounded-lg border ${nodeColor(node.type)}`}>
                  <div className="flex items-center justify-between text-[11px] font-mono opacity-80 mb-1.5">
                    <span>{node.type.toUpperCase()}</span>
                    {draftNodes.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeNode(node.id)}
                        className="hover:text-rose-400 cursor-pointer"
                        aria-label="Remove node"
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <input
                    value={node.label}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftNodes((prev) => prev.map((x) => (x.id === node.id ? { ...x, label: val } : x)));
                    }}
                    className="w-full bg-transparent border-b border-white/10 focus:border-cyan-400 text-xs font-medium text-white outline-none pb-0.5"
                  />
                  {node.type === 'action' && (
                    <select
                      value={String(node.config?.action || 'registry_audit')}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDraftNodes((prev) => prev.map((x) => (x.id === node.id ? { ...x, config: { action: val } } : x)));
                      }}
                      className="mt-2 w-full bg-[#060911] border border-[#1b2842] rounded px-1.5 py-1 text-[11px] text-slate-300"
                    >
                      <option value="registry_audit">Audit Experiments</option>
                      <option value="create_note">Create Summary Note</option>
                    </select>
                  )}
                </div>
                {idx < draftNodes.length - 1 && <ArrowRight className="w-4 h-4 text-slate-500 shrink-0" />}
              </div>
            ))}
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
        >
          Save Workflow Template
        </button>
      </form>

      {/* Saved Workflows & Visualizer */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#0b1120] border border-[#1b2842] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1b2842]">
            <h2 className="font-display text-base font-semibold text-white">Saved Workflows ({workflows.length})</h2>
          </div>
          <div className="divide-y divide-[#1b2842]">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                onClick={() => setSelectedWfId(wf.id)}
                className={`p-4 cursor-pointer transition-colors ${activeWf?.id === wf.id ? 'bg-cyan-500/5' : 'hover:bg-white/[0.02]'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-white text-sm">{wf.name}</div>
                    <div className="font-mono text-xs text-slate-400 mt-0.5">
                      {wf.division} · {wf.trigger_type} · retries: {wf.retry_limit}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setPreviewRunWf(wf)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      Run
                    </button>
                    <button
                      onClick={() => void deleteWorkflow(wf.id)}
                      aria-label="Delete workflow"
                      className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#0b1120] border border-[#1b2842] rounded-xl p-5 space-y-4">
          <h2 className="font-display text-base font-semibold text-white">
            {activeWf ? `Pipeline View: ${activeWf.name}` : 'Select a Workflow'}
          </h2>
          {activeWf && (
            <>
              <p className="text-xs text-slate-400">{activeWf.description}</p>
              <div className="flex flex-wrap items-center gap-2">
                {activeNodes.map((n, i) => (
                  <div key={n.id} className="flex items-center gap-2">
                    <div className={`px-3 py-2 rounded-lg border text-xs ${nodeColor(n.type)}`}>
                      <div className="font-mono text-[10px] opacity-80">{n.type}</div>
                      <div className="font-medium">{n.label}</div>
                    </div>
                    {i < activeNodes.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-slate-500" />}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Execution History & Human Approval Gates */}
      <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1b2842]">
          <h2 className="font-display text-base font-semibold text-white">Execution History ({runs.length})</h2>
        </div>
        <div className="divide-y divide-[#1b2842]">
          {runs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No workflow executions yet. Press Run on any saved workflow to test approval gates and logging.
            </div>
          ) : (
            runs.map((r) => {
              const logs = JSON.parse(r.logs_json || '[]') as Array<{ time: string; level: string; message: string }>;
              return (
                <div key={r.id} className="p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-mono text-xs text-cyan-400">{r.id} · started {r.started_at.slice(0, 19)}</div>
                      <div className={`text-sm font-semibold mt-0.5 ${r.status === 'AWAITING_APPROVAL' ? 'text-amber-400' : r.status === 'COMPLETED' ? 'text-emerald-400' : 'text-slate-300'}`}>
                        {r.status}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.status === 'AWAITING_APPROVAL' && (
                        <>
                          <button
                            onClick={() => void decideApproval(r.id, true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve & Resume
                          </button>
                          <button
                            onClick={() => void decideApproval(r.id, false)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/20 border border-rose-500/40 text-rose-300 text-xs rounded-lg cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                        </>
                      )}
                      {(r.status === 'RUNNING' || r.status === 'AWAITING_APPROVAL') && (
                        <button
                          onClick={() => void cancelRun(r.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#10192e] border border-[#27395c] text-xs text-slate-300 rounded-lg cursor-pointer"
                        >
                          <Square className="w-3 h-3" />
                          Stop
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="bg-[#060911] border border-[#1b2842] rounded-lg p-3 font-mono text-xs space-y-1 text-slate-300">
                    {logs.map((l, idx) => (
                      <div key={idx}>
                        <span className="text-slate-500 mr-2">{l.time.slice(11, 19)}</span>
                        <span className="text-cyan-400 mr-2">{l.level}</span>
                        <span>{l.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Consequential Action Preview Modal */}
      {previewRunWf && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={() => setPreviewRunWf(null)}>
          <div className="bg-[#0b1120] border border-[#27395c] rounded-xl max-w-md w-full p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 text-amber-300 font-semibold text-base">
              <ShieldCheck className="w-5 h-5" />
              Pre-Execution Safety Review
            </div>
            <p className="text-sm text-slate-300">
              You are about to execute <strong>{previewRunWf.name}</strong>. Consequential steps pause at approval gates before proceeding.
            </p>
            <div className="bg-[#060911] border border-[#1b2842] rounded-lg p-3 text-xs font-mono text-slate-300 space-y-1">
              {(JSON.parse(previewRunWf.nodes_json || '[]') as WorkflowNode[]).map((n, i) => (
                <div key={n.id}>{i + 1}. [{n.type}] {n.label}</div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setPreviewRunWf(null)} className="px-4 py-2 bg-[#10192e] text-slate-200 text-xs rounded-lg cursor-pointer">
                Cancel
              </button>
              <button
                onClick={() => void confirmAndRun(previewRunWf)}
                className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
              >
                Confirm & Run
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
