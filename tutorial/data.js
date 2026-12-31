/* Microsoft Agent Framework Field Manual — course metadata, labs, and source library. */
window.COURSE_META = {
  title: "Microsoft Agent Framework",
  kicker: "Four-week interactive field manual",
  subtitle:
    "Build agents, multi-agent workflows, and production integrations with Microsoft Agent Framework — and understand the protocols, platform, and predecessor technologies around it.",
  researchDate: "December 31, 2026",
  versionNote:
    "Researched against Microsoft Agent Framework 1.0 (GA April 2026), current Microsoft Learn documentation, GitHub samples, and protocol specifications. Features marked preview/experimental are labeled as such in the lessons.",
  totalWeeks: 4,
  lessonsPerWeek: 5,
  quickFacts: [
    { value: "1.0", label: "GA for Python and .NET (April 2026)" },
    { value: "3", label: "SDKs: Python, .NET, Go (Go is public preview)" },
    { value: "4", label: "Core pillars: Agents, Harness, Workflows, Integrations" },
    { value: "5", label: "Built-in orchestration patterns" }
  ],
  howItWorks: [
    {
      title: "Read the field note",
      body: "Each lesson gives you the mental model, the current API shape, and the production tradeoff — not just a hello-world."
    },
    {
      title: "Run the lab",
      body: "Check off hands-on steps in your own environment. Labs use Python-first Agent Framework code with .NET translations where they matter."
    },
    {
      title: "Pass the checkpoint",
      body: "Answer the lesson questions correctly to complete it. Progress, lab checks, and exam scores stay in your browser."
    }
  ],
  pillars: [
    {
      name: "Agents",
      tag: "The unit of reasoning",
      body: "An agent combines a model client, instructions, tools, middleware, context providers, and session state behind one run interface."
    },
    {
      name: "Harness Agent",
      tag: "Batteries-included runtime",
      body: "An opinionated agent with planning, todos, compaction, file memory and access, approvals, skills, search, and telemetry for long tasks."
    },
    {
      name: "Workflows",
      tag: "Explicit control flow",
      body: "Graph or functional workflows connect agents and code through typed executors, edges, state, checkpoints, and human input."
    },
    {
      name: "Integrations",
      tag: "The ecosystem",
      body: "Model providers, hosted services, MCP, A2A, AG-UI, vector stores, evaluation, UI, and hosting adapters."
    }
  ]
};

window.RESOURCES = [
  {
    group: "Start here",
    items: [
      { label: "Agent Framework overview", url: "https://learn.microsoft.com/en-us/agent-framework/overview/" },
      { label: "Get started: step-by-step tutorial", url: "https://learn.microsoft.com/en-us/agent-framework/get-started/" },
      { label: "Agent Framework concepts", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/" },
      { label: "GitHub: microsoft/agent-framework", url: "https://github.com/microsoft/agent-framework" },
      { label: "GitHub: Python get-started samples", url: "https://github.com/microsoft/agent-framework/tree/main/python/samples/01-get-started" },
      { label: "GitHub: Agent Framework samples", url: "https://github.com/microsoft/Agent-Framework-Samples" }
    ]
  },
  {
    group: "Agents, tools, memory",
    items: [
      { label: "Agent concepts", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/agents/" },
      { label: "Running agents (streaming, responses, options)", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/agents/running-agents" },
      { label: "Tools overview and provider support matrix", url: "https://learn.microsoft.com/en-us/agent-framework/agents/tools/" },
      { label: "Function tools", url: "https://learn.microsoft.com/en-us/agent-framework/agents/tools/function-tools" },
      { label: "Tool approval and human-in-the-loop", url: "https://learn.microsoft.com/en-us/agent-framework/agents/tools/tool-approval" },
      { label: "Hosted MCP tools", url: "https://learn.microsoft.com/en-us/agent-framework/agents/tools/hosted-mcp-tools" },
      { label: "Sessions", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/agents/conversations/session" },
      { label: "RAG and context providers", url: "https://learn.microsoft.com/en-us/agent-framework/agents/rag" },
      { label: "Agent middleware", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/agents/middleware/" },
      { label: "Agent safety", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/agents/safety" }
    ]
  },
  {
    group: "Harness, skills, observability, evaluation",
    items: [
      { label: "Agent Harness concept", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/harness" },
      { label: "Get started with Agent Harness", url: "https://learn.microsoft.com/en-us/agent-framework/get-started/harness" },
      { label: "Agent Skills", url: "https://learn.microsoft.com/en-us/agent-framework/agents/skills" },
      { label: "Observability with OpenTelemetry", url: "https://learn.microsoft.com/en-us/agent-framework/agents/observability" },
      { label: "Evaluation framework", url: "https://learn.microsoft.com/en-us/agent-framework/agents/evaluation" },
      { label: "DevUI", url: "https://learn.microsoft.com/en-us/agent-framework/integrations/by-component/ui/devui/" },
      { label: "OpenTelemetry GenAI semantic conventions", url: "https://github.com/open-telemetry/semantic-conventions-genai" }
    ]
  },
  {
    group: "Workflows and orchestration",
    items: [
      { label: "Workflow concepts", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/workflows/" },
      { label: "Workflow capabilities", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/" },
      { label: "Orchestration patterns overview", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/" },
      { label: "Sequential orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/sequential" },
      { label: "Concurrent orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/concurrent" },
      { label: "Handoff orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/handoff" },
      { label: "Group chat orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/group-chat" },
      { label: "Magentic orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/magentic" },
      { label: "Checkpoints and resuming", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/checkpoints" },
      { label: "Human-in-the-loop", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop" }
    ]
  },
  {
    group: "Hosting and protocols",
    items: [
      { label: "Hosting applications: choose a model", url: "https://learn.microsoft.com/en-us/agent-framework/hosting/" },
      { label: "Foundry Hosted Agents (Agent Framework integration)", url: "https://learn.microsoft.com/en-us/agent-framework/hosting/foundry-hosted-agent" },
      { label: "Self-hosting Agent Framework applications", url: "https://learn.microsoft.com/en-us/agent-framework/hosting/self-hosting/" },
      { label: "Host agents with A2A", url: "https://learn.microsoft.com/en-us/agent-framework/hosting/self-hosting/a2a/server" },
      { label: "Connect to a remote A2A agent", url: "https://learn.microsoft.com/en-us/agent-framework/integrations/by-component/agent-services/a2a" },
      { label: "AG-UI integration", url: "https://learn.microsoft.com/en-us/agent-framework/integrations/by-component/ui/ag-ui/" },
      { label: "Model Context Protocol specification (2026-07-28)", url: "https://modelcontextprotocol.io/specification/2026-07-28" },
      { label: "MCP architecture overview", url: "https://modelcontextprotocol.io/docs/2026-07-28/learn/architecture" },
      { label: "A2A Protocol specification (v1.0)", url: "https://a2a-protocol.org/latest/specification/" },
      { label: "A2A and MCP: complementary protocols", url: "https://a2a-protocol.org/latest/topics/a2a-and-mcp/" },
      { label: "AG-UI 1.0 specification", url: "https://docs.ag-ui.com/spec/1.0" }
    ]
  },
  {
    group: "Microsoft Foundry and platform",
    items: [
      { label: "Microsoft Foundry Agent Service overview", url: "https://learn.microsoft.com/en-us/azure/foundry/agents/overview" },
      { label: "Hosted agents in Foundry Agent Service", url: "https://learn.microsoft.com/en-us/azure/foundry/agents/concepts/hosted-agents" },
      { label: "Microsoft.Extensions.AI libraries", url: "https://learn.microsoft.com/en-us/dotnet/ai/microsoft-extensions-ai" },
      { label: "IChatClient interface", url: "https://learn.microsoft.com/en-us/dotnet/ai/ichatclient" }
    ]
  },
  {
    group: "Lineage, release notes, migration",
    items: [
      { label: "Announcing Agent Framework 1.0", url: "https://devblogs.microsoft.com/agent-framework/microsoft-agent-framework-version-1-0/" },
      { label: "Agent Framework at BUILD 2026", url: "https://devblogs.microsoft.com/agent-framework/microsoft-agent-framework-at-build-2026-announce/" },
      { label: "Semantic Kernel and Agent Framework", url: "https://devblogs.microsoft.com/agent-framework/semantic-kernel-and-microsoft-agent-framework/" },
      { label: "AutoGen update: converging on Agent Framework", url: "https://github.com/microsoft/autogen/discussions/7066" },
      { label: "Migrate from Semantic Kernel", url: "https://learn.microsoft.com/en-us/agent-framework/migration-guide/from-semantic-kernel/" },
      { label: "Migrate from AutoGen", url: "https://learn.microsoft.com/en-us/agent-framework/migration-guide/from-autogen/" }
    ]
  }
];

/* Interactive lab data */
window.LAB_DATA = {
  agentLoop: {
    user: "Where is order ORD-1042? If it is late, refund the shipping fee.",
    system: "You are a support agent. Use tools for order facts. Never promise a refund without approval.",
    tools: [
      { name: "get_order_status", mode: "auto", description: "Read order status and delivery estimate." },
      { name: "issue_refund", mode: "approval_required", description: "Refund a fee to the customer's original payment method." }
    ],
    steps: [
      {
        phase: "Input",
        title: "User request enters the run",
        body: "The agent receives the message plus the session's history and injected profile context. The request mentions both a read (status) and a consequential action (refund).",
        trace: "session: loaded · history: 4 messages · input: 1 user message"
      },
      {
        phase: "Model turn 1",
        title: "Model chooses a tool",
        body: "The model cannot know the order status by itself. It emits a function call: get_order_status(order_id=\"ORD-1042\"). Arguments are model-generated and must be treated as untrusted.",
        trace: "tool_call → get_order_status({ order_id: \"ORD-1042\" })"
      },
      {
        phase: "Policy + execution",
        title: "Framework validates and runs the read-only tool",
        body: "Agent Framework validates the arguments against the tool schema, runs function middleware, sees approval_mode=never_require, executes the tool, and returns the result to the model.",
        trace: "validated ✓ · approval: not required · result: { status: \"shipped\", eta: \"Dec 30\", late: true, refund_eligible: true }"
      },
      {
        phase: "Model turn 2",
        title: "Model proposes a consequential action",
        body: "The model sees that the order is late and the request authorizes a refund conditionally. It requests issue_refund(order_id=\"ORD-1042\", amount=12.00).",
        trace: "tool_call → issue_refund({ order_id: \"ORD-1042\", amount: 12.00 })"
      },
      {
        phase: "Human gate",
        title: "Approval required — run pauses",
        body: "Because issue_refund is declared approval_mode=always_require, the framework does not execute it. It returns a user-input request bound to this session. The caller must show the tool name and arguments to a human.",
        trace: "pending approval · request bound to session · no side effect yet",
        approval: true
      },
      {
        phase: "Resume",
        title: "Approval decision is returned",
        body: "The approval response is sent back with the same session. Approval is bound to the pending request; a fabricated or replayed response is ignored. If approved, the tool executes; if rejected, the model is told the action was denied.",
        trace: "decision → resumed run → model receives tool result or denial"
      },
      {
        phase: "Final",
        title: "Model produces the answer and the session records the turn",
        body: "The final response includes order status, refund outcome, and the delivery estimate. The session now holds the new messages and any provider state needed for the next turn.",
        trace: "assistant message · session persisted · trace span exported"
      }
    ]
  },

  workflowScenarios: [
    {
      id: "wf1",
      scenario: "Every invoice must pass through OCR, validation, a human review for totals over $10k, and a ledger write. The order is fixed and auditable.",
      answer: "sequential",
      why: "The process has a fixed order and explicit gates. A sequential workflow (or a custom graph with a human step) makes the order inspectable and checkpointable."
    },
    {
      id: "wf2",
      scenario: "For each product launch, run market, legal, and brand reviewers on the same brief in parallel, then synthesize a single risk memo.",
      answer: "concurrent",
      why: "The reviewers work independently on the same input, then results are aggregated. Concurrent orchestration is built for parallel perspectives."
    },
    {
      id: "wf3",
      scenario: "A support conversation starts with a triage agent. Billing or technical specialists take full ownership when needed, then may hand back.",
      answer: "handoff",
      why: "Control moves to the specialist, who owns the task and context until handing off. Handoff uses a mesh of agents with explicit allowed transitions."
    },
    {
      id: "wf4",
      scenario: "A writer drafts a slogan, a reviewer critiques it, and the writer revises over up to four rounds before approval.",
      answer: "groupchat",
      why: "Multiple agents share one conversation and iteratively refine output. A group-chat orchestrator chooses the next speaker and enforces termination."
    },
    {
      id: "wf5",
      scenario: "An open-ended research question needs a manager to build a plan, delegate to a researcher and a coder, track progress, and replan when stuck.",
      answer: "magentic",
      why: "Magentic orchestration adds a manager with a task ledger, progress ledger, replanning, and stall/reset limits for open-ended work."
    }
  ],

  protocolItems: [
    { id: "p1", text: "Give an agent a callable SQL query tool", answer: "mcp" },
    { id: "p2", text: "Connect to a billing agent owned by another department", answer: "a2a" },
    { id: "p3", text: "Stream text, tool calls, and shared state to a React client", answer: "agui" },
    { id: "p4", text: "Advertise agent skills in a discoverable Agent Card", answer: "a2a" },
    { id: "p5", text: "Expose a local filesystem server over stdio to an IDE host", answer: "mcp" },
    { id: "p6", text: "Pause a frontend run for a human tool-approval decision", answer: "agui" }
  ],

  capstoneProfiles: [
    {
      id: "support",
      label: "Customer support copilot",
      summary: "A chat assistant that answers policy questions, checks orders, and can issue refunds after approval.",
      agents: ["Triage agent", "Policy specialist (RAG)", "Order specialist (tools)", "Refund agent (approval-gated)"],
      pattern: "Handoff orchestration, with tool approval on refunds and a fallback to a human queue.",
      knowledge: "Policy RAG over Foundry IQ / Azure AI Search; order data through read-only function tools.",
      hosting: "Foundry Hosted Agent (Responses protocol) with per-user session isolation.",
      ui: "AG-UI / CopilotKit frontend; stream approvals and tool status.",
      guardrails: "Allow-listed tools, approval for money movement, input/output limits, content filters, and PII-redacted traces.",
      evals: "Task adherence, tool-call accuracy, groundedness, refund-policy pass/fail, and adversarial prompt-injection cases."
    },
    {
      id: "research",
      label: "Open-ended research analyst",
      summary: "A multi-step worker that plans, searches, runs code, maintains notes, and produces a cited brief.",
      agents: ["Harness research agent", "Coder/analysis agent", "Editor agent"],
      pattern: "Magentic orchestration, or a harness agent with bounded looping when one agent is enough.",
      knowledge: "Web search plus internal RAG; code interpreter for calculations; file memory for notes.",
      hosting: "Foundry Hosted Agent with checkpoint/state storage and a longer idle timeout.",
      ui: "Internal web app over Responses or AG-UI; show plan, todos, and progress events.",
      guardrails: "Per-run token/tool budgets, sandboxed code execution, citation checks, no writes without approval.",
      evals: "Task completion, groundededness, tool selection, trace-based regression set, latency/cost per task."
    },
    {
      id: "pipeline",
      label: "Batch document pipeline",
      summary: "Extract structured fields from thousands of documents with deterministic steps and a review queue for low-confidence cases.",
      agents: ["Extraction agent (typed output)", "Validation code executors", "Reviewer agent"],
      pattern: "Graph workflow, not free-form chat. Route by confidence; checkpoint every superstep.",
      knowledge: "Document store plus schema; few-shot extraction instructions; deterministic validators.",
      hosting: "Foundry Hosted Agent using Invocations or a self-hosted worker; durable checkpoints.",
      ui: "No chat UI. Admin review queue and metrics dashboard.",
      guardrails: "Schema validation, PII handling, confidence thresholds, dead-letter queue, idempotent writes.",
      evals: "Field-level accuracy, validation pass rate, human-review rate, per-document cost, golden-set regression."
    },
    {
      id: "toolhub",
      label: "Internal tool hub (MCP)",
      summary: "A governed MCP server that exposes curated internal tools to any compatible agent or IDE.",
      agents: ["No central agent required; agents are consumers of the MCP server."],
      pattern: "Not an orchestration problem. Build a well-described MCP server; agents call its tools.",
      knowledge: "Resources for schemas and docs; prompts for reusable templates; tools for actions.",
      hosting: "Deploy as a remote MCP server (Streamable HTTP) behind OAuth / managed identity.",
      ui: "Developer portal with tool catalog, versions, and audit logs.",
      guardrails: "Per-tool scopes, input schema limits, rate limits, audit logging, confirmation for writes.",
      evals: "Tool-selection accuracy from real prompts, error rate, latency, and authorization tests."
    }
  ]
};
