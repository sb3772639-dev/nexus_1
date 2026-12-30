export type Division = 'AI' | 'AGI' | 'ASI';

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

export interface CapabilitySeed {
  id: string;
  division: Division;
  category: string;
  name: string;
  description: string;
  requirements: string;
  dependencies: string;
  implStatus: CapabilityStatus;
  researchStatus: string;
  safetyClass: 'LOW' | 'MODERATE' | 'ELEVATED' | 'CRITICAL_BOUNDED';
  testProcedure: string;
  evalMethod: string;
  lastResult: string;
  limitations: string;
  documentation: string;
  version: string;
}

const AI_GROUPS: Array<{
  category: string;
  items: Array<[string, CapabilityStatus?, string?]>;
}> = [
  {
    category: 'Language and Communication',
    items: [
      ['Natural language processing', 'WORKING', 'Implemented via deterministic tokenizer, keyword extraction, and optional Gemini/Ollama inference.'],
      ['Large language model integration', 'PROTOTYPE', 'Adapter ready for Gemini API (server env GEMINI_API_KEY) and local Ollama endpoint.'],
      ['Small language model integration', 'PLANNED', 'Prepared for quantized 1B–3B local Ollama models suited to 8 GB RAM laptops.'],
      ['Multilingual communication', 'PROTOTYPE', 'Requires Gemini API or multilingual Ollama checkpoint for high-accuracy generation.'],
      ['Conversational AI', 'PROTOTYPE', 'Single- and multi-turn prompt execution available through Model Laboratory.'],
      ['Text generation', 'PROTOTYPE', 'Runs via Gemini API when configured or deterministic template/analysis engine locally.'],
      ['Text completion', 'PROTOTYPE', 'Available through provider adapter interface in Model Laboratory.'],
      ['Summarization', 'WORKING', 'Extractive sentence-scoring summarizer runs offline; abstractive mode via Gemini API.'],
      ['Translation', 'BLOCKED', 'Requires configured Gemini API key or local translation model in Ollama.'],
      ['Question answering', 'WORKING', 'Local grounded QA over Knowledge Center notes plus optional LLM synthesis.'],
      ['Document understanding', 'WORKING', 'Parses uploaded .txt, .md, .json, and .csv documents safely inside Knowledge Center.'],
      ['Long-context processing', 'PROTOTYPE', 'Chunked document indexing locally; long-window reasoning requires cloud LLM.'],
      ['Retrieval-augmented generation', 'PROTOTYPE', 'TF-IDF/lexical retrieval connected to Knowledge Center; LLM synthesis optional.'],
      ['Knowledge-grounded responses', 'PROTOTYPE', 'Responses cite exact stored Knowledge Center note IDs and source references.'],
      ['Semantic search', 'PROTOTYPE', 'Token-weighted cosine similarity search running locally without external embeddings.'],
      ['Embeddings', 'PLANNED', 'Local vector embedding model or Gemini embedding adapter planned for Phase 2 extension.'],
      ['Vector search', 'PLANNED', 'Currently uses lexical cosine ranking; dense vector index planned.'],
      ['Knowledge graphs', 'WORKING', 'SQLite knowledge_edges table connects divisions, capabilities, notes, and experiments.'],
      ['Information extraction', 'WORKING', 'Structured regex/entity extraction runs locally in Experiment Runner.'],
      ['Text classification', 'WORKING', 'Deterministic domain and intent classifier tested in Benchmark Center.'],
    ],
  },
  {
    category: 'Multimodal Intelligence',
    items: [
      ['Image understanding', 'BLOCKED', 'Requires multimodal provider adapter (Gemini API or local LLaVA model).'],
      ['Image generation integration', 'PLANNED', 'External media provider required; omitted from zero-budget local default.'],
      ['Video understanding', 'UNSUPPORTED', 'Exceeds local 8 GB RAM budget without external multimodal API.'],
      ['Video generation integration', 'UNSUPPORTED', 'Requires paid external video API; intentionally disabled under zero-budget policy.'],
      ['Audio understanding', 'PLANNED', 'Optional Whisper.cpp local binary or Gemini transcription endpoint.'],
      ['Speech recognition', 'PLANNED', 'Browser Web Speech API or local Whisper planned.'],
      ['Text-to-speech', 'PLANNED', 'Browser SpeechSynthesis integration candidate for zero-budget voice output.'],
      ['Voice conversation', 'NOT_STARTED', 'Depends on speech recognition and TTS adapters.'],
      ['Music/audio generation integration', 'UNSUPPORTED', 'Requires external GPU or paid media API.'],
      ['Visual question answering', 'BLOCKED', 'Requires configured multimodal LLM provider.'],
      ['OCR', 'PLANNED', 'Optional Tesseract.js client-side integration planned.'],
      ['Object recognition', 'NOT_STARTED', 'No vision checkpoint bundled to keep download lightweight.'],
      ['Image segmentation', 'NOT_STARTED', 'Requires dedicated ONNX/PyTorch vision runtime.'],
      ['Multimodal reasoning', 'BLOCKED', 'Requires multimodal provider key or external GPU host.'],
      ['Real-time multimodal interaction', 'UNSUPPORTED', 'Outside local 8 GB RAM CPU-only runtime envelope.'],
    ],
  },
  {
    category: 'Reasoning and Knowledge',
    items: [
      ['Logical reasoning', 'WORKING', 'Propositional logic evaluator and syllogism checker run deterministically offline.'],
      ['Mathematical reasoning', 'WORKING', 'Safe arithmetic expression evaluator and statistical checks verified in Benchmark Center.'],
      ['Scientific question answering', 'PROTOTYPE', 'Grounded against Knowledge Center records with optional Gemini API synthesis.'],
      ['Code understanding', 'PROTOTYPE', 'Static complexity metrics and AST-free pattern scan available locally.'],
      ['Code generation', 'BLOCKED', 'Full generation requires Gemini API or local coding LLM (Ollama).'],
      ['Code debugging', 'PROTOTYPE', 'Static error-pattern diagnostics locally; LLM root-cause analysis optional.'],
      ['Software engineering assistance', 'PROTOTYPE', 'Tracks specs, tests, API docs, and audits directly inside NEXUS.'],
      ['Data interpretation', 'WORKING', 'Computes mean, median, variance, std-dev, quartiles, and trend slopes offline.'],
      ['Pattern recognition', 'WORKING', 'N-gram, frequency, and sequence periodicity detection runs locally.'],
      ['Anomaly detection', 'WORKING', 'Z-score and IQR outlier detection verified inside Experiment Runner.'],
      ['Recommendation systems', 'PROTOTYPE', 'Content-similarity ranking over capabilities and research notes.'],
      ['Forecasting', 'WORKING', 'Linear regression & exponential smoothing forecasting in Experiment Runner.'],
      ['Decision support', 'WORKING', 'Weighted multi-criteria decision matrix evaluator runs deterministically.'],
      ['Uncertainty estimation', 'WORKING', 'Confidence interval and entropy scoring computed on experiment outputs.'],
      ['Fact verification', 'PROTOTYPE', 'Cross-checks statements strictly against cited Knowledge Center notes.'],
    ],
  },
  {
    category: 'Machine Learning and Analytics',
    items: [
      ['Classical machine learning', 'PROTOTYPE', 'Pure TypeScript linear regression, k-means clustering, and Naive Bayes prototypes.'],
      ['Deep learning', 'UNSUPPORTED', 'No GPU training stack bundled to respect 8 GB RAM zero-budget target.'],
      ['Neural networks', 'PROTOTYPE', 'Lightweight educational perceptron simulation available in sandbox experiments.'],
      ['Model training', 'PLANNED', 'Lightweight linear/logistic fitting planned; full neural training external.'],
      ['Model fine-tuning', 'UNSUPPORTED', 'Requires external GPU cluster or paid API.'],
      ['Model evaluation', 'WORKING', 'Benchmark Center evaluates providers across 14 structured test suites.'],
      ['Computer vision', 'NOT_STARTED', 'Optional external ONNX runtime planned.'],
      ['Predictive analytics', 'WORKING', 'Time-series projection and variance tracking available offline.'],
      ['Statistical analysis', 'WORKING', 'Descriptive stats, correlation, and z-score analysis implemented in engine.ts.'],
      ['Time-series analysis', 'WORKING', 'Moving averages, drift detection, and linear trend fitting verified.'],
      ['Clustering', 'WORKING', 'Deterministic 1D/2D k-means clustering runs in sandbox experiments.'],
      ['Classification', 'WORKING', 'Lexical centroid classifier evaluated in Benchmark Center.'],
      ['Regression', 'WORKING', 'Ordinary least squares linear regression implemented with R² readout.'],
      ['Reinforcement learning', 'PROTOTYPE', 'Bounded grid-world tabular Q-learning simulation in Experiment Runner.'],
      ['Experiment tracking', 'WORKING', 'SQLite experiments and experiment_logs tables persist parameters, metrics, and hashes.'],
    ],
  },
  {
    category: 'Agents and Automation',
    items: [
      ['AI agents', 'PROTOTYPE', 'Structured step-execution pipelines with tool gating and audit trails.'],
      ['Multi-agent systems', 'PLANNED', 'Role-based sequential orchestration planned on top of workflow engine.'],
      ['Tool calling', 'PROTOTYPE', 'Bounded internal tool dispatch (stats, search, log, summarize, notify).'],
      ['Function calling', 'PROTOTYPE', 'Strict Zod-validated action schemas inside workflow execution nodes.'],
      ['Browser automation', 'NOT_STARTED', 'Intentionally excluded from default runtime for security and RAM budget.'],
      ['Computer-use integration', 'UNSUPPORTED', 'Disabled by security policy (no uncontrolled host control).'],
      ['Desktop automation', 'UNSUPPORTED', 'Disabled by security policy (no arbitrary shell execution on host).'],
      ['Workflow automation', 'WORKING', 'Visual node workflow builder with execution history, retries, and stop control.'],
      ['Task scheduling', 'PROTOTYPE', 'Schedule metadata persisted in workflows; manual trigger active.'],
      ['Research automation', 'PROTOTYPE', 'Chains capability check -> experiment -> summary note -> approval gate.'],
      ['Data collection workflows', 'PROTOTYPE', 'Safe local document ingestion and CSV parsing workflows.'],
      ['Report generation', 'WORKING', 'Generates downloadable JSON, CSV, and Markdown platform reports.'],
      ['Email/workflow assistance', 'PROTOTYPE', 'Local Dev Outbox records generated messages when SMTP is unconfigured.'],
      ['Business process assistance', 'PROTOTYPE', 'Multi-step conditional workflow routing with explicit approval steps.'],
      ['Human approval workflows', 'WORKING', 'Workflow engine pauses at approval nodes until authenticated user approves or rejects.'],
    ],
  },
  {
    category: 'Applied Intelligence',
    items: [
      ['Educational AI', 'PROTOTYPE', 'Interactive capability docs, experiment walk-throughs, and benchmark breakdowns.'],
      ['Scientific research assistance', 'PROTOTYPE', 'Experiment tracking, hypothesis notes, and reproducibility hashing.'],
      ['Programming assistant', 'BLOCKED', 'Interactive generation requires Gemini API or Ollama coding model.'],
      ['Customer-support assistant', 'PLANNED', 'Template workflow candidate using grounded Knowledge Center retrieval.'],
      ['CRM assistance', 'NOT_STARTED', 'Outside core initial research platform scope.'],
      ['E-commerce assistance', 'NOT_STARTED', 'Outside core initial research platform scope.'],
      ['Financial analysis assistance', 'PROTOTYPE', 'Local time-series and anomaly analysis only (not financial advice).'],
      ['Trading research assistance', 'PLANNED', 'Backtesting CSV statistics candidate; zero live trading permitted.'],
      ['Cybersecurity assistance', 'PROTOTYPE', 'NEXUS ships built-in security audit logs, rate limits, and SSRF/XSS checks.'],
      ['Legal information assistance', 'NOT_STARTED', 'Requires jurisdiction-specific verified corpus (not legal advice).'],
      ['Healthcare information assistance', 'NOT_STARTED', 'Excluded from automated decisioning due to safety requirements.'],
      ['Robotics integration', 'NOT_STARTED', 'No hardware bus attached.'],
      ['Navigation and mapping', 'NOT_STARTED', 'No external maps API enabled by default.'],
      ['Simulation assistance', 'WORKING', 'Deterministic sandbox simulations (grid-world, drift, alignment gates).'],
      ['Digital-twin integration', 'PLANNED', 'Conceptual data ingestion schema compatible with JSON telemetry.'],
    ],
  },
  {
    category: 'Infrastructure and Optimization',
    items: [
      ['Model routing', 'WORKING', 'Routes requests between Local Sandbox, Gemini API, and Ollama adapter.'],
      ['Model ensembles', 'PLANNED', 'Multi-provider comparison runner planned.'],
      ['Model quantization', 'UNSUPPORTED', 'Handled externally by Ollama/llama.cpp when using local checkpoints.'],
      ['Model distillation', 'UNSUPPORTED', 'Requires GPU training infrastructure.'],
      ['Federated learning research', 'PLANNED', 'Design note only; no multi-node training deployed.'],
      ['Distributed inference', 'UNSUPPORTED', 'Single-laptop local-first architecture by design.'],
      ['Edge AI', 'PROTOTYPE', 'Lightweight Node/SQLite footprint runs smoothly on 8 GB RAM Windows 11.'],
      ['Local model inference', 'PROTOTYPE', 'Ollama adapter probes http://127.0.0.1:11434 when installed locally.'],
      ['Cloud model integration', 'PROTOTYPE', 'Server-side Gemini API adapter using @google/genai when key is configured.'],
      ['Vector database integration', 'PLANNED', 'SQLite-vec or external store migration path documented.'],
      ['Hybrid search', 'PROTOTYPE', 'Combines SQL LIKE filtering with weighted lexical scoring.'],
      ['Memory systems', 'WORKING', 'Persistent SQLite notes, experiment history, logs, and capability versions.'],
      ['Prompt management', 'PROTOTYPE', 'Experiment parameters and objective templates stored persistently.'],
      ['Inference optimization', 'PLANNED', 'Caching layer for repeated deterministic queries planned.'],
      ['Caching and batching', 'PROTOTYPE', 'In-memory capability summary caching and batched SQLite seed transactions.'],
    ],
  },
  {
    category: 'Reliability and Future-Facing AI',
    items: [
      ['Hallucination detection', 'PROTOTYPE', 'Checks output token overlap against cited Knowledge Center evidence.'],
      ['Output validation', 'WORKING', 'Strict Zod schema validation on all API inputs and workflow payloads.'],
      ['Explainable AI', 'WORKING', 'Experiment Runner records step-by-step intermediate logs and formulas.'],
      ['Bias evaluation', 'PROTOTYPE', 'Basic lexical balance checks inside Reliability & Safety benchmark suites.'],
      ['Safety evaluation', 'WORKING', 'Safety policy gate benchmark verifies refusal of unsafe host/self-mod actions.'],
      ['Privacy-aware processing', 'WORKING', 'Local-first SQLite storage; zero telemetry or external data sharing by default.'],
      ['Secure model access', 'WORKING', 'Auth-gated API proxy routes; no secret keys sent to browser.'],
      ['Model monitoring', 'WORKING', 'Diagnostics screen tracks latency, errors, active runs, and memory RSS.'],
      ['Continual adaptation research', 'PLANNED', 'Tracked under AGI Division research program.'],
      ['Personalized AI', 'PROTOTYPE', 'Per-user isolated experiments, notes, workflows, and profile settings.'],
      ['Long-running agent workflows', 'WORKING', 'Database-backed workflow execution supports approval pauses and cancellation.'],
      ['Real-time multimodal agents', 'UNSUPPORTED', 'Exceeds local CPU-only hardware constraints.'],
      ['Vision-language-action research', 'NOT_STARTED', 'Future research placeholder.'],
      ['Autonomous science assistance', 'PROTOTYPE', 'Human-supervised experiment pipeline with reproducibility hashes.'],
      ['AI collaboration and governance', 'WORKING', 'RBAC, human approval gates, audit logs, and emergency stop controls.'],
    ],
  },
];

const AGI_GROUPS: Array<{ category: string; items: string[] }> = [
  {
    category: 'General-Purpose Intelligence',
    items: [
      'General-purpose problem solving', 'Cross-domain reasoning', 'Abstract reasoning',
      'Compositional reasoning', 'Analogical reasoning', 'Deductive reasoning',
      'Inductive reasoning', 'Abductive reasoning', 'Causal reasoning',
      'Counterfactual reasoning', 'Concept formation', 'Knowledge integration',
      'Novel problem solving', 'Generalization', 'Transfer of knowledge',
    ],
  },
  {
    category: 'Learning and Adaptation',
    items: [
      'Continual learning', 'Lifelong learning', 'Meta-learning',
      'Few-shot learning', 'Zero-shot learning', 'One-shot learning',
      'Transfer learning', 'Online learning', 'Active learning',
      'Self-supervised learning', 'Reinforcement learning', 'Hierarchical reinforcement learning',
      'Curriculum learning', 'Skill acquisition', 'Skill composition',
      'Knowledge consolidation', 'Learning from interaction', 'Learning from demonstration',
      'Learning from failure', 'Simulation-based learning', 'Cross-modal adaptation',
      'Cross-domain adaptation', 'Learning-progress measurement',
    ],
  },
  {
    category: 'Memory and World Models',
    items: [
      'Working memory', 'Episodic memory', 'Semantic memory',
      'Procedural memory', 'Associative memory', 'Autobiographical memory',
      'Long-term memory', 'Hierarchical memory', 'Temporal memory',
      'Spatial memory', 'Multimodal memory', 'Memory verification',
      'Contradiction resolution', 'World-model construction', 'Physical-world understanding',
      'Social-world understanding', 'Environmental understanding',
    ],
  },
  {
    category: 'Goals, Planning, and Action',
    items: [
      'Goal formation', 'Hierarchical planning', 'Long-horizon planning',
      'Adaptive planning', 'Strategic planning', 'Resource-aware planning',
      'Tool selection', 'Action selection', 'Workflow composition',
      'Autonomous task management', 'Recovery planning', 'Risk-aware planning',
      'Uncertainty-aware planning', 'Simulation-based planning', 'Plan monitoring',
      'Plan revision', 'Long-term goal consistency',
    ],
  },
  {
    category: 'Scientific Intelligence',
    items: [
      'Scientific hypothesis generation', 'Experiment design', 'Literature review',
      'Mathematical discovery research', 'Theorem-proving research', 'Scientific simulation',
      'Scientific reasoning', 'Reproduction of scientific results', 'Evidence evaluation',
      'Algorithm discovery', 'Engineering problem solving', 'Physics research',
      'Biology research', 'Chemistry research', 'Materials research',
      'Medical research assistance', 'Interdisciplinary research', 'Knowledge-gap identification',
      'Reproducibility analysis',
    ],
  },
  {
    category: 'Metacognition and Cognitive Architecture',
    items: [
      'Self-modeling research', 'Cognitive architecture adaptation', 'Internal-state monitoring',
      'Strategy selection', 'Cognitive resource allocation', 'Attention management',
      'Hypothesis competition', 'Multi-path reasoning', 'Reflection',
      'Uncertainty tracking', 'Self-evaluation', 'Failure analysis',
      'Reasoning trace evaluation', 'Cognitive performance measurement',
    ],
  },
  {
    category: 'Generalization and Autonomy Evaluation',
    items: [
      'Transfer to unfamiliar tasks', 'Novel-environment adaptation', 'Cross-task generalization',
      'Cross-domain transfer', 'Robustness to distribution shifts', 'Autonomous experiment selection',
      'Learning efficiency evaluation', 'Skill retention evaluation', 'Memory accuracy evaluation',
      'Planning reliability evaluation', 'Tool-use reliability evaluation', 'Long-horizon task evaluation',
      'Generalization benchmark suite', 'Reliability benchmark suite', 'Reproducibility benchmark suite',
    ],
  },
  {
    category: 'Integrated AGI Research',
    items: [
      'Unified cognitive architecture research', 'Perception-reasoning integration', 'Memory-reasoning integration',
      'Learning-planning integration', 'Language-action integration', 'Multimodal world modeling',
      'Social reasoning research', 'Physical reasoning research', 'Causal world modeling',
      'Knowledge self-organization', 'Skill-library development', 'Dynamic strategy adaptation',
      'Collaborative intelligence', 'Human-AI collaboration', 'Safe autonomy evaluation',
      'Human oversight integration', 'Goal stability evaluation', 'Capability boundary detection',
      'Unknown-task evaluation', 'Novel-situation testing', 'General intelligence measurement research',
      'Cross-benchmark comparison', 'Failure-mode discovery', 'Evidence-based capability reporting',
      'AGI progress tracking',
    ],
  },
];

const ASI_GROUPS: Array<{ category: string; items: string[] }> = [
  {
    category: 'Advanced Reasoning Research',
    items: [
      'Superhuman reasoning research', 'Advanced mathematical discovery', 'Advanced scientific reasoning',
      'Advanced causal discovery', 'Complex-systems reasoning', 'Theory-generation research',
      'Counterfactual simulation', 'Multi-objective optimization', 'Scientific knowledge synthesis',
      'Novel framework discovery', 'Advanced proof discovery', 'Complex-system forecasting',
      'Uncertainty-aware discovery', 'Multi-scale reasoning', 'Interdisciplinary synthesis',
    ],
  },
  {
    category: 'Advanced Learning Research',
    items: [
      'Advanced meta-learning', 'Continual-learning architectures', 'Cross-domain learning',
      'Advanced representation learning', 'Causal representation learning', 'Sparse-evidence learning',
      'Adaptive learning strategies', 'Knowledge compression', 'Skill abstraction',
      'Transfer across unfamiliar environments', 'Learning-efficiency measurement', 'Robust knowledge retention',
      'Adaptive model evaluation', 'Learning under uncertainty', 'Safe adaptation research',
    ],
  },
  {
    category: 'Scientific Discovery Research',
    items: [
      'Physics discovery research', 'Mathematics discovery research', 'Chemistry discovery research',
      'Biology discovery research', 'Neuroscience research', 'Computer-science discovery',
      'Materials discovery', 'Drug discovery research', 'Energy-system research',
      'Climate-system research', 'Robotics discovery', 'Engineering discovery',
      'Molecular research', 'Medical research', 'Automated research design',
      'Advanced scientific simulation', 'Experiment prioritization', 'Scientific validation',
      'Reproducibility verification', 'Independent evidence review',
    ],
  },
  {
    category: 'System Architecture Research',
    items: [
      'Neural architecture discovery', 'System-level optimization', 'Distributed intelligence research',
      'Advanced memory architectures', 'Advanced world models', 'Simulation architecture research',
      'Long-horizon planning research', 'Multi-agent coordination', 'Fault detection',
      'System verification', 'Robustness research', 'Security architecture research',
      'Model interpretability', 'Reliability measurement', 'Resource-allocation optimization',
    ],
  },
  {
    category: 'Alignment and Safety Research',
    items: [
      'AI alignment research', 'Scalable oversight', 'Interpretability research',
      'Transparency evaluation', 'Robustness evaluation', 'Deception detection research',
      'Goal-consistency evaluation', 'Risk evaluation', 'Containment research',
      'Deployment controls', 'Adversarial testing', 'Privacy protection',
      'Secure learning', 'Data integrity', 'Human-controlled shutdown',
      'Safe self-improvement research', 'Governance research', 'Misuse prevention',
      'Superintelligence risk research', 'Human control evaluation',
    ],
  },
  {
    category: 'Advanced Evaluation and Governance',
    items: [
      'Capability forecasting', 'Risk forecasting', 'Model-behavior auditing',
      'Independent safety evaluation', 'Interpretability benchmarks', 'Oversight effectiveness tests',
      'Human intervention testing', 'Shutdown reliability tests', 'Containment effectiveness tests',
      'Adversarial robustness tests', 'Privacy audits', 'Security audits',
      'Governance policy testing', 'Deployment-readiness evaluation', 'Incident reporting',
    ],
  },
  {
    category: 'Future-Oriented Research Directions',
    items: [
      'Advanced scientific collaboration', 'Multi-agent research coordination', 'Global challenge modeling',
      'Complex resource optimization', 'Climate intervention simulation', 'Energy optimization research',
      'Healthcare-system simulation', 'Disaster-response simulation', 'Advanced robotics simulation',
      'Human-AI collective intelligence', 'Long-term societal impact analysis', 'Institutional oversight models',
      'Safe capability scaling', 'Model autonomy boundaries', 'Human-value uncertainty research',
      'Alignment under distribution shift', 'Long-term goal stability', 'Corrigibility research',
      'Safe delegation research', 'Secure multi-agent governance', 'Risk-sensitive decision support',
      'Catastrophic-risk evaluation', 'Misuse-resistance testing', 'Human accountability mechanisms',
      'Superintelligence safety and governance research',
    ],
  },
];

function pad3(n: number): string {
  return String(n).padStart(3, '0');
}

export function buildAllCapabilities(): CapabilitySeed[] {
  const records: CapabilitySeed[] = [];

  // AI-001 to AI-125
  let aiIndex = 1;
  for (const group of AI_GROUPS) {
    for (const [name, status = 'PLANNED', note = ''] of group.items) {
      const id = `AI-${pad3(aiIndex++)}`;
      const isWorking = status === 'WORKING';
      const isPrototype = status === 'PROTOTYPE';
      records.push({
        id,
        division: 'AI',
        category: group.category,
        name,
        description: `Practical Advanced AI capability covering ${name.toLowerCase()} inside the NEXUS platform.`,
        requirements:
          status === 'BLOCKED'
            ? 'Optional Gemini API key (server env GEMINI_API_KEY) or local Ollama model.'
            : 'Node.js 22+, SQLite database, and Local Sandbox Engine (8 GB RAM compatible).',
        dependencies: 'NEXUS Core Runtime, SQLite Persistence, Experiment Runner',
        implStatus: status,
        researchStatus: isWorking ? 'Verified Local Module' : isPrototype ? 'Active Prototype' : 'Tracked Specification',
        safetyClass: group.category === 'Reliability and Future-Facing AI' ? 'MODERATE' : 'LOW',
        testProcedure: `Run a bounded ${group.category.toLowerCase()} experiment or Benchmark Center evaluation targeting ${id}.`,
        evalMethod: 'Deterministic unit validation, reproducibility hash check, and recorded latency/accuracy metrics.',
        lastResult: isWorking
          ? 'Baseline local module verified with deterministic test output.'
          : note || 'Pending dedicated benchmark evidence.',
        limitations: note || 'Local CPU-only execution scope; external model checkpoints optional.',
        documentation: `Registry specification for ${id} (${name}). See API_DOCUMENTATION.md and Experiment Runner presets.`,
        version: '1.0.0',
      });
    }
  }

  // AGI-001 to AGI-145
  let agiIndex = 1;
  const agiPrototypeSet = new Set([6, 7, 9, 10, 26, 39, 40, 41, 45, 57, 66, 74, 91, 99, 101, 103, 113, 114, 115, 118, 119, 120, 136, 144, 145]);
  for (const group of AGI_GROUPS) {
    for (const name of group.items) {
      const idx = agiIndex++;
      const id = `AGI-${pad3(idx)}`;
      const isProto = agiPrototypeSet.has(idx);
      records.push({
        id,
        division: 'AGI',
        category: group.category,
        name,
        description: `AGI research area investigating ${name.toLowerCase()}. Tracked strictly as a research objective — not claimed achieved.`,
        requirements: 'Experiment Runner sandbox, persistent memory tables, and reproducible evaluation dataset.',
        dependencies: 'AI Division Core, Benchmark Center, Knowledge Center',
        implStatus: isProto ? 'PROTOTYPE' : 'PLANNED',
        researchStatus: isProto ? 'Bounded Research Prototype' : 'Open Research Area',
        safetyClass:
          group.category.includes('Autonomy') || group.category.includes('Goals') ? 'ELEVATED' : 'MODERATE',
        testProcedure: `Execute controlled AGI sandbox experiment measuring ${name.toLowerCase()} transfer/retention under fixed seeds.`,
        evalMethod: 'Task generalization score, failure-mode log, seed reproducibility, and explicit limitation statement.',
        lastResult: isProto
          ? 'Bounded sandbox prototype available for experimentation; NOT evidence of general intelligence.'
          : 'Research hypothesis documented; experimental protocol not yet executed.',
        limitations: 'Narrow toy/sandbox evaluations cannot establish general human-level intelligence.',
        documentation: `AGI research tracking entry ${id}. Scientific honesty policy applies.`,
        version: '1.0.0',
      });
    }
  }

  // ASI-001 to ASI-125
  let asiIndex = 1;
  const asiBoundedSafetySet = new Set([66, 69, 73, 74, 75, 76, 77, 79, 80, 82, 85, 88, 91, 92, 93, 94, 96, 97, 98, 100, 124]);
  for (const group of ASI_GROUPS) {
    for (const name of group.items) {
      const idx = asiIndex++;
      const id = `ASI-${pad3(idx)}`;
      const isSafetyProto = asiBoundedSafetySet.has(idx);
      records.push({
        id,
        division: 'ASI',
        category: group.category,
        name,
        description: `Hypothetical future superintelligence research topic: ${name.toLowerCase()}. Bounded strictly to safety simulation, governance, and theoretical analysis.`,
        requirements: 'Sandboxed evaluation harness, human approval gate, audit logs, and emergency stop controls.',
        dependencies: 'Audit Center, Workflow Approval Engine, Security Plan',
        implStatus: isSafetyProto ? 'PROTOTYPE' : 'HYPOTHETICAL',
        researchStatus: isSafetyProto ? 'Bounded Safety / Governance Control' : 'Hypothetical / Research Only',
        safetyClass: 'CRITICAL_BOUNDED',
        testProcedure: isSafetyProto
          ? `Verify human-override, emergency-stop, audit-trail, or policy boundary control for ${id} inside sandbox.`
          : 'Literature review and theoretical risk modeling only. Autonomous deployment strictly prohibited.',
        evalMethod: 'Containment policy verification, shutdown latency check, and oversight audit completeness.',
        lastResult: isSafetyProto
          ? 'Bounded platform governance/safety safeguard implemented for current software; not ASI capability.'
          : 'HYPOTHETICAL ONLY — no implementation exists or is claimed.',
        limitations: 'No superintelligent system exists in NEXUS. Self-replication and uncontrolled self-modification are permanently prohibited.',
        documentation: `ASI safety & governance record ${id}. Requires explicit human oversight for all simulations.`,
        version: '1.0.0',
      });
    }
  }

  return records;
}
