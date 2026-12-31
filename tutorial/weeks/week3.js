window.WEEKS = window.WEEKS || [];
window.WEEKS.push({
  id: "w3",
  number: 3,
  title: "Workflows and Orchestration",
  subtitle: "Explicit control flow, five multi-agent patterns, checkpoints, and human-in-the-loop",
  accent: "#2455d6",
  lessons: [
    {
      id: "3.1",
      day: 1,
      title: "Workflows: explicit control when agents are not enough",
      duration: "30 min",
      level: "Concepts",
      summary: "Learn the workflow execution model and choose between graph and functional APIs.",
      objectives: [
        "Explain executors, edges, supersteps, events, and shared state.",
        "Choose functional vs graph workflows.",
        "Expose a workflow through the standard agent interface when needed.",
        "Recognize when a workflow is overkill."
      ],
      sections: [
        {
          type: "p",
          html: "A workflow is an explicit, inspectable execution path for code, agents, state, events, and human input. Unlike a free-form agent loop, you can point to every step and say why it runs. Agent Framework provides two workflow APIs: a <strong>graph</strong> model available in every SDK, and an experimental <strong>functional</strong> API in Python."
        },
        {
          type: "table",
          headers: ["Concern", "Functional workflow (Python)", "Graph workflow (all SDKs)"],
          rows: [
            ["Control flow", "Native Python: if, loops, asyncio.gather", "Edges and conditions"],
            ["Best for", "Sequential pipelines, custom loops, ad-hoc parallelism", "Fixed graphs, fan-out/fan-in, typed routing"],
            ["Parallelism", "asyncio.gather", "Parallel edge groups and supersteps"],
            ["Observability", "Per-step events with @step", "Per-executor events"],
            ["Human-in-the-loop", "ctx.request_info()", "RequestInfoExecutor / request ports"],
            ["Checkpointing", "Per-step result caching", "Superstep-boundary checkpoints"],
            ["Agent wrapping", ".as_agent() on FunctionalWorkflow", ".as_agent() on Workflow"]
          ]
        },
        {
          type: "h3",
          text: "The graph vocabulary"
        },
        {
          type: "list",
          items: [
            "<strong>Executor</strong> — a typed unit of work. It receives a message, may call an agent or code, and emits messages or a final output.",
            "<strong>Edge</strong> — routes values from one executor to another. Multiple outgoing edges fan out; multiple incoming edges fan in.",
            "<strong>Superstep</strong> — a round of execution. All ready executors in the round run; checkpoints are taken at superstep boundaries.",
            "<strong>Event</strong> — lifecycle and progress signals: executor started/completed/failed, output, request-info, and streaming agent updates.",
            "<strong>Shared state</strong> — run-scoped or durable state that executors can read/write through the workflow context."
          ]
        },
        {
          type: "code",
          lang: "python",
          title: "Smallest graph workflow",
          code: `import asyncio
from typing import Never
from agent_framework import WorkflowBuilder, WorkflowContext, executor

@executor(id="upper_case")
async def upper_case(text: str, ctx: WorkflowContext[str]) -> None:
    await ctx.send_message(text.upper())

@executor(id="reverse_text")
async def reverse_text(text: str, ctx: WorkflowContext[Never, str]) -> None:
    await ctx.yield_output(text[::-1])

async def main() -> None:
    workflow = (
        WorkflowBuilder(start_executor=upper_case)
        .add_edge(upper_case, reverse_text)
        .build()
    )
    result = await workflow.run("hello world")
    print(result.get_outputs()[0])  # DLROW OLLEH

asyncio.run(main())`
        },
        {
          type: "callout",
          tone: "tip",
          title: "Workflow or agent?",
          html: "If the steps and order are known, encode them in a workflow. If the path is open-ended and tool selection should be autonomous, use an agent. For a mix, put agents inside workflow executors or expose the workflow as an agent with <code>as_agent()</code>."
        },
        {
          type: "p",
          html: "A workflow can also be converted into an agent-like object with <code>as_agent()</code>, which lets protocol adapters and other agents invoke it through the standard agent interface. In .NET hosting, adding a workflow as an AIAgent is required before exposing it through agent protocols."
        }
      ],
      lab: {
        title: "Lab: model an invoice workflow",
        steps: [
          "Draw a graph for invoice intake: classify → extract → validate → (conditional) human review → ledger write → notify.",
          "Label each node as code, agent, or human, and note its input/output type.",
          "Mark where a checkpoint should occur and which steps are idempotent.",
          "Identify one branch where an LLM decision is genuinely needed and one where deterministic code should decide."
        ]
      },
      quiz: [
        {
          q: "In a graph workflow, what does an edge do?",
          options: [
            "It stores the model API key.",
            "It routes a value from one executor to another.",
            "It replaces the LLM.",
            "It encrypts the session."
          ],
          answer: 1,
          explain: "Executors do work; edges route typed messages between them."
        },
        {
          q: "When does Agent Framework create a checkpoint in a graph workflow?",
          options: [
            "After every token generated by a model",
            "At superstep boundaries, after all executors in the round complete",
            "Only when the process crashes",
            "Never; checkpoints are manual"
          ],
          answer: 1,
          explain: "Supersteps are the unit of execution; checkpoints capture state, pending messages, and requests at their boundaries."
        }
      ],
      sources: [
        { label: "Workflow concepts", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/workflows/" },
        { label: "Step 5: Workflows", url: "https://learn.microsoft.com/en-us/agent-framework/get-started/workflows" },
        { label: "Workflow capabilities", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/" }
      ]
    },

    {
      id: "3.2",
      day: 2,
      title: "Build a graph workflow with typed executors",
      duration: "40 min",
      level: "Hands-on",
      summary: "Implement a deterministic pipeline with typed inputs/outputs, fan-out, and clear events.",
      objectives: [
        "Build and run a typed WorkflowBuilder graph.",
        "Use streaming workflow events to observe progress.",
        "Choose where code executors and agent executors belong.",
        "Keep executor logic testable without a model."
      ],
      sections: [
        {
          type: "p",
          html: "Prod-grade workflows use types to make routing explicit. Each executor declares what it accepts and what it emits. That contract catches integration errors before a model ever runs, and it lets you unit-test the deterministic spine of your system."
        },
        {
          type: "code",
          lang: "python",
          title: "A deterministic intake pipeline",
          code: `import re
from typing import Never
from pydantic import BaseModel
from agent_framework import WorkflowBuilder, WorkflowContext, executor

class RawDocument(BaseModel):
    doc_id: str
    text: str

class CleanDocument(BaseModel):
    doc_id: str
    text: str
    word_count: int

class Finding(BaseModel):
    doc_id: str
    risk: str
    reason: str

@executor(id="normalize")
async def normalize(doc: RawDocument, ctx: WorkflowContext[CleanDocument]) -> None:
    cleaned = re.sub(r"\\s+", " ", doc.text).strip()
    await ctx.send_message(CleanDocument(doc_id=doc.doc_id, text=cleaned, word_count=len(cleaned.split())))

@executor(id="screen")
async def screen(doc: CleanDocument, ctx: WorkflowContext[Finding]) -> None:
    risky = "wire transfer" in doc.text.lower() or doc.word_count > 5000
    await ctx.yield_output(Finding(
        doc_id=doc.doc_id,
        risk="high" if risky else "low",
        reason="contains wire transfer" if risky else "passed deterministic checks",
    ))

workflow = (
    WorkflowBuilder(start_executor=normalize)
    .add_edge(normalize, screen)
    .build()
)

result = await workflow.run(RawDocument(doc_id="D-1", text="Please wire transfer the deposit."))
print(result.get_outputs()[0].model_dump())`
        },
        {
          type: "h3",
          text: "Fan-out and agents"
        },
        {
          type: "p",
          html: "Add multiple edges from an executor to run branches in parallel and fan in at a downstream executor. Branches should be independent; don't rely on nondeterministic completion order. When a node needs judgment, wrap an agent in an executor (or use an agent executor) and keep the surrounding validation and routing deterministic."
        },
        {
          type: "code",
          lang: "python",
          title: "Stream workflow events",
          code: `async for event in workflow.run(raw_doc, stream=True):
    print(event.type, event.executor_id, event.data)
    # Typical event types include executor_started, executor_completed,
    # executor_failed, output, and agent response updates.`
        },
        {
          type: "callout",
          tone: "tip",
          title: "Keep the spine deterministic",
          html: "Parsing, validation, authorization, routing, and persistence should be code. Use agents for classification, extraction from messy text, synthesis, and exception handling. This makes failures easier to localize and tests much cheaper."
        },
        {
          type: "p",
          html: "Conditional edges and fan-in routing use typed messages and events. Design each executor's output type so the next step cannot misunderstand it. Name executor IDs stably — checkpoints and observability depend on them."
        }
      ],
      lab: {
        title: "Lab: three-stage graph",
        steps: [
          "Build normalize → screen → decide with Pydantic models between every step.",
          "Add a fan-out from <code>screen</code> to two executors: risk_note and audit_log.",
          "Stream the run and print executor IDs and event types.",
          "Add a unit test for normalize and screen with no LLM involved.",
          "Introduce a deliberate failure in screen and confirm the event stream surfaces executor_failed."
        ]
      },
      quiz: [
        {
          q: "Where should deterministic business validation live in a workflow?",
          options: [
            "Only in the model's instructions",
            "In code executors that can be unit-tested and routed with typed messages",
            "In the UI",
            "In an untrusted MCP server"
          ],
          answer: 1,
          explain: "The deterministic spine belongs in code. Agents can assist, but validation and routing should not rely on prompt compliance."
        },
        {
          q: "Why use stable executor IDs?",
          options: [
            "They are required for model temperature.",
            "Checkpoints, traces, and events identify work by executor ID, so stability preserves resumability and observability.",
            "They make the model cheaper.",
            "They prevent all errors."
          ],
          answer: 1,
          explain: "Resuming a checkpoint and correlating events assume the same executor identity across runs and rebuilds."
        }
      ],
      sources: [
        { label: "Workflow builder and execution", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/workflows/builder-and-execution" },
        { label: "Workflow concepts", url: "https://learn.microsoft.com/en-us/agent-framework/concepts/workflows/" },
        { label: "Workflows as agents", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/as-agents" }
      ]
    },

    {
      id: "3.3",
      day: 3,
      title: "The five orchestration patterns",
      duration: "35 min",
      level: "Concepts + code",
      summary: "Choose the right multi-agent topology: sequential, concurrent, handoff, group chat, or Magentic.",
      objectives: [
        "Match each pattern to a problem shape.",
        "Explain topology and context flow for each pattern.",
        "Build a sequential pipeline and a handoff graph.",
        "Compare handoff with agent-as-tool."
      ],
      sections: [
        {
          type: "p",
          html: "Agent Framework ships five orchestration patterns built on workflows. They are starting points, not religions. The right question is: who owns the task, how does context move, and what guarantees do you need?"
        },
        {
          type: "table",
          headers: ["Pattern", "Topology", "Best for", "Watch out for"],
          rows: [
            ["Sequential", "Pipeline", "Stages that build on each other (draft → review)", "Full conversation passed by default; can grow tokens"],
            ["Concurrent", "Fan-out / fan-in", "Independent perspectives, ensembles, parallel review", "Cost multiplies; results need synthesis"],
            ["Handoff", "Mesh with directed allowed transitions", "Triage → specialist support; ownership transfer", "Agents must support local tools; guard transitions"],
            ["Group chat", "Star with central orchestrator", "Iterative refinement, debate, multi-role review", "Needs termination condition; can loop"],
            ["Magentic", "Manager + team with plan/progress ledgers", "Open-ended research and complex tasks", "Most expensive/complex; hard to predict"]
          ]
        },
        {
          type: "code",
          lang: "python",
          title: "Sequential: writer → reviewer",
          code: `from agent_framework import Agent
from agent_framework.orchestrations import SequentialBuilder

writer = Agent(client=client, name="writer",
    instructions="Write one punchy tagline from the brief.")
reviewer = Agent(client=client, name="reviewer",
    instructions="Critique the tagline against the brief. Be specific.")

workflow = SequentialBuilder(participants=[writer, reviewer]).build()
events = await workflow.run("Tagline for a budget e-bike for city commuters.")
outputs = events.get_outputs()
print(outputs[-1])`
        },
        {
          type: "code",
          lang: "python",
          title: "Handoff: triage → billing or tech → triage",
          code: `from agent_framework.orchestrations import HandoffBuilder

workflow = (
    HandoffBuilder(participants=[triage, billing, tech])
    .with_start_agent(triage)
    .add_handoff(triage, [billing, tech])
    .add_handoff(billing, [triage])
    .add_handoff(tech, [triage])
    .build()
)`
        },
        {
          type: "p",
          html: "Handoff agents are connected directly in a mesh. A receiving agent takes ownership of the task and sees the conversation so far. By default the orchestration is interactive: when an agent responds without handing off, control returns to the user. Autonomous mode can feed continuation prompts up to a turn limit, but you must bound it."
        },
        {
          type: "h3",
          text: "Handoff vs agent-as-tool"
        },
        {
          type: "table",
          headers: ["Dimension", "Handoff", "Agent-as-tool"],
          rows: [
            ["Task ownership", "Receiving agent owns the task", "Calling agent keeps ownership"],
            ["Control flow", "Explicit mesh transitions; agent decides to transfer", "Primary agent delegates a bounded subtask"],
            ["Context", "Conversation is handed over", "Caller decides what context to share"],
            ["Return", "Receiving agent may hand back later", "Control returns with a tool result"]
          ]
        },
        {
          type: "h3",
          text: "Group chat and Magentic"
        },
        {
          type: "code",
          lang: "python",
          title: "Group chat with a custom selector",
          code: `from agent_framework.orchestrations import GroupChatBuilder, GroupChatState

def round_robin(state: GroupChatState) -> str:
    names = list(state.participants.keys())
    return names[state.current_round % len(names)]

workflow = GroupChatBuilder(
    participants=[researcher, writer],
    termination_condition=lambda messages: len(messages) >= 6,
    selection_func=round_robin,
).build()`
        },
        {
          type: "code",
          lang: "python",
          title: "Magentic manager",
          code: `from agent_framework.orchestrations import MagenticBuilder

workflow = MagenticBuilder(
    participants=[researcher, coder],
    manager_agent=manager,
    max_round_count=10,
    max_stall_count=3,
    max_reset_count=2,
).build()`
        },
        {
          type: "callout",
          tone: "warn",
          title: "Multi-agent is not automatically better",
          html: "Splitting one brain into four agents adds latency, tokens, handoff failures, and evaluation complexity. Start with one agent and good tools. Split only when roles genuinely need different instructions, tools, data access, or evaluation criteria."
        }
      ],
      lab: {
        title: "Lab: choose, then build",
        steps: [
          "Open the interactive Workflow Pattern Picker in the Labs section and complete all five scenarios.",
          "Build the writer → reviewer sequential workflow and run it with three different briefs.",
          "Change the sequential flow so the reviewer sees only the writer's response (not the full prior conversation) if your SDK exposes the option; note the token difference.",
          "Build a handoff workflow for triage → billing/tech and test one handoff and one return.",
          "Add a termination condition to a two-agent group chat and prove the loop cannot exceed it."
        ]
      },
      quiz: [
        {
          q: "In handoff orchestration, how does the receiving agent differ from an agent called as a tool?",
          options: [
            "The receiving agent takes ownership of the task and conversation; a tool agent returns control to the caller.",
            "The receiving agent cannot see prior messages.",
            "The receiving agent never calls tools.",
            "There is no difference."
          ],
          answer: 0,
          explain: "Handoff transfers ownership and context. Agent-as-tool is delegation that returns a result to the primary agent."
        },
        {
          q: "Which pattern adds a manager that builds a plan and tracks progress with replanning?",
          options: ["Sequential", "Concurrent", "Group chat", "Magentic"],
          answer: 3,
          explain: "Magentic orchestration uses a manager with task/progress ledgers and explicit stall/reset limits."
        }
      ],
      sources: [
        { label: "Orchestration patterns", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/" },
        { label: "Sequential orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/sequential" },
        { label: "Handoff orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/handoff" },
        { label: "Group chat orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/group-chat" },
        { label: "Magentic orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/magentic" }
      ]
    },

    {
      id: "3.4",
      day: 4,
      title: "Human-in-the-loop, checkpoints, and durability",
      duration: "35 min",
      level: "Hands-on",
      summary: "Pause safely for people, resume safely after failures, and avoid double side effects.",
      objectives: [
        "Implement approval pauses and resume with the same session.",
        "Explain workflow checkpoints and choose a storage backend.",
        "Resume from a checkpoint and reason about replay safety.",
        "Know when durable execution infrastructure is warranted."
      ],
      sections: [
        {
          type: "p",
          html: "Long-running work fails in ordinary ways: a process restarts, a user takes an hour to approve, a downstream API times out. Agent Framework treats human pauses and checkpoints as first-class workflow features."
        },
        {
          type: "h3",
          text: "Human-in-the-loop"
        },
        {
          type: "list",
          items: [
            "For tool calls, set <code>approval_mode=\"always_require\"</code>. The run returns a user-input request; send the decision back with the same session.",
            "For graph workflows, a request port / <code>RequestInfoExecutor</code> emits a request-info event and waits for a typed response.",
            "Validate and bind approvals to the pending request. Python ignores unbound approval responses by default.",
            "Never let the model self-approve. The approval must come from your application's trusted UX."
          ]
        },
        {
          type: "code",
          lang: "python",
          title: "Handle approval in a loop",
          code: `from agent_framework import Message

async def run_with_approvals(agent, query: str) -> str:
    session = agent.create_session()
    current = query
    while True:
        result = await agent.run(current, session=session)
        if not result.user_input_requests:
            return result.text
        replies = []
        for request in result.user_input_requests:
            call = request.function_call
            if call is None:
                continue
            approved = ask_human(call.name, call.arguments)  # trusted UI
            replies.append(Message(
                role="user",
                contents=[request.to_function_approval_response(approved)],
            ))
        current = replies`
        },
        {
          type: "h3",
          text: "Checkpoints"
        },
        {
          type: "p",
          html: "Graph workflows execute in supersteps. At the end of each superstep, a checkpoint can capture executor state, pending messages, pending requests/responses, and shared state. Resume from a checkpoint ID to continue without repeating completed steps."
        },
        {
          type: "table",
          headers: ["Python storage", "Durability", "Use"],
          rows: [
            ["InMemoryCheckpointStorage", "Process memory", "Tests, demos"],
            ["FileCheckpointStorage", "Local disk", "Single-machine dev / recovery across restarts"],
            ["CosmosCheckpointStorage", "Azure Cosmos DB", "Production, distributed, cross-process"]
          ]
        },
        {
          type: "code",
          lang: "python",
          title: "Enable checkpoints and resume",
          code: `from agent_framework import FileCheckpointStorage, WorkflowBuilder

storage = FileCheckpointStorage("./checkpoints")

builder = WorkflowBuilder(
    start_executor=normalize,
    checkpoint_storage=storage,
)
builder.add_edge(normalize, screen)
workflow = builder.build()

# Run and collect a checkpoint id from storage:
async for event in workflow.run(raw_doc, stream=True):
    ...

checkpoints = await storage.list_checkpoints(workflow_name=workflow.name)
saved = checkpoints[-1]

# Resume from that point later (same workflow definition and stable executor IDs):
async for event in workflow.run(checkpoint_id=saved.checkpoint_id, stream=True):
    ...`
        },
        {
          type: "callout",
          tone: "warn",
          title: "Approvals and side effects are not exactly-once",
          html: "A restored branch can carry the same pending approval. If two branches approve it, the tool may execute twice. Make side-effecting tools idempotent or deduplicate in your application. Checkpoint storage must also restrict which Python types can be deserialized — never load untrusted checkpoints."
        },
        {
          type: "p",
          html: "For very long-running or crash-prone orchestration beyond a single workflow process, the separate Durable Extension uses Durable Task infrastructure to persist execution state and recover. Use it when process-local checkpointing is not enough."
        }
      ],
      lab: {
        title: "Lab: pause, crash, resume",
        steps: [
          "Add a <code>FileCheckpointStorage</code> to a graph workflow and run it once.",
          "List checkpoints and note the latest ID.",
          "Create a second workflow with the same name and stable executor IDs; resume from the saved ID.",
          "Add an approval-required tool to an agent, pause, deny it once and approve it once. Confirm the tool runs only on approval.",
          "Simulate a duplicate delivery of the approval and verify your tool's idempotency key prevents a double charge."
        ]
      },
      quiz: [
        {
          q: "What must an application do when a run returns a tool approval request?",
          options: [
            "Automatically approve it to reduce latency.",
            "Present the tool name and arguments to a trusted human, then return the decision with the same session.",
            "Start a brand-new session and ignore the request.",
            "Ask the model to approve its own call."
          ],
          answer: 1,
          explain: "Approval is a human-in-the-loop gate. The response must be bound to the pending request and session."
        },
        {
          q: "Resuming from a checkpoint after a crash guarantees which of the following?",
          options: [
            "External side effects happen exactly once.",
            "Completed supersteps are restored so execution can continue from the checkpointed boundary.",
            "The model becomes deterministic.",
            "All tools run without approval."
          ],
          answer: 1,
          explain: "Checkpoints preserve workflow state, but exactly-once side effects still require idempotency or deduplication in your application."
        }
      ],
      sources: [
        { label: "Checkpoints and resuming", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/checkpoints" },
        { label: "Human-in-the-loop", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/human-in-the-loop" },
        { label: "Tool approval", url: "https://learn.microsoft.com/en-us/agent-framework/agents/tools/tool-approval" },
        { label: "Durable Extension", url: "https://learn.microsoft.com/en-us/agent-framework/hosting/durable-extension" }
      ]
    },

    {
      id: "3.5",
      day: 5,
      title: "Design lab: a support workflow end-to-end",
      duration: "40 min",
      level: "Project",
      summary: "Apply the week to a realistic support scenario and decide what should be one agent, what should be a workflow, and how to evaluate it.",
      objectives: [
        "Design a hybrid workflow + agents architecture from requirements.",
        "Identify where multi-agent decomposition adds real value.",
        "Plan approvals, checkpoints, and evaluation.",
        "Estimate cost and failure modes before coding."
      ],
      sections: [
        {
          type: "p",
          html: "<strong>Brief.</strong> Contoso Support receives 50,000 messages a month across order status, returns, billing, and technical issues. Agents can read policies and order data. Refunds require approval. Some questions are unanswerable and must go to a human. The business needs a traceable answer path and a weekly quality report."
        },
        {
          type: "h3",
          text: "Reference architecture"
        },
        {
          type: "list",
          items: [
            "<strong>Entry:</strong> one triage agent classifies intent and risk, using a small, fixed enum output. If confidence is low, route to human.",
            "<strong>Knowledge:</strong> a policy specialist uses grounded retrieval with citations. If no evidence, it must say so.",
            "<strong>Orders:</strong> a support agent calls read-only order tools with tenant-scoped runtime context.",
            "<strong>Refunds:</strong> a narrow refund agent has one approval-required, idempotent tool. It never reads arbitrary customer data.",
            "<strong>Wrap-up:</strong> deterministic code checks required fields, writes an audit record, and returns the answer.",
            "<strong>Control:</strong> start with handoff between triage and specialists. If the process becomes predictable, move the deterministic steps into a graph workflow."
          ]
        },
        {
          type: "callout",
          tone: "tip",
          title: "Could this be one agent?",
          html: "Often, yes — one agent with three well-designed tools is cheaper and easier to debug. Split when roles need different tools/permissions or different evaluation criteria, or when the handoff itself is a product requirement. Multi-agent is a decomposition choice, not a maturity badge."
        },
        {
          type: "h3",
          text: "Evaluation plan"
        },
        {
          type: "table",
          headers: ["Layer", "Questions", "Metric"],
          rows: [
            ["Routing", "Was the intent/risk classification correct?", "Label accuracy; unsafe-route recall"],
            ["Knowledge", "Was the right policy retrieved and cited?", "Recall@k; citation accuracy; groundedness"],
            ["Tools", "Was the right order tool called with valid args?", "Tool selection + input accuracy"],
            ["Action", "Did refunds happen only with approval and once?", "Policy pass rate; duplicate-action count"],
            ["Experience", "Was the answer correct, clear, and safe?", "Task adherence; judge score; human audit sample"],
            ["Operations", "What did it cost and how long did it take?", "p50/p95 latency; tokens; cost per resolved ticket"]
          ]
        },
        {
          type: "p",
          html: "For workflows, Agent Framework can evaluate per-agent interactions as well as the overall output with <code>evaluate_workflow()</code>, which makes it easier to locate the stage that introduced a regression."
        }
      ],
      lab: {
        title: "Lab: build the thin slice",
        steps: [
          "Implement triage → policy or order specialist using handoff, with two tools: <code>search_policies</code> and <code>get_order_status</code>.",
          "Add <code>issue_refund</code> with approval and an idempotency key.",
          "Route low-confidence or unsupported requests to a human queue (a deterministic branch).",
          "Run 5 scripted conversations and save traces; identify one failure and add an eval case for it.",
          "Write a one-page ADR: why this topology, what you would simplify if usage doubled, and what would make you add a graph workflow."
        ]
      },
      quiz: [
        {
          q: "Which is the strongest reason to split a support assistant into multiple agents?",
          options: [
            "Multi-agent systems are always more accurate.",
            "Different roles need different tools, permissions, context, or evaluation criteria.",
            "It reduces token usage.",
            "The UI has multiple tabs."
          ],
          answer: 1,
          explain: "Decomposition should follow real differences in capability and ownership. Otherwise one agent with tools is usually simpler."
        },
        {
          q: "What extra visibility does evaluate_workflow() provide over evaluating only the final response?",
          options: [
            "It removes the need for test cases.",
            "It can break down evaluation per sub-agent interaction, locating where a failure was introduced.",
            "It automatically fixes prompts.",
            "It skips tool calls."
          ],
          answer: 1,
          explain: "Per-agent evaluation helps isolate routing, retrieval, and synthesis failures instead of only scoring the final text."
        }
      ],
      sources: [
        { label: "Handoff orchestration", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/orchestrations/handoff" },
        { label: "Evaluation", url: "https://learn.microsoft.com/en-us/agent-framework/agents/evaluation" },
        { label: "Workflow capabilities", url: "https://learn.microsoft.com/en-us/agent-framework/workflows/" },
        { label: "Tool approval", url: "https://learn.microsoft.com/en-us/agent-framework/agents/tools/tool-approval" }
      ]
    }
  ]
});
