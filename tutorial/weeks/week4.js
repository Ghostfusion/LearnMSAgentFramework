window.WEEKS = window.WEEKS || [];
window.WEEKS.push({
  id: "w4",
  number: 4,
  title: "Production, Protocols, and Capstone",
  subtitle: "Hosting, A2A and AG-UI, security, migration, and a shippable capstone",
  accent: "#8a3ffc",
  lessons: [
    {
      id: "4.1",
      day: 1,
      title: "Hosting: Foundry Hosted Agents vs self-hosting",
      duration: "35 min",
      level: "Architecture",
      summary: "Choose who operates the infrastructure, then choose the protocol separately.",
      objectives: [
        "Compare Foundry Hosted Agents and self-hosting across operational concerns.",
        "Describe hosted agent sessions, scale-to-zero, identity, and protocol endpoints.",
        "Host a Python agent with ResponsesHostServer.",
        "Know when durable execution is needed."
      ],
      sections: [
        {
          type: "p",
          html: "After you build an agent, two independent choices remain: <strong>who runs it</strong> (managed platform or your infrastructure) and <strong>how clients reach it</strong> (Responses, Invocations, A2A, AG-UI, MCP). Do not conflate them."
        },
        {
          type: "table",
          headers: ["Concern", "Foundry Hosted Agents", "Self-hosting"],
          rows: [
            ["Infrastructure", "Microsoft manages containers, scaling, session state, lifecycle", "You own routes, auth, storage, scaling, deployment"],
            ["Isolation", "Per-session VM-isolated sandboxes; persistent $HOME and /files", "Your design"],
            ["Identity", "Dedicated Microsoft Entra agent identity per deployed agent", "You configure managed identity and RBAC"],
            ["State", "Platform-managed conversations; session state persists across scale-to-zero", "Bring your own session/checkpoint/history stores"],
            ["Protocols", "Responses, Invocations (HTTP/WebSocket), Activity, A2A passthrough preview", "Responses, A2A, AG-UI, MCP, Telegram helpers; application-owned HTTP"],
            ["Best when", "You want a managed production home with built-in scale, identity, tracing", "You need custom infrastructure or deep application control"]
          ]
        },
        {
          type: "code",
          lang: "python",
          title: "Expose an agent through Foundry ResponsesHostServer",
          code: `from agent_framework import Agent
from agent_framework.foundry import FoundryChatClient, ResponsesHostServer
from azure.identity import DefaultAzureCredential

agent = Agent(
    client=FoundryChatClient(
        project_endpoint="https://your-project.services.ai.azure.com/api/projects/your-project",
        model="your-deployment",
        credential=DefaultAzureCredential(),
    ),
    instructions="You are a friendly support assistant.",
    default_options={"store": False},  # let the host own history
)

server = ResponsesHostServer(agent=agent, history_source="host_managed")
server.run()`
        },
        {
          type: "callout",
          tone: "note",
          title: "Hosted Agents is GA; some Python hosting packages are RC/preview",
          html: "Microsoft Foundry Hosted Agents is generally available. The Python hosting packages for Responses and Invocations are release candidates; the A2A hosting package is experimental. The <code>azd ai agent</code> workflow handles container packaging and deployment."
        },
        {
          type: "h3",
          text: "Protocol choice inside Foundry"
        },
        {
          type: "table",
          headers: ["Protocol", "Use when"],
          rows: [
            ["Responses", "Conversational assistants and tool-using agents; OpenAI-compatible clients and platform-managed conversation history"],
            ["Invocations", "Webhooks, batch/non-chat payloads, custom streaming such as AG-UI, arbitrary JSON"],
            ["Invocations (WebSocket)", "Bidirectional real-time voice or custom streaming"],
            ["Activity", "Native Microsoft 365 / Teams channel handlers"],
            ["A2A passthrough (preview)", "Incoming native A2A v1.0 requests to a container-hosted A2A server"]
          ]
        },
        {
          type: "p",
          html: "Self-hosting in Python uses prerelease hosting helpers that stay unopinionated: you choose FastAPI or another framework, authenticate callers, authorize session IDs, and wire a durable <code>SessionStore</code> or history provider. The helpers convert protocol data; they do not give you auth or tenancy for free."
        },
        {
          type: "callout",
          tone: "warn",
          title: "Session continuation must be authorized",
          html: "Whether in Foundry or self-hosted, a session/conversation/thread ID identifies state; it does not prove ownership. Partition persisted state by authenticated tenant or user and validate every continuation ID."
        }
      ],
      lab: {
        title: "Lab: pick a host and defend it",
        steps: [
          "Write a one-page comparison for your capstone: managed vs self-hosted.",
          "List the protocols your clients need and whether one host can expose them.",
          "If you have Azure access, run the Python <code>ResponsesHostServer</code> locally and invoke it with an OpenAI-compatible client.",
          "Identify which state must survive restarts: sessions, files, checkpoints, or long-term memory. Choose storage for each.",
          "Decide whether process-local checkpoints are enough or you need the Durable Extension."
        ]
      },
      quiz: [
        {
          q: "Which decision is independent of whether you use Foundry Hosted Agents or self-hosting?",
          options: [
            "Whether to use a managed container runtime",
            "Which protocol clients use to reach the agent",
            "Who pays for compute",
            "Who provisions Entra identity"
          ],
          answer: 1,
          explain: "Hosting model and protocol are separate choices. Both hosting models can expose multiple protocols."
        },
        {
          q: "What does a Foundry hosted agent provide for state across scale-to-zero?",
          options: [
            "Nothing; all state is lost",
            "Persistent session filesystem ($HOME, /files) restored when the session resumes",
            "A global shared filesystem for all users",
            "Automatic exactly-once side effects"
          ],
          answer: 1,
          explain: "Each session has persistent storage restored on resume; sessions remain isolated, and side effects still need idempotency."
        }
      ],
      sources: [
        { label: "Hosting applications", url: "https://learn.microsoft.com/en-us/agent-framework/hosting/" },
        { label: "Foundry Hosted Agents", url: "https://learn.microsoft.com/en-us/agent-framework/hosting/foundry-hosted-agent" },
        { label: "Self-hosting", url: "https://learn.microsoft.com/en-us/agent-framework/hosting/self-hosting/" },
        { label: "Hosted agents in Foundry Agent Service", url: "https://learn.microsoft.com/en-us/azure/foundry/agents/concepts/hosted-agents" }
      ]
    },

    {
      id: "4.2",
      day: 2,
      title: "Protocols: MCP, A2A, and AG-UI",
      duration: "30 min",
      level: "Concepts",
      summary: "Separate the three protocols by the boundary they cross: tools, agents, and users.",
      objectives: [
        "Explain MCP's vertical role and A2A's horizontal role.",
        "Describe A2A agent cards, tasks, contexts, and streaming.",
        "Describe AG-UI's ordered event stream and approval flow.",
        "Pick protocols for a given architecture."
      ],
      sections: [
        {
          type: "p",
          html: "Three open protocols show up constantly around Agent Framework. They are complementary, not competitors: <strong>MCP</strong> deepens one agent with tools; <strong>A2A</strong> connects independent agents; <strong>AG-UI</strong> connects an agent backend to a user-facing application."
        },
        {
          type: "table",
          headers: ["Protocol", "Boundary crossed", "Core objects", "Transport"],
          rows: [
            ["MCP", "Agent ↔ tools / data", "tools, resources, prompts; clients/servers", "stdio, Streamable HTTP (JSON-RPC)"],
            ["A2A", "Agent ↔ remote agent", "Agent Card, Message, Task, Artifact, contextId", "JSON-RPC, gRPC, HTTP+JSON bindings"],
            ["AG-UI", "Agent ↔ user interface", "ordered typed events (text, tool calls, state, approvals), RunAgentInput", "HTTP + SSE, Protobuf; transport-agnostic"]
          ]
        },
        {
          type: "h3",
          text: "A2A in one minute"
        },
        {
          type: "p",
          html: "A2A is an open protocol (v1.0) for independent, often opaque agents to discover each other and collaborate. A server publishes an <strong>Agent Card</strong> describing identity, skills, capabilities, and interfaces. Clients send messages tied to a <strong>context</strong>; long-running work becomes a <strong>task</strong> with streaming updates, push notifications, cancellation, and artifacts. A2A handles authentication and authorization as first-class concerns."
        },
        {
          type: "p",
          html: "In Agent Framework, an <code>A2AAgent</code> wraps a remote A2A endpoint as a standard agent, and hosting packages expose Agent Framework agents as A2A servers. A2A is what you use when the other side is an autonomous agent owned by another team or organization — not when you just need a database lookup."
        },
        {
          type: "h3",
          text: "AG-UI in one minute"
        },
        {
          type: "p",
          html: "AG-UI standardizes one request in and one ordered stream of typed events out, covering everything the user should see: text deltas, tool calls, reasoning metadata, shared state snapshots/deltas, progress, and human-in-the-loop interruptions. The 1.0 spec defines event families, ordering, snapshot–delta and interrupt–resume patterns, and compatibility rules."
        },
        {
          type: "code",
          lang: "python",
          title: "AG-UI endpoint with FastAPI",
          code: `from fastapi import FastAPI
from agent_framework_ag_ui import add_agent_framework_fastapi_endpoint

app = FastAPI(title="Support UI Backend")
add_agent_framework_fastapi_endpoint(app, agent, "/", single_user=True)

# Run with: uvicorn server:app --host 127.0.0.1 --port 8888`
        },
        {
          type: "callout",
          tone: "warn",
          title: "Thread IDs are correlation, not authentication",
          html: "AG-UI <code>threadId</code> and <code>parentRunId</code> identify a conversation or continuation. Treat them as untrusted protocol data: authenticate the user, authorize access to the thread, and persist server-owned sessions behind an isolation key."
        },
        {
          type: "p",
          html: "A realistic composition: a React app talks AG-UI to your Agent Framework backend. The backend agent uses MCP tools for internal systems and calls a remote billing agent over A2A. One architecture, three protocols, three boundaries."
        }
      ],
      lab: {
        title: "Lab: protocol map",
        steps: [
          "Complete the interactive Protocol Classifier in the Labs section.",
          "For your capstone, draw three boxes: user, agents, tools. Label each edge with AG-UI, A2A, or MCP.",
          "Write one sentence explaining why each edge is not one of the other protocols.",
          "Check AG-UI security: where will you authenticate the caller and partition thread IDs?",
          "Check A2A discovery: what goes in the Agent Card, and which parts require authentication?"
        ]
      },
      quiz: [
        {
          q: "Which protocol is designed for an agent to call a remote agent owned by another organization?",
          options: ["MCP", "A2A", "AG-UI", "OpenTelemetry"],
          answer: 1,
          explain: "A2A is horizontal agent-to-agent collaboration with discovery, tasks, and security. MCP connects an agent to tools/data."
        },
        {
          q: "What does the AG-UI 1.0 specification standardize?",
          options: [
            "Model weights and tokenizers",
            "The request and ordered stream of typed events between an agent backend and a user-facing app",
            "Database schema migrations",
            "Vector indexing algorithms"
          ],
          answer: 1,
          explain: "AG-UI covers user-facing run input and event streams including text, tool calls, state, and approvals."
        }
      ],
      sources: [
        { label: "A2A protocol specification", url: "https://a2a-protocol.org/latest/specification/" },
        { label: "A2A and MCP", url: "https://a2a-protocol.org/latest/topics/a2a-and-mcp/" },
        { label: "AG-UI 1.0 specification", url: "https://docs.ag-ui.com/spec/1.0" },
        { label: "AG-UI integration with Agent Framework", url: "https://learn.microsoft.com/en-us/agent-framework/integrations/by-component/ui/ag-ui/" },
        { label: "A2A agent integration", url: "https://learn.microsoft.com/en-us/agent-framework/integrations/by-component/agent-services/a2a" }
      ]
    },

    {
      id: "4.3",
      day: 3,
      title: "Production engineering: identity, state, cost, and reliability",
      duration: "35 min",
      level: "Operations",
      summary: "Turn a working prototype into a system you can secure, afford, debug, version, and roll back.",
      objectives: [
        "Design identity and authorization for agents and tools.",
        "Choose state stores and isolate tenants.",
        "Apply reliability controls and cost budgets.",
        "Define release gates using traces and evaluations."
      ],
      sections: [
        {
          type: "h3",
          text: "Identity and secrets"
        },
        {
          type: "list",
          items: [
            "Use managed identities for agent-to-Azure access; avoid long-lived keys in images or environment variables.",
            "In Foundry Hosted Agents, each deployed agent gets a dedicated Microsoft Entra agent identity. Grant it only the roles it needs.",
            "For user-delegated actions, use OAuth On-Behalf-Of where supported; otherwise use Toolboxes/connections rather than passing raw user tokens into the sandbox.",
            "Separate the caller's identity from the agent's identity. Log both on consequential actions.",
            "Store secrets in Key Vault / managed connection, not in prompts or files."
          ]
        },
        {
          type: "h3",
          text: "State"
        },
        {
          type: "table",
          headers: ["State", "Where it lives", "Isolation rule"],
          rows: [
            ["Conversation history", "History provider or provider-managed conversation", "Key by authenticated user/tenant; do not accept raw provider IDs from clients"],
            ["Session state", "SessionStore (Redis, DB, Foundry state store)", "Partition by tenant/user; authorize continuation IDs"],
            ["Workflow checkpoints", "In-memory, file, Cosmos DB, Foundry checkpoint store", "Stable workflow and executor IDs; restrict deserialization types"],
            ["Long-term memory", "Foundry memory store or external memory", "Namespace per tenant/user; define retention and deletion"],
            ["Files", "Session $HOME / blob / workspace", "Never share upload-writable paths with trusted config or code"]
          ]
        },
        {
          type: "h3",
          text: "Reliability and cost"
        },
        {
          type: "list",
          items: [
            "Bound every loop: max model iterations, max tool calls, max duration, output token caps.",
            "Set per-request and per-tenant budgets; alert on cost anomalies and retry storms.",
            "Retries only for idempotent operations; use backoff + jitter; never blindly retry a payment.",
            "Use timeouts on every tool and model call; fail closed when a required guardrail is unavailable.",
            "Stream progress to users; do not hide long silent tool chains behind a spinner.",
            "Version prompts, tools, eval sets, and agent configs together. Use Foundry agent versions and roll back by version."
          ]
        },
        {
          type: "callout",
          tone: "warn",
          title: "Rollouts need two versions",
          html: "Foundry Hosted Agent endpoints route all traffic to one immutable version at a time; traffic splitting is not supported. For canary behavior, deploy a separate agent/endpoint and split traffic in your front door, or test in a separate project."
        },
        {
          type: "h3",
          text: "Release gates"
        },
        {
          type: "table",
          headers: ["Gate", "Evidence"],
          rows: [
            ["Tool contract tests", "Unit tests for inputs, errors, auth, idempotency"],
            ["Offline evaluation", "Local checks always; judge evals before release; no regression vs baseline"],
            ["Safety", "Prompt-injection, cross-tenant, PII, destructive-action cases pass"],
            ["Observability", "One trace shows model, tool, approval, and session spans with redacted data"],
            ["Cost", "Cost per successful task within budget; max iteration caps verified"],
            ["Rollback", "Previous version deployable in minutes; config and prompt versions pinned"]
          ]
        }
      ],
      lab: {
        title: "Lab: production readiness review",
        steps: [
          "Fill out an identity table: caller identity, agent identity, each downstream resource, role used.",
          "Verify every state store is partitioned by tenant/user and has a retention policy.",
          "Set and test caps: max iterations, max tool calls, max duration, max output tokens.",
          "Disable sensitive telemetry and confirm traces still show spans, latency, status, and tool names.",
          "Run your eval suite against the last two versions and record the comparison.",
          "Write a rollback procedure and test it in a non-production environment."
        ]
      },
      quiz: [
        {
          q: "Which practice prevents cross-tenant conversation access in a hosted app?",
          options: [
            "Using a longer session ID",
            "Mapping client-visible IDs to server-owned state and partitioning it by authenticated tenant/user",
            "Enabling sensitive telemetry",
            "Letting the model choose the session ID"
          ],
          answer: 1,
          explain: "Opaque IDs are not authorization. Server-side ownership checks and tenant partitions are required."
        },
        {
          q: "A tool charges a credit card. What is the safest retry strategy?",
          options: [
            "Retry immediately up to 10 times on any error",
            "Retry only with an idempotency key that lets the payment service deduplicate, with bounded backoff",
            "Ask the model to check if it already charged",
            "Disable timeouts so the request never fails"
          ],
          answer: 1,
          explain: "Side-effecting operations need idempotency and bounded retries. Model self-checks are not a transaction guarantee."
        }
      ],
      sources: [
        { label: "Hosted agents in Foundry Agent Service", url: "https://learn.microsoft.com/en-us/azure/foundry/agents/concepts/hosted-agents" },
        { label: "Agent safety", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/agents/safety" },
        { label: "Observability", url: "https://learn.microsoft.com/en-us/agent-framework/agents/observability" },
        { label: "Foundry Agent Service overview", url: "https://learn.microsoft.com/en-us/azure/foundry/agents/overview" }
      ]
    },

    {
      id: "4.4",
      day: 4,
      title: "Ecosystem and migration: SK, AutoGen, Foundry, and more",
      duration: "30 min",
      level: "Concepts",
      summary: "Place Agent Framework in the wider Microsoft and open-source ecosystem and migrate existing investments without a rewrite.",
      objectives: [
        "Map Semantic Kernel and AutoGen concepts to Agent Framework.",
        "Choose the right Microsoft layer: Extensions.AI, Agent Framework, Foundry.",
        "Recognize complementary technologies (Copilot SDK, Go, CodeAct, DevUI, Skills).",
        "Plan a strangler migration with parity tests."
      ],
      sections: [
        {
          type: "h3",
          text: "How the pieces fit"
        },
        {
          type: "table",
          headers: ["Technology", "Role", "Status / relationship"],
          rows: [
            ["Microsoft Agent Framework", "Agents, harness, workflows, orchestration, protocols", "1.0 GA for Python/.NET; Go preview"],
            ["Semantic Kernel", "Kernel, plugins, connectors, earlier agent abstractions", "Predecessor; maintained; migrate new work to MAF"],
            ["AutoGen", "AgentChat, GroupChat, Magentic-One, event-driven research runtime", "Predecessor; maintenance; repo archived Nov 2026"],
            ["Microsoft.Extensions.AI", ".NET abstractions such as IChatClient, ChatMessage, AIFunction, middleware", "Foundation used by .NET agents; stays relevant"],
            ["Microsoft Foundry Agent Service", "Managed platform: prompt agents, hosted agents, models, tools, identity, evals", "Platform around the framework"],
            ["GitHub Copilot SDK / Claude Code SDK", "Coding-oriented agent runtimes wrapped as MAF agents", "Integrate into orchestrations; specialized harnesses"],
            ["MCP / A2A / AG-UI", "Open interoperability protocols", "Complementary; supported through integrations"],
            ["Agent Skills", "Portable instruction + resource packages", "Runtime capability and coding-agent guidance"]
          ]
        },
        {
          type: "h3",
          text: "Migration mapping"
        },
        {
          type: "table",
          headers: ["Old concept", "Agent Framework equivalent"],
          rows: [
            ["Semantic Kernel Kernel + plugins", "Chat client + function tools; no Kernel required for agent creation"],
            ["SK AgentThread / AutoGen conversation state", "AgentSession + history/context providers"],
            ["SK InvokeAsync / InvokeStreamingAsync", "run / run(stream=True); RunAsync / RunStreamingAsync in .NET"],
            ["AutoGen AssistantAgent(model_client=..., system_message=...)", "Agent(client=..., instructions=...)"],
            ["AutoGen Team / GroupChat / Magentic-One", "Workflow orchestration builders (Sequential, Concurrent, Handoff, GroupChat, Magentic)"],
            ["AutoGen FunctionTool wrapper", "@tool with inferred schema and explicit approval modes"],
            ["SK filters", "Agent, function, and chat middleware (or Agent Hooks for a fail-closed boundary)"],
            ["AutoGen messaging runtime", "Graph workflows with typed executors, edges, events, checkpoints"]
          ]
        },
        {
          type: "callout",
          tone: "note",
          title: "Don't rush a rewrite",
          html: "Both migration guides recommend mapping behavior, not syntax. Pick a vertical slice, port it, run the same eval set against old and new implementations, and cut over when parity (or improvement) is demonstrated."
        },
        {
          type: "h3",
          text: "Migration playbook"
        },
        {
          type: "list",
          items: [
            "Inventory: list agents, prompts, plugins/tools, memory stores, orchestrations, and evaluations.",
            "Classify: keep, replace, retire. Many Semantic Kernel connectors are not needed if Foundry tools cover the capability.",
            "Build a parity eval set from real traffic before changing code.",
            "Port one slice: agent + tools + session first; move orchestration later.",
            "Add telemetry and approvals during the port — not as a later phase.",
            "Run old/new side-by-side on eval data, review traces, then switch traffic."
          ]
        },
        {
          type: "p",
          html: "The wider ecosystem keeps moving: Go reached public preview with harness and A2A/MCP integrations; CodeAct ships as an alpha Hyperlight package; Agent Skills and the harness are now central to long-running work. Use the version support labels in docs rather than assuming Python/.NET/Go parity."
        }
      ],
      lab: {
        title: "Lab: migration inventory",
        steps: [
          "List every SK or AutoGen component in one existing project (or a hypothetical one).",
          "Map each item to the Agent Framework equivalent from the table above.",
          "Mark which items can be deleted because Foundry or built-in tools replace them.",
          "Define the smallest slice you could migrate first and the eval set that proves parity.",
          "Write one risk: what behavior is hardest to preserve, and how will you test it?"
        ]
      },
      quiz: [
        {
          q: "What is the correct relationship between Semantic Kernel, AutoGen, and Agent Framework?",
          options: [
            "Agent Framework is a third unrelated framework; SK and AutoGen continue as primary development targets.",
            "Agent Framework is the direct successor that converges ideas from both; SK and AutoGen are maintained but not where new agent features are built.",
            "AutoGen was renamed Semantic Kernel.",
            "Semantic Kernel is built on top of Agent Framework."
          ],
          answer: 1,
          explain: "The same teams built MAF as the successor. Existing projects are supported in maintenance while new work targets MAF."
        },
        {
          q: "What is the best first step when migrating an AutoGen multi-agent team?",
          options: [
            "Rewrite the largest workflow from scratch without tests",
            "Capture a parity eval set, port a thin slice, and compare behavior with traces/evaluations",
            "Delete the old system immediately",
            "Move all tools into system prompts"
          ],
          answer: 1,
          explain: "Behavior-preserving migration needs evidence. Start small, add telemetry and approvals, and compare against real cases."
        }
      ],
      sources: [
        { label: "Semantic Kernel and Agent Framework", url: "https://devblogs.microsoft.com/agent-framework/semantic-kernel-and-microsoft-agent-framework/" },
        { label: "AutoGen update", url: "https://github.com/microsoft/autogen/discussions/7066" },
        { label: "Migrate from Semantic Kernel", url: "https://learn.microsoft.com/en-us/agent-framework/migration-guide/from-semantic-kernel/" },
        { label: "Migrate from AutoGen", url: "https://learn.microsoft.com/en-us/agent-framework/migration-guide/from-autogen/" },
        { label: "Microsoft.Extensions.AI", url: "https://learn.microsoft.com/en-us/dotnet/ai/microsoft-extensions-ai" }
      ]
    },

    {
      id: "4.5",
      day: 5,
      title: "Capstone: ship a production-ready agent",
      duration: "60+ min",
      level: "Capstone",
      summary: "Build, evaluate, and present a complete agent system using the patterns from all four weeks.",
      objectives: [
        "Deliver a working agent or workflow with tools, state, and guardrails.",
        "Prove quality with a repeatable evaluation suite and traces.",
        "Explain hosting, protocol, security, and cost decisions.",
        "Present a demo with evidence, not just screenshots."
      ],
      sections: [
        {
          type: "p",
          html: "Choose the <strong>Contoso Support Copilot</strong> brief from Week 3, or bring your own problem with equivalent scope. The capstone is intentionally small enough to finish, but complete enough to expose real production decisions: tools, state, retrieval, approvals, evaluation, hosting, and rollout."
        },
        {
          type: "h3",
          text: "Required deliverables"
        },
        {
          type: "list",
          items: [
            "A working agent or workflow with at least two tools (one read-only, one side-effecting with approval).",
            "Session persistence and one piece of durable context (history, memory, or checkpoint).",
            "A grounded knowledge path with citations, or a clear justification for not needing RAG.",
            "A guardrail set: input validation, approvals, limits, output sanitation, PII-safe telemetry.",
            "An evaluation suite with local + judge checks and a recorded baseline.",
            "A hosting plan naming the model, protocol, identity, state store, and rollback path.",
            "A 5-minute demo script and a one-page architecture decision record."
          ]
        },
        {
          type: "h3",
          text: "Suggested schedule"
        },
        {
          type: "table",
          headers: ["Day", "Goal"],
          rows: [
            ["1", "Scope + eval set. Write 15 realistic queries and failure cases before building."],
            ["2", "Agent + tools + session. Read-only tool first; mock the side effect."],
            ["3", "Knowledge + approval + guardrails. Add RAG or justify skipping it."],
            ["4", "Evaluation + traces. Fix the weakest failure; record before/after."],
            ["5", "Hosting + demo. Run locally, document production config, present."]
          ]
        },
        {
          type: "h3",
          text: "Rubric"
        },
        {
          type: "table",
          headers: ["Area", "Points", "What “excellent” looks like"],
          rows: [
            ["Problem framing", "10", "Clear scope, non-goals, and why this is an agent/workflow rather than plain code"],
            ["Agent design", "15", "Clear instructions, well-designed tools, explicit approval policy"],
            ["State and memory", "10", "Correct session/history/memory split with isolation"],
            ["Knowledge", "10", "Citations, filters, retrieval metrics; or justified absence"],
            ["Orchestration", "15", "Simplest topology that works; explicit control where needed; checkpoints if long-running"],
            ["Safety and security", "15", "Threat model, least privilege, approval binding, input/output validation, safe tracing"],
            ["Evaluation", "15", "Local + judge checks, reproducible results, fixed failure documented"],
            ["Operations", "10", "Hosting, identity, state store, cost caps, observability, rollback"]
          ]
        },
        {
          type: "callout",
          tone: "tip",
          title: "What great demos include",
          html: "Show one happy path, one tool failure, one approval denial, and one eval comparison. A demo that only shows a polished answer does not prove a production system."
        }
      ],
      lab: {
        title: "Capstone checklist",
        steps: [
          "Write the problem statement, non-goals, and 15-query eval set.",
          "Implement the agent/workflow thin slice and run the eval set to get a baseline.",
          "Add the side-effecting tool with approval and verify idempotency.",
          "Enable safe telemetry and inspect one full trace.",
          "Run local checks + one judge evaluation; record the score in your README.",
          "Write the ADR: hosting, protocol, identity, state, guardrails, rollback.",
          "Take the final exam and present the 5-minute demo."
        ]
      },
      quiz: [
        {
          q: "What is the strongest evidence that your capstone is production-ready?",
          options: [
            "It never shows an error in a single demo run",
            "Reproducible evaluations, traces of real runs, tested approval/idempotency, and a rollback plan",
            "It uses five agents instead of one",
            "The prompt is very long"
          ],
          answer: 1,
          explain: "Production readiness is evidence across quality, safety, operations, and recoverability — not a single happy path."
        },
        {
          q: "You have time for one improvement before the demo. Which is usually highest value?",
          options: [
            "Add another agent for a task nobody asked for",
            "Fix the most frequent failure in your eval set and re-measure",
            "Increase the model temperature",
            "Enable sensitive telemetry in production"
          ],
          answer: 1,
          explain: "Closing a measured failure improves real outcomes and gives you a before/after story."
        }
      ],
      sources: [
        { label: "Build with coding agents: Python skill", url: "https://learn.microsoft.com/en-us/agent-framework/get-started/build-with-coding-agents" },
        { label: "Agent Framework samples", url: "https://github.com/microsoft/agent-framework" },
        { label: "Foundry Hosted Agents", url: "https://learn.microsoft.com/en-us/agent-framework/hosting/foundry-hosted-agent" },
        { label: "Evaluation", url: "https://learn.microsoft.com/en-us/agent-framework/agents/evaluation" }
      ]
    }
  ]
});
