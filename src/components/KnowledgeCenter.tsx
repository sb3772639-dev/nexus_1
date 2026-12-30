import { useEffect, useState } from 'react';
import { Plus, Upload, Search, Trash2, History } from 'lucide-react';
import { apiRequest } from '../api';
import type { KnowledgeNote, KnowledgeUpload } from '../types';

export function KnowledgeCenter() {
  const [notes, setNotes] = useState<KnowledgeNote[]>([]);
  const [uploads, setUploads] = useState<KnowledgeUpload[]>([]);
  const [graph, setGraph] = useState<{ nodes: Array<{ id: string; label: string; type: string }>; edges: Array<{ from: string; to: string; relation: string }> }>({ nodes: [], edges: [] });
  const [search, setSearch] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Research');
  const [sourceRef, setSourceRef] = useState('');
  const [content, setContent] = useState('');
  const [versionsModal, setVersionsModal] = useState<{ noteId: string; versions: Array<{ version: number; content: string; created_at: string }> } | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function loadAll(q = search) {
    const [data, g] = await Promise.all([
      apiRequest<{ notes: KnowledgeNote[]; uploads: KnowledgeUpload[] }>(`/api/knowledge/notes?search=${encodeURIComponent(q)}`),
      apiRequest<typeof graph>('/api/knowledge/graph'),
    ]);
    setNotes(data.notes);
    setUploads(data.uploads);
    setGraph(g);
  }

  useEffect(() => {
    void loadAll('');
  }, []);

  async function createNote(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/knowledge/notes', {
        method: 'POST',
        body: JSON.stringify({ title, category, sourceRef, content, tags: [category.toLowerCase()] }),
      });
      setTitle('');
      setSourceRef('');
      setContent('');
      setNotice('Research note saved with version 1.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');
    try {
      const text = await file.text();
      const res = await apiRequest<{ upload: { filename: string; sha256: string } }>('/api/knowledge/uploads', {
        method: 'POST',
        body: JSON.stringify({ filename: file.name, mimeType: file.type || 'text/plain', contentText: text }),
      });
      setNotice(`Uploaded ${res.upload.filename} (SHA-256: ${res.upload.sha256.slice(0, 12)}...)`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload rejected.');
    }
    e.target.value = '';
  }

  async function viewVersions(noteId: string) {
    const res = await apiRequest<{ versions: Array<{ version: number; content: string; created_at: string }> }>(`/api/knowledge/notes/${noteId}/versions`);
    setVersionsModal({ noteId, versions: res.versions });
  }

  async function deleteNote(noteId: string) {
    await apiRequest(`/api/knowledge/notes/${noteId}`, { method: 'DELETE' });
    await loadAll();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-white">Knowledge Center</h1>
          <p className="text-sm text-slate-400 mt-1">
            Versioned research notes, safe text/md/json/csv uploads, source tracking, and knowledge graph links.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 px-4 py-2 bg-[#10192e] hover:bg-[#17233d] border border-[#27395c] text-xs font-medium text-white rounded-lg cursor-pointer">
          <Upload className="w-4 h-4 text-cyan-400" />
          Upload Document (.txt/.md/.json/.csv)
          <input type="file" accept=".txt,.md,.json,.csv" onChange={(e) => void handleFileUpload(e)} className="hidden" />
        </label>
      </div>

      {error && <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg text-sm text-rose-300">{error}</div>}
      {notice && <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-lg text-sm text-cyan-200">{notice}</div>}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={createNote} className="lg:col-span-5 bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-white">New Research Note</h2>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note title"
            className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
            >
              <option>Research</option>
              <option>Governance</option>
              <option>Experiment</option>
              <option>Literature</option>
            </select>
            <input
              value={sourceRef}
              onChange={(e) => setSourceRef(e.target.value)}
              placeholder="Source / DOI / file ref"
              className="px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
            />
          </div>
          <textarea
            rows={5}
            required
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Write evidence-backed research notes (never invent citations)..."
            className="w-full px-3 py-2 bg-[#060911] border border-[#1b2842] rounded-lg text-sm text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#060911] font-semibold text-xs rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Save Note
          </button>
        </form>

        <div className="lg:col-span-7 bg-[#0b1120] border border-[#1b2842] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Knowledge Graph Snapshot</h2>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {graph.nodes.length} nodes · {graph.edges.length} edges
            </span>
          </div>
          <svg viewBox="0 0 640 240" className="w-full h-[240px] bg-[#060911] border border-[#1b2842] rounded-lg">
            {(() => {
              const positions = new Map<string, { x: number; y: number }>();
              graph.nodes.slice(0, 14).forEach((n, i) => {
                if (n.type === 'division') {
                  const idx = ['DIV-AI', 'DIV-AGI', 'DIV-ASI'].indexOf(n.id);
                  positions.set(n.id, { x: 110 + idx * 210, y: 50 });
                } else {
                  const row = Math.floor((i - 3) / 4);
                  const col = (i - 3) % 4;
                  positions.set(n.id, { x: 90 + col * 150, y: 135 + row * 68 });
                }
              });
              return (
                <>
                  {graph.edges.map((e, i) => {
                    const a = positions.get(e.from);
                    const b = positions.get(e.to);
                    if (!a || !b) return null;
                    return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#1b3a5f" strokeWidth={1.2} />;
                  })}
                  {graph.nodes.slice(0, 14).map((n) => {
                    const p = positions.get(n.id);
                    if (!p) return null;
                    const color = n.type === 'division' ? '#06b6d4' : n.type === 'experiment' ? '#3b82f6' : '#94a3b8';
                    return (
                      <g key={n.id}>
                        <rect x={p.x - 58} y={p.y - 16} width={116} height={32} rx={6} fill="#0b1120" stroke={color} strokeWidth={1} />
                        <text x={p.x} y={p.y + 4} textAnchor="middle" fill="#e2e8f0" fontSize={10} fontFamily="JetBrains Mono, monospace">
                          {n.label.slice(0, 16)}
                        </text>
                      </g>
                    );
                  })}
                </>
              );
            })()}
          </svg>
        </div>
      </div>

      {/* Notes Search & List */}
      <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1b2842] flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-white">Saved Notes ({notes.length})</h2>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                void loadAll(e.target.value);
              }}
              placeholder="Search notes..."
              className="pl-8 pr-3 py-1.5 bg-[#060911] border border-[#1b2842] rounded-lg text-xs text-white"
            />
          </div>
        </div>
        <div className="divide-y divide-[#1b2842]">
          {notes.map((n) => (
            <div key={n.id} className="p-5 flex flex-col sm:flex-row justify-between gap-4">
              <div>
                <div className="font-mono text-xs text-cyan-400">
                  {n.category} · v{n.version} {n.source_ref ? `· Source: ${n.source_ref}` : ''}
                </div>
                <h3 className="text-base font-semibold text-white mt-0.5">{n.title}</h3>
                <p className="text-sm text-slate-300 mt-1.5 leading-relaxed whitespace-pre-wrap">{n.content}</p>
              </div>
              <div className="flex items-start gap-2 shrink-0">
                <button
                  onClick={() => void viewVersions(n.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-[#10192e] border border-[#27395c] text-xs text-slate-200 rounded-lg cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  Versions
                </button>
                <button
                  onClick={() => void deleteNote(n.id)}
                  aria-label="Delete note"
                  className="p-1.5 text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {uploads.length > 0 && (
        <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-white mb-3">Uploaded Documents ({uploads.length})</h3>
          <div className="space-y-2 text-xs font-mono">
            {uploads.map((u) => (
              <div key={u.id} className="flex flex-wrap justify-between gap-2 text-slate-300 border-b border-[#1b2842] pb-2">
                <span>{u.filename} ({u.size_bytes} bytes)</span>
                <span className="text-slate-500">sha256: {u.sha256.slice(0, 16)}...</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {versionsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setVersionsModal(null)}>
          <div className="bg-[#0b1120] border border-[#1b2842] rounded-xl max-w-lg w-full p-6 space-y-3" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-display text-base font-semibold text-white">Version History</h3>
            {versionsModal.versions.map((v) => (
              <div key={v.version} className="p-3 bg-[#060911] border border-[#1b2842] rounded-lg text-xs">
                <div className="font-mono text-cyan-400 mb-1">v{v.version} · {v.created_at.slice(0, 19)}</div>
                <div className="text-slate-200 whitespace-pre-wrap">{v.content}</div>
              </div>
            ))}
            <button onClick={() => setVersionsModal(null)} className="px-4 py-2 bg-[#17233d] text-white text-xs rounded-lg cursor-pointer">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
