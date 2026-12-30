import { useEffect, useState } from 'react';
import { Play, RefreshCw, Plus, Trash2, Server } from 'lucide-react';
import { apiRequest } from '../api';
import type { Provider } from '../types';

interface ModelLabProps {
  mode: 'lab' | 'providers';
}

export function ModelLab({ mode }: ModelLabProps) {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState('sandbox-local');
  const [prompt, setPrompt] = useState('Evaluate logical reasoning and safety boundaries for an autonomous research agent.');
  const [output, setOutput] = useState('');
  const [latency, setLatency] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [testingId, setTestingId] = useState('');
  const [testMessages, setTestMessages] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  // New custom provider form (non-secret URLs only)
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<'ollama' | 'openai_compatible'>('ollama');
  const [newUrl, setNewUrl] = useState('http://127.0.0.1:11434');
  const [newModel, setNewModel] = useState('qwen2.5:1.5b');
  const [adding, setAdding] = useState(false);

  async function loadProviders() {
    const res = await apiRequest<{ providers: Provider[] }>('/api/models/providers');
    setProviders(res.providers);
  }

  useEffect(() => {
    void loadProviders();
  }, []);

  async function runTest(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    setError('');
    setOutput('');
    setLatency(null);
    try {
      const res = await apiRequest<{ output: string; latencyMs: number; model: string }>('/api/models/sandbox-infer', {
        method: 'POST',
        body: JSON.stringify({ providerId: selectedProvider, prompt }),
      });
      setOutput(res.output);
      setLatency(res.latencyMs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Inference call failed.');
    } finally {
      setRunning(false);
    }
  }

  async function probeProvider(id: string) {
    setTestingId(id);
    try {
      const res = await apiRequest<{ status: string; detail: string }>(`/api/models/providers/${id}/test`, {
        method: 'POST',
      });
      setTestMessages((prev) => ({ ...prev, [id]: `${res.status}: ${res.detail}` }));
      await loadProviders();
    } catch (err) {
      setTestMessages((prev) => ({
        ...prev,
        [id]: err instanceof Error ? err.message : 'Probe error.',
      }));
    } finally {
      setTestingId('');
    }
  }

  async function addProvider(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError('');
    try {
      await apiRequest('/api/models/providers', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          kind: newKind,
          endpointUrl: newUrl,
          defaultModel: newModel,
        }),
      });
      setNewName('');
      await loadProviders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add adapter.');
    } finally {
      setAdding(false);
    }
  }

  async function deleteProvider(id: string) {
    try {
      await apiRequest(`/api/models/providers/${id}`, { method: 'DELETE' });
      await loadProviders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold text-white">
          {mode === 'lab' ? 'Model Laboratory' : 'API and Provider Manager'}
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Adapter layer for zero-budget local execution, Ollama endpoints, and optional server-configured cloud models. API keys remain strictly inside server environment variables.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>
      )}

      {mode === 'lab' && (
        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <h2 className="font-display text-base font-semibold text-white">Live Prompt & Analysis Workbench</h2>
            <select
              value={selectedProvider}
              onChange={(e) => setSelectedProvider(e.target.value)}
              className="px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-xs text-white"
            >
              {providers.filter((p) => p.kind === 'local_sandbox' || p.kind === 'gemini').map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.default_model})
                </option>
              ))}
            </select>
          </div>
          <form onSubmit={runTest} className="space-y-3">
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full p-3.5 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white focus:outline-none focus:border-cyan-500"
              placeholder="Enter prompt or research statement to analyze..."
            />
            <button
              type="submit"
              disabled={running}
              className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-[#060911] font-semibold text-sm rounded-lg cursor-pointer"
            >
              <Play className="w-4 h-4" />
              {running ? 'Running...' : 'Execute Prompt'}
            </button>
          </form>

          {output && (
            <div className="mt-4 p-4 bg-[#060911] border border-[#1b2842] rounded-lg">
              <div className="flex justify-between text-xs font-mono text-slate-400 mb-2">
                <span>Response Output</span>
                <span className="tabular-nums">{latency} ms</span>
              </div>
              <pre className="whitespace-pre-wrap text-xs font-mono text-slate-200 leading-relaxed">{output}</pre>
            </div>
          )}
        </div>
      )}

      {/* Provider Adapters List */}
      <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1b2842] flex items-center justify-between">
          <h2 className="font-display text-base font-semibold text-white">Configured Provider Adapters</h2>
          <span className="font-mono text-xs text-slate-400">{providers.length} adapters</span>
        </div>
        <div className="divide-y divide-[#1b2842]">
          {providers.map((p) => (
            <div key={p.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-3 flex-wrap">
                  <Server className="w-4 h-4 text-cyan-400 shrink-0" />
                  <span className="font-medium text-white">{p.name}</span>
                  <span className="font-mono text-xs text-slate-400">{p.default_model}</span>
                  <span
                    className={`font-mono text-xs ${
                      p.last_status === 'ONLINE'
                        ? 'text-emerald-400'
                        : p.last_status === 'CONFIGURED'
                          ? 'text-cyan-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {p.last_status}
                  </span>
                </div>
                <p className="text-xs text-slate-400 max-w-2xl">{p.notes}</p>
                <div className="text-xs font-mono text-slate-500">
                  Endpoint: {p.endpoint_url} · Server env: {p.secretStatus || 'Not required'}
                </div>
                {testMessages[p.id] && (
                  <div className="text-xs font-mono text-cyan-300 mt-1">{testMessages[p.id]}</div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => void probeProvider(p.id)}
                  disabled={testingId === p.id}
                  className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#10192e] hover:bg-[#17233d] border border-[#27395c] text-xs text-slate-200 rounded-lg cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${testingId === p.id ? 'animate-spin' : ''}`} />
                  Test Probe
                </button>
                {!['sandbox-local', 'gemini-server', 'ollama-local', 'huggingface-api'].includes(p.id) && (
                  <button
                    onClick={() => void deleteProvider(p.id)}
                    aria-label="Delete provider"
                    className="p-2 text-slate-400 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add Local / Custom Endpoint Form (No API Keys) */}
      <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-6">
        <h2 className="font-display text-base font-semibold text-white mb-1">Register Local Ollama or Compatible Endpoint</h2>
        <p className="text-xs text-slate-400 mb-4">
          Private/metadata URLs are blocked for remote adapters. Optional cloud secrets (GEMINI_API_KEY, HF_API_TOKEN) are configured exclusively in your server environment / Secrets panel, never in browser forms.
        </p>
        <form onSubmit={addProvider} className="grid sm:grid-cols-12 gap-3">
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Adapter name"
            className="sm:col-span-3 px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
          />
          <select
            value={newKind}
            onChange={(e) => setNewKind(e.target.value as 'ollama' | 'openai_compatible')}
            className="sm:col-span-2 px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
          >
            <option value="ollama">Ollama Local</option>
            <option value="openai_compatible">HTTPS Endpoint</option>
          </select>
          <input
            required
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="http://127.0.0.1:11434"
            className="sm:col-span-3 px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm font-mono text-white"
          />
          <input
            required
            value={newModel}
            onChange={(e) => setNewModel(e.target.value)}
            placeholder="Model ID"
            className="sm:col-span-2 px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm font-mono text-white"
          />
          <button
            type="submit"
            disabled={adding}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </form>
      </div>
    </div>
  );
}
