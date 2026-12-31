# Agent Framework Field Manual — Python Companion

A runnable Python project that follows the four-week interactive tutorial in [`../tutorial`](../tutorial).

The companion has two tracks:

- **Offline labs** — deterministic, dependency-free versions of the tutorial's ideas. They run immediately with no Azure account and include 25 tests. They model the concepts; they are not a replacement for Agent Framework.
- **Live track** — optional examples that use the real Microsoft Agent Framework 1.0 Python packages against a Microsoft Foundry project.

## Quick start

```bash
cd companion
uv sync
uv run maf-course doctor
uv run maf-course list
uv run maf-course run 1 --approve
```

Then run the rest:

```bash
uv run maf-course run 2
uv run maf-course run 3 --approve
uv run maf-course run 4 --approve
```

Without `--approve`, actions that need human approval prompt in an interactive terminal. In a non-interactive terminal they are denied by default, which is the safe behavior.

No `uv`? Use the standard library directly:

```bash
cd companion
PYTHONPATH=src python -m maf_course run 1 --approve
```

## Week-to-lab map

| Week | Tutorial | Companion module | Command |
| --- | --- | --- | --- |
| 1 | Agents, tools, sessions, approvals, safety | `src/maf_course/week1_agent.py` | `maf-course run 1` |
| 2 | RAG, MCP-shaped tools, evaluation | `src/maf_course/week2_grounding.py` | `maf-course run 2` |
| 3 | Typed workflows, approval pause, checkpoints | `src/maf_course/week3_workflow.py` | `maf-course run 3` |
| 4 | Handoff capstone, traces, idempotency, routing | `src/maf_course/week4_capstone.py` | `maf-course run 4` |

### What each lab demonstrates

**Week 1 — Order agent**
- `get_order_status` and `issue_refund` with schema-level validation.
- Multi-turn session state: the second turn recalls the order ID from the first.
- Approval gating: without a human decision, the refund is not executed.
- Idempotency: replaying the same write returns the original result instead of charging twice.
- Trace events appended as JSONL.

**Week 2 — Grounded policy agent**
- Lexical retrieval over policy documents with citations.
- An "answer only from retrieved evidence" loop that refuses unsupported questions.
- A local, protocol-shaped MCP tool catalog (`list_tools`, `call_tool`) — not a real MCP transport.
- Local evaluation with per-item keyword checks, tool-called checks, and refusal checks.

**Week 3 — Invoice workflow**
- Typed executors: `normalize → screen → approval → ledger`.
- Deterministic risk screening (wire transfer or amount ≥ $10,000).
- A human approval pause with `ApprovalRequired`.
- Checkpoints after every completed executor; resume skips completed steps.
- An idempotent invoice ledger.

**Week 4 — Support copilot capstone**
- Triage and handoff routing across policy, order, refund, and human-queue agents.
- Citations for policy answers, tools for order facts.
- Approval-gated, idempotent refunds.
- JSONL execution trace and persisted session state.

State, traces, and checkpoints are written to `.maf-course-state/` by default. Override it with `--state-dir` or `MAF_COURSE_STATE_DIR`.

## Optional live track

The live examples use the actual Agent Framework Python API and a Microsoft Foundry project.

```bash
cd companion
cp .env.example .env
# Fill in FOUNDRY_PROJECT_ENDPOINT and FOUNDRY_MODEL.
az login
uv sync --extra live
uv run maf-course doctor
```

Then:

```bash
uv run maf-course live hello      # basic Agent + FoundryChatClient
uv run maf-course live tools      # @tool function calling
uv run maf-course live harness    # create_harness_agent
uv run maf-course live workflow   # SequentialBuilder writer -> reviewer
```

Live requirements:

- Python 3.11+ (current Agent Framework Python packages).
- `agent-framework` and `azure-identity` from the `live` extra.
- A Foundry project endpoint and model deployment.
- An authenticated Azure CLI session, or an equivalent credential.

The live examples are intentionally short and mirror the tutorial. The offline test suite does not call Azure.

## Tests

```bash
cd companion
uv sync --extra dev
uv run pytest
```

Or without installing anything:

```bash
cd companion
PYTHONPATH=src python -m unittest discover -s tests -v
```

The tests cover validation, approval gating, idempotency, session recall, retrieval, refusals, workflow checkpoints/resume, routing, traces, and CLI flows.

## Layout

```text
companion/
├── pyproject.toml
├── .env.example
├── README.md
├── src/maf_course/
│   ├── cli.py
│   ├── config.py
│   ├── data.py
│   ├── store.py
│   ├── week1_agent.py
│   ├── week2_grounding.py
│   ├── week3_workflow.py
│   ├── week4_capstone.py
│   └── live.py
└── tests/
```

## Relationship to the real framework

The offline labs use a deterministic stand-in for the model so the whole course is runnable without cloud access. The live track imports the real packages lazily and fails with install/configuration guidance when they are absent. For the authoritative API, follow the tutorial links and the official docs at <https://learn.microsoft.com/en-us/agent-framework/>.
