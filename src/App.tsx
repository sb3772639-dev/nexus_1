import { useState } from 'react';
import {
  LayoutDashboard,
  Cpu,
  Brain,
  ShieldAlert,
  ListChecks,
  FlaskConical,
  PlayCircle,
  Terminal,
  BarChart3,
  BookOpen,
  Workflow,
  Server,
  UserCircle,
  ShieldCheck,
  Activity,
  FileDown,
  LogOut,
  Menu,
  X,
  OctagonX,
} from 'lucide-react';
import { apiRequest, setSessionToken } from './api';
import { AuthScreen } from './components/AuthScreen';
import { CommandCenter } from './components/CommandCenter';
import { CapabilityRegistry } from './components/CapabilityRegistry';
import { ModelLab } from './components/ModelLab';
import { ExperimentCenter } from './components/ExperimentCenter';
import { BenchmarkCenter } from './components/BenchmarkCenter';
import { KnowledgeCenter } from './components/KnowledgeCenter';
import { AutomationCenter } from './components/AutomationCenter';
import { SystemAdminScreens } from './components/SystemAdminScreens';
import type { Division, ScreenId, User } from './types';

interface NavGroup {
  label: string;
  items: Array<{ id: ScreenId; label: string; icon: typeof LayoutDashboard }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Divisions',
    items: [
      { id: 'command', label: 'Command Center', icon: LayoutDashboard },
      { id: 'division-ai', label: 'AI Division', icon: Cpu },
      { id: 'division-agi', label: 'AGI Research', icon: Brain },
      { id: 'division-asi', label: 'ASI Safety', icon: ShieldAlert },
    ],
  },
  {
    label: 'Laboratories',
    items: [
      { id: 'registry', label: 'Capability Registry', icon: ListChecks },
      { id: 'model-lab', label: 'Model Laboratory', icon: FlaskConical },
      { id: 'research-lab', label: 'Research Laboratory', icon: Brain },
      { id: 'experiment-runner', label: 'Experiment Runner', icon: PlayCircle },
      { id: 'live-console', label: 'Live Console', icon: Terminal },
      { id: 'benchmarks', label: 'Benchmark Center', icon: BarChart3 },
    ],
  },
  {
    label: 'Knowledge & Flows',
    items: [
      { id: 'knowledge', label: 'Knowledge Center', icon: BookOpen },
      { id: 'automation', label: 'Automation Builder', icon: Workflow },
      { id: 'providers', label: 'API & Providers', icon: Server },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'profile', label: 'Account Settings', icon: UserCircle },
      { id: 'security', label: 'Security & Audit', icon: ShieldCheck },
      { id: 'diagnostics', label: 'System Health', icon: Activity },
      { id: 'reports', label: 'Reports & Export', icon: FileDown },
    ],
  },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<ScreenId>('command');
  const [targetDivision, setTargetDivision] = useState<Division | undefined>(undefined);
  const [targetCapability, setTargetCapability] = useState<string | undefined>(undefined);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stopNotice, setStopNotice] = useState('');

  if (!user) {
    return <AuthScreen onAuthenticated={(u) => setUser(u)} />;
  }

  function navigate(next: ScreenId, opts?: { division?: Division; capabilityId?: string }) {
    setScreen(next);
    setTargetDivision(opts?.division);
    setTargetCapability(opts?.capabilityId);
    setSidebarOpen(false);
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Clear local memory regardless
    }
    setSessionToken(null);
    setUser(null);
  }

  async function handleEmergencyStop() {
    try {
      const res = await apiRequest<{ cancelledExperiments: number; cancelledWorkflows: number }>(
        '/api/experiments/emergency-stop',
        { method: 'POST' }
      );
      setStopNotice(
        `Emergency stop executed: ${res.cancelledExperiments} experiment(s) and ${res.cancelledWorkflows} workflow(s) halted.`
      );
      setTimeout(() => setStopNotice(''), 5000);
    } catch (err) {
      setStopNotice(err instanceof Error ? err.message : 'Emergency stop failed.');
    }
  }

  const activeLabel =
    NAV_GROUPS.flatMap((g) => g.items).find((i) => i.id === screen)?.label || 'Command Center';

  return (
    <div className="min-h-screen bg-[#060911] text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Navigation Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-[#080d19] border-r border-[#1b2842] flex flex-col shrink-0 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 border-b border-[#1b2842] flex items-center justify-between shrink-0">
          <button
            onClick={() => navigate('command')}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap cursor-pointer"
          >
            NEXUS
          </button>
          <button
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="lg:hidden text-slate-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[11px] font-medium text-slate-500">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = screen === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#132038] text-cyan-300'
                          : 'text-slate-400 hover:text-slate-100 hover:bg-white/[0.03]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-[#1b2842] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <div className="text-xs font-medium text-white truncate">{user.displayName}</div>
            <div className="font-mono text-[11px] text-slate-500 truncate">{user.role}</div>
          </div>
          <button
            onClick={() => void handleLogout()}
            title="Sign Out"
            aria-label="Sign Out"
            className="p-2 text-slate-400 hover:text-rose-400 rounded-lg cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-[#060911]/95 backdrop-blur border-b border-[#1b2842] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="lg:hidden text-slate-300 hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-400 whitespace-nowrap truncate">
              NEXUS <span className="mx-1.5 text-slate-600">/</span>
              <span className="text-white font-medium">{activeLabel}</span>
            </div>
          </div>

          <button
            onClick={() => void handleEmergencyStop()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <OctagonX className="w-3.5 h-3.5" />
            Emergency Stop
          </button>
        </header>

        {stopNotice && (
          <div className="mx-4 sm:mx-6 mt-4 p-3 bg-amber-500/10 border border-amber-500/30 rounded-lg text-xs text-amber-200">
            {stopNotice}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {screen === 'command' && <CommandCenter onNavigate={navigate} />}
          {screen === 'division-ai' && <CommandCenter divisionFilter="AI" onNavigate={navigate} />}
          {screen === 'division-agi' && <CommandCenter divisionFilter="AGI" onNavigate={navigate} />}
          {screen === 'division-asi' && <CommandCenter divisionFilter="ASI" onNavigate={navigate} />}
          {screen === 'registry' && (
            <CapabilityRegistry initialDivision={targetDivision} onLaunchExperiment={navigate} />
          )}
          {screen === 'model-lab' && <ModelLab mode="lab" />}
          {screen === 'providers' && <ModelLab mode="providers" />}
          {screen === 'research-lab' && (
            <ExperimentCenter mode="lab" initialDivision={targetDivision} initialCapabilityId={targetCapability} />
          )}
          {screen === 'experiment-runner' && (
            <ExperimentCenter mode="runner" initialDivision={targetDivision} initialCapabilityId={targetCapability} />
          )}
          {screen === 'live-console' && <ExperimentCenter mode="console" />}
          {screen === 'benchmarks' && <BenchmarkCenter />}
          {screen === 'knowledge' && <KnowledgeCenter />}
          {screen === 'automation' && <AutomationCenter />}
          {(screen === 'profile' || screen === 'security' || screen === 'diagnostics' || screen === 'reports') && (
            <SystemAdminScreens screen={screen} user={user} onUserUpdated={setUser} />
          )}
        </main>
      </div>
    </div>
  );
}
