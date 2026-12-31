# Microsoft Agent Framework — Four-Week Interactive Field Manual

A source-backed, browser-based tutorial for learning Microsoft Agent Framework and the technologies around it: agents, tools, sessions, MCP, RAG, the Agent Harness, evaluations, workflows, multi-agent orchestration, Foundry Hosted Agents, A2A, AG-UI, OpenTelemetry, and production engineering.

Research snapshot: **31 December 2026**. Built against Agent Framework 1.0 (GA April 2026), current Microsoft Learn documentation, official GitHub samples, and the MCP, A2A, and AG-UI specifications.

## Run it

No install or build step. Serve the `tutorial/` directory:

```bash
python -m http.server 8765 --directory tutorial
```

Then open <http://127.0.0.1:8765/>.

Opening `tutorial/index.html` directly also works, though a local server gives the most reliable clipboard behavior.

## What is inside

| Path | Purpose |
| --- | --- |
| `tutorial/index.html` | App shell and script includes |
| `tutorial/styles.css` | Editorial-technical design system, responsive layout |
| `tutorial/data.js` | Course metadata, source library, interactive lab data |
| `tutorial/weeks/week1.js` | Foundations: agents, first run, tools, sessions, safety |
| `tutorial/weeks/week2.js` | Tools in production, RAG, MCP, harness/skills/CodeAct, observability/evals |
| `tutorial/weeks/week3.js` | Workflows, typed executors, five orchestration patterns, HITL/checkpoints |
| `tutorial/weeks/week4.js` | Hosting, protocols, production engineering, ecosystem/migration, capstone |
| `tutorial/exam.js` | 15-question final exam |
| `tutorial/app.js` | Router, lesson renderer, progress state, interactive labs, quiz/exam logic |

## Interactive features

- **Progress dashboard** with mastery ring, XP, lesson/lab counters, and persistent state in `localStorage`.
- **20 lessons** across four weeks, each with objectives, code, a checked lab, a checkpoint quiz, and primary sources.
- **Agent loop simulator** — step a run through tool validation, execution, approval pause, and resume.
- **Workflow pattern picker** — choose sequential, concurrent, handoff, group chat, or Magentic for five scenarios.
- **Protocol classifier** — distinguish MCP, A2A, and AG-UI by boundary crossed.
- **Capstone architect** — select a workload and get a starting architecture and guardrail set.
- **Final exam** with explanations and a 70% pass mark.
- **Source library** linking official docs, GitHub, Microsoft Foundry, protocols, and migration guides.

## Curriculum

1. **Week 1 — Foundations:** agent anatomy, model clients, tools and the tool-calling loop, sessions/memory, safety and approvals.
2. **Week 2 — Tools, Knowledge, and Harness:** production tool contracts, RAG, MCP, Agent Harness, Agent Skills, CodeAct, OpenTelemetry, evaluation, DevUI.
3. **Week 3 — Workflows and Orchestration:** graph vs functional workflows, typed executors, sequential/concurrent/handoff/group chat/Magentic, human-in-the-loop, checkpoints, support-workflow design lab.
4. **Week 4 — Production, Protocols, and Capstone:** Foundry Hosted Agents vs self-hosting, MCP/A2A/AG-UI, identity/state/cost/reliability, Semantic Kernel and AutoGen migration, capstone rubric.

## Verification

- `node --check` passes for all JavaScript files.
- Course data validation confirms 20 unique lessons, valid quiz/exam answer indices, and all required fields.
- Browser smoke tests exercised every lesson route, quiz completion, lab checklists, all four interactive labs, the final exam, sidebar navigation, and mobile layout with no console errors.
