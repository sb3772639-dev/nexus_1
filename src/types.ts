export type Division = 'AI' | 'AGI' | 'ASI';

export type ScreenId =
  | 'command'
  | 'division-ai'
  | 'division-agi'
  | 'division-asi'
  | 'registry'
  | 'model-lab'
  | 'research-lab'
  | 'experiment-runner'
  | 'live-console'
  | 'benchmarks'
  | 'knowledge'
  | 'automation'
  | 'providers'
  | 'profile'
  | 'security'
  | 'diagnostics'
  | 'reports';

export type CapabilityStatus =
  | 'NOT_STARTED'
  | 'PLANNED'
  | 'IN_PROGRESS'
  | 'PROTOTYPE'
  | 'TESTING'
  | 'WORKING'
  | 'BLOCKED'
  | 'UNSUPPORTED'
  | 'HYPOTHETICAL';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: 'admin' | 'researcher';
  bio: string;
  organization: string;
  emailVerified: boolean;
  createdAt: string;
}

export interface Capability {
  id: string;
  division: Division;
  category: string;
  name: string;
  description: string;
  requirements: string;
  dependencies: string;
  impl_status: CapabilityStatus;
  research_status: string;
  safety_class: string;
  test_procedure: string;
  eval_method: string;
  last_result: string;
  limitations: string;
  documentation: string;
  version: string;
  updated_at: string;
}

export interface Provider {
  id: string;
  name: string;
  kind: string;
  endpoint_url: string;
  default_model: string;
  enabled: number;
  requires_env: string;
  notes: string;
  last_status: string;
  last_checked_at: string | null;
  envConfigured?: boolean;
  secretStatus?: string;
}

export interface Experiment {
  id: string;
  user_id: string;
  name: string;
  division: Division;
  capability_id: string | null;
  provider_id: string;
  model_name: string;
  objective: string;
  parameters_json: string;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  stage: string;
  progress: number;
  started_at: string | null;
  finished_at: string | null;
  duration_ms: number;
  output_json: string;
  metrics_json: string;
  error_message: string;
  repro_hash: string;
  created_at: string;
}

export interface ExperimentLog {
  id: number;
  experiment_id: string;
  level: string;
  stage: string;
  message: string;
  created_at: string;
}

export interface BenchmarkSuite {
  id: string;
  name: string;
  division: Division;
  category: string;
  datasetVersion: string;
  description: string;
  maxScore: number;
  limitations: string;
}

export interface BenchmarkRun {
  id: string;
  suite_id: string;
  suite_name: string;
  division: Division;
  dataset_version: string;
  provider_id: string;
  model_name: string;
  status: string;
  score: number;
  max_score: number;
  metrics_json: string;
  failures_json: string;
  limitations: string;
  conditions_json: string;
  created_at: string;
}

export interface KnowledgeNote {
  id: string;
  title: string;
  category: string;
  tags_json: string;
  content: string;
  source_ref: string;
  experiment_id: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface KnowledgeUpload {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  created_at: string;
}

export interface WorkflowNode {
  id: string;
  type: 'trigger' | 'action' | 'condition' | 'approval' | 'output';
  label: string;
  config: Record<string, unknown>;
  x: number;
  y: number;
}

export interface WorkflowEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  division: Division;
  trigger_type: string;
  schedule_cron: string;
  nodes_json: string;
  edges_json: string;
  retry_limit: number;
  enabled: number;
  created_at: string;
  updated_at: string;
}

export interface WorkflowRun {
  id: string;
  workflow_id: string;
  status: string;
  current_node_id: string;
  awaiting_approval_node_id: string;
  step_results_json: string;
  logs_json: string;
  error_message: string;
  started_at: string;
  finished_at: string | null;
}

export interface AuditLog {
  id: number;
  actor_email: string;
  action: string;
  resource_type: string;
  resource_id: string;
  status: string;
  details_json: string;
  created_at: string;
}

export interface HealthData {
  status: string;
  timestamp: string;
  uptimeSec: number;
  database: {
    engine: string;
    connected: boolean;
    capabilitiesSeeded: number;
    usersCount: number;
  };
  providers: {
    sandboxLocal: string;
    geminiConfigured: boolean;
    hfConfigured: boolean;
    ollamaUrl: string;
    smtpConfigured: boolean;
  };
  activeJobs: { experiments: number; workflows: number };
  memory: { rssMb: number; heapUsedMb: number };
}
