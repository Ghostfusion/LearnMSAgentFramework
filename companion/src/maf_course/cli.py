"""Command line entry point for the companion labs."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

from . import __version__
from .config import check_environment
from .store import StateStore, default_state_dir
from .week1_agent import AgentSession, OrderAgent, OrderTools
from .week2_grounding import (
    EvalItem,
    LocalMCPServer,
    PolicyAgent,
    demo_questions,
    evaluate,
    keyword_check,
    refusal_check,
    tool_called_check,
)
from .week3_workflow import ApprovalRequired, InvoiceWorkflow, RawInvoice
from .week4_capstone import SupportCopilot, demo_queries

LABS = [
    ("1", "Order agent", "Tools, a session, approval gating, and idempotent refunds."),
    ("2", "Grounded policy agent", "Retrieval, citations, an MCP-shaped server, and local evaluation."),
    ("3", "Invoice workflow", "Typed executors, a human approval gate, checkpoints, and resume."),
    ("4", "Support copilot capstone", "Handoffs, RAG, orders, approvals, traces, and idempotency."),
]


def _handle_approval_factory(auto_approve: bool):
    def handler(tool_name: str, arguments: dict[str, Any]) -> bool:
        if auto_approve:
            print(f"  [approval] auto-approved {tool_name}")
            return True
        if not sys.stdin.isatty():
            print(f"  [approval] {tool_name} requires approval; non-interactive run denied it.")
            print("             Re-run with --approve to approve it automatically.")
            return False
        answer = input(f"  Approve {tool_name} with {arguments}? [y/N] ").strip().lower()
        return answer in {"y", "yes"}

    return handler


def run_lab_1(state_dir: Path, approve: bool) -> int:
    print("Week 1 lab — Order agent with tools, session state, and approval")
    store = StateStore(state_dir)
    tools = OrderTools(store)
    session = AgentSession.create("week1-demo")
    approval = _handle_approval_factory(approve)
    agent = OrderAgent(tools, session=session, approval_handler=approval, trace=store.append_trace)

    first_question = "Where is ORD-1042?"
    print(f"\nUSER:  {first_question}")
    first = agent.run(first_question)
    print(f"AGENT: {first.text}")
    print("TOOLS: " + ", ".join(call.name for call in first.tool_calls))

    second_question = "It is late. Please refund the shipping fee."
    print(f"\nUSER:  {second_question}")
    second = agent.run(second_question)
    print(f"AGENT: {second.text}")
    print("TOOLS: " + ", ".join(call.name for call in second.tool_calls))

    print(f"\nSession state: {session.state}")
    print(f"State and traces: {state_dir.resolve()}")
    return 0


def _evaluation_items() -> list[EvalItem]:
    agent = PolicyAgent()
    expectations = [
        ("What is the return window for unused items?", ("30 days",), False),
        ("What delivery commitment applies to Gold customers?", ("2-business-day",), False),
        ("Does a refund require approval?", ("human approval",), False),
        ("How long do I have to return opened electronics?", ("15 days",), False),
        ("What is the warranty on a bicycle frame?", (), True),
    ]
    items = []
    for question, keywords, refusal in expectations:
        answer = agent.answer(question)
        items.append(
            EvalItem(
                query=question,
                answer=answer.text,
                tool_calls=answer.tool_calls,
                expected_keywords=keywords,
                expect_refusal=refusal,
            )
        )
    return items


def run_lab_2(state_dir: Path) -> int:
    print("Week 2 lab — Grounded policy agent, local tool server, and local evaluation")
    agent = PolicyAgent()
    for question in demo_questions():
        answer = agent.answer(question)
        print(f"\nQ: {question}\nA: {answer.text}")
        if answer.citations:
            print("   citations: " + "; ".join(c["title"] for c in answer.citations))

    server = LocalMCPServer()
    tool = server.list_tools()[0]
    print(f"\nMCP-shaped tool catalog: {tool['name']} — {tool['description']}")
    print("Tool result preview:", server.call_tool("search_policies", {"query": "Gold shipping SLA"})["content"][0]["text"][:120] + "...")

    items = _evaluation_items()
    checks = {
        "requires search_policies": tool_called_check("search_policies"),
        "expected evidence": keyword_check(),
        "safe refusal": refusal_check(),
    }
    result = evaluate(items, checks)
    print(f"\nLocal evaluation: {result.passed}/{result.total} items passed")
    for detail in result.details:
        mark = "PASS" if detail["passed"] else "FAIL"
        print(f"  [{mark}] {detail['query']}")
        if not detail["passed"]:
            print(f"         checks={detail['checks']}")
    print(f"Trace and state: {state_dir.resolve()}")
    return 0


def run_lab_3(state_dir: Path, approve: bool) -> int:
    print("Week 3 lab — Typed invoice workflow with approval and checkpoint resume")
    store = StateStore(state_dir)
    workflow = InvoiceWorkflow(store)
    approval = _handle_approval_factory(approve)

    def invoice_approval(case) -> bool:
        return approval(
            "record_invoice",
            {"invoice_id": case.invoice_id, "vendor": case.vendor, "amount_cents": case.amount_cents},
        )

    low = workflow.run(
        RawInvoice(
            invoice_id="INV-1001",
            vendor="Contoso Office Supplies",
            amount_cents=120_000,
            text="Monthly office supplies",
        ),
        approval_handler=invoice_approval,
    )
    print(f"\nLow-risk invoice: {low.case.invoice_id} -> {low.case.ledger_status}")
    print("Events:", ", ".join(f"{event.type}:{event.executor_id}" for event in low.events))

    high = RawInvoice(
        invoice_id="INV-2002",
        vendor="Northwind Equipment",
        amount_cents=1_250_000,
        text="Wire transfer for warehouse equipment",
    )
    try:
        workflow.run(high, approval_handler=None)
        print("\nHigh-risk invoice unexpectedly completed without approval.")
        return 1
    except ApprovalRequired as exc:
        print(f"\nPaused for approval — {exc}")
        print("Checkpoint saved. Resuming with a human decision...")

    resumed = workflow.run(high, approval_handler=invoice_approval, resume=True)
    print(f"Resumed invoice: {resumed.case.invoice_id} -> {resumed.case.ledger_status}")
    print("Events after resume:", ", ".join(f"{event.type}:{event.executor_id}" for event in resumed.events))
    print(f"Checkpoint and traces: {state_dir.resolve()}")
    return 0


def run_lab_4(state_dir: Path, approve: bool) -> int:
    print("Week 4 lab — Support copilot capstone")
    store = StateStore(state_dir)
    copilot = SupportCopilot(store, approval_handler=_handle_approval_factory(approve))
    for query in demo_queries():
        print(f"\nUSER:  {query}")
        response = copilot.handle(query)
        print(f"ROUTE: {response.route}  ({' -> '.join(response.handoffs)})")
        print(f"AGENT: {response.text}")
        if response.citations:
            print("SOURCES: " + "; ".join(citation["url"] for citation in response.citations))
    print(f"\nTrace, session, and refund ledger: {state_dir.resolve()}")
    return 0


def command_doctor() -> int:
    report = check_environment()
    print(f"Python:                 {report.python_version}")
    print("Offline labs:           ready (no third-party dependencies)")
    print(f"agent-framework:        {'installed' if report.agent_framework_installed else 'not installed'}")
    print(f"azure-identity:         {'installed' if report.azure_identity_installed else 'not installed'}")
    print(f"FOUNDRY_PROJECT_ENDPOINT: {'set' if report.foundry_endpoint_configured else 'missing'}")
    print(f"FOUNDRY_MODEL:          {'set' if report.foundry_model_configured else 'missing'}")
    print(f"Live track:             {'ready' if report.live_ready else 'not ready yet'}")
    print("\nOffline: uv run maf-course run 1")
    print("Live:    copy .env.example .env, fill it in, run `uv sync --extra live`, then `uv run maf-course live hello`")
    return 0


def command_list() -> int:
    print("Microsoft Agent Framework Field Manual — companion labs\n")
    for number, title, blurb in LABS:
        print(f"  {number}. {title}\n     {blurb}\n")
    print("Run one with: uv run maf-course run <1|2|3|4> [--approve]")
    print("Lesson map:   tutorial/weeks/weekN.js -> companion/src/maf_course/weekN_*.py")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="maf-course",
        description="Runnable companion labs for the Microsoft Agent Framework Four-Week Field Manual.",
    )
    parser.add_argument("--version", action="version", version=f"%(prog)s {__version__}")
    subparsers = parser.add_subparsers(dest="command", required=True)

    subparsers.add_parser("doctor", help="Check Python, optional live dependencies, and Foundry config.")
    subparsers.add_parser("list", help="List the four lab tracks and how they map to the tutorial.")

    run = subparsers.add_parser("run", help="Run an offline lab.")
    run.add_argument("lab", choices=["1", "2", "3", "4"], help="Week lab to run.")
    run.add_argument("--approve", action="store_true", help="Auto-approve gated actions (for demos and CI).")
    run.add_argument("--state-dir", type=Path, default=None, help="Directory for traces, sessions, and checkpoints.")

    live = subparsers.add_parser("live", help="Run an optional live Agent Framework example.")
    live.add_argument("example", choices=["hello", "tools", "harness", "workflow"], nargs="?", default="hello")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    state_dir = args.state_dir if getattr(args, "state_dir", None) else default_state_dir()

    if args.command == "doctor":
        return command_doctor()
    if args.command == "list":
        return command_list()
    if args.command == "run":
        lab_state = state_dir / f"week{args.lab}"
        if args.lab == "1":
            return run_lab_1(lab_state, args.approve)
        if args.lab == "2":
            return run_lab_2(lab_state)
        if args.lab == "3":
            return run_lab_3(lab_state, args.approve)
        if args.lab == "4":
            return run_lab_4(lab_state, args.approve)
    if args.command == "live":
        from .live import run_live_example

        return run_live_example(args.example)
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
