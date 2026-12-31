window.FINAL_EXAM = {
  title: "Final exam",
  passScore: 70,
  questions: [
    {
      q: "Which is the best fit for a process with fixed, auditable steps that must execute in order?",
      options: ["A free-form agent", "A workflow with explicit executors", "A group chat", "Higher temperature"],
      answer: 1,
      explain: "Explicit control flow is a workflow concern. Agents can run inside executors where judgment is needed."
    },
    {
      q: "What does an AgentSession preserve across runs?",
      options: ["Only the system prompt", "Conversation and provider state needed by the next run", "The model weights", "The network connection"],
      answer: 1,
      explain: "A session can hold history, provider state, context-provider state, and pending approvals."
    },
    {
      q: "Which statement about tool arguments is correct?",
      options: ["They are trusted because the model generated them", "They are untrusted input and must be validated before side effects", "They bypass approval if the tool is useful", "They are encrypted automatically"],
      answer: 1,
      explain: "Tool calls are model output. Validate, authorize, and gate them."
    },
    {
      q: "Which tool needs human approval most clearly?",
      options: ["search_policy_docs", "get_weather", "issue_refund", "read_order_status"],
      answer: 2,
      explain: "Consequential, hard-to-reverse actions like refunds should require approval."
    },
    {
      q: "What is the main difference between LocalEvaluator and FoundryEvals?",
      options: ["LocalEvaluator is free and FoundryEvals costs money", "LocalEvaluator runs deterministic checks in-process; FoundryEvals provides judge-model evaluators and portal results", "FoundryEvals cannot evaluate tools", "LocalEvaluator requires a judge model"],
      answer: 1,
      explain: "Use local checks for fast deterministic invariants and FoundryEvals for semantic quality and dashboards."
    },
    {
      q: "What does the Agent Harness add beyond a chat-client agent?",
      options: ["A new model provider", "Planning/todos, compaction, file memory, approvals, telemetry, and optional search/skills/background agents", "A replacement for MCP", "A browser UI only"],
      answer: 1,
      explain: "The harness composes production scaffolding around an ordinary Agent while keeping the same session model."
    },
    {
      q: "Which protocol connects an agent to a database tool?",
      options: ["A2A", "AG-UI", "MCP", "OpenTelemetry"],
      answer: 2,
      explain: "MCP standardizes tools, resources, and prompts. A2A is agent-to-agent; AG-UI is agent-to-user-interface."
    },
    {
      q: "Which protocol connects an agent backend to a React chat UI with streaming tool calls and approvals?",
      options: ["MCP", "A2A", "AG-UI", "SOAP"],
      answer: 2,
      explain: "AG-UI defines the request and ordered event stream for user-facing applications."
    },
    {
      q: "In handoff orchestration, what happens when the specialist agent takes over?",
      options: ["It returns a tool result to the triage agent immediately", "It takes ownership of the task and conversation and may later hand back", "It starts a new session with no context", "It deletes the conversation"],
      answer: 1,
      explain: "Handoff transfers ownership. Agent-as-tool keeps ownership with the caller."
    },
    {
      q: "Why are checkpoints created at superstep boundaries?",
      options: ["Because models only answer at supersteps", "To capture completed executor state, pending messages, and pending requests at a consistent point", "To reduce token billing", "To avoid using sessions"],
      answer: 1,
      explain: "A superstep is the workflow's execution unit; checkpointing there gives a consistent resumable state."
    },
    {
      q: "A Foundry Hosted Agent needs to accept GitHub webhooks with arbitrary JSON. Which protocol fits best?",
      options: ["Responses", "Invocations", "Activity", "AG-UI"],
      answer: 1,
      explain: "Invocations accepts arbitrary JSON and custom payloads; Responses is for OpenAI-compatible conversational flows."
    },
    {
      q: "What is the correct relationship between Semantic Kernel, AutoGen, and Agent Framework?",
      options: ["Three unrelated products", "Agent Framework is the successor that combines their ideas; the earlier projects are maintained", "AutoGen is the successor to Agent Framework", "Semantic Kernel is the platform hosting Agent Framework"],
      answer: 1,
      explain: "The same teams built Agent Framework as the convergence of the two predecessors."
    },
    {
      q: "Which practice helps prevent prompt injection through retrieved documents?",
      options: ["Put retrieved text in system instructions", "Restrict tool capabilities, require approval for sensitive actions, and treat retrieved content as untrusted", "Disable all logging", "Increase the context window"],
      answer: 1,
      explain: "Prompt injection cannot be fully solved by prompting. Limit blast radius and gate consequential actions."
    },
    {
      q: "Why should session and conversation IDs from clients be validated server-side?",
      options: ["They are always random and safe", "They identify state but do not prove ownership; tenant/user scoping must be enforced", "Because models cannot read them", "To make them shorter"],
      answer: 1,
      explain: "Authorize continuation IDs and partition state by authenticated principal."
    },
    {
      q: "What is the best first step in migrating an AutoGen or Semantic Kernel project?",
      options: ["Rewrite the whole system in one sprint", "Build a parity evaluation set and port a thin slice with telemetry", "Delete the existing tests", "Move prompts into system messages only"],
      answer: 1,
      explain: "Migration should be behavior-driven and incremental; evaluations prove parity."
    }
  ]
};
