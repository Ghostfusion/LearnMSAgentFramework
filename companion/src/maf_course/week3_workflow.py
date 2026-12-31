"""Week 3 lab: a typed, checkpointed invoice workflow with a human approval gate.

This is a deliberately small pipeline, not a reimplementation of Agent Framework's
graph runtime. It exposes the same nouns (executors, events, supersteps, checkpoints,
approval pause/resume) so the real WorkflowBuilder APIs are easier to read.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import asdict, dataclass, field, replace
from typing import Any, Protocol

from .store import StateStore

INVOICE_PATTERN = re.compile(r"^INV-\d{4,}$")
ApprovalHandler = Callable[["InvoiceCase"], bool | None]


class ApprovalRequired(RuntimeError):
    """The workflow paused because a human decision is needed."""


@dataclass(frozen=True)
class RawInvoice:
    invoice_id: str
    vendor: str
    amount_cents: int
    text: str


@dataclass
class InvoiceCase:
    invoice_id: str
    vendor: str
    amount_cents: int
    text: str = ""
    risk: str = "unknown"
    reason: str = ""
    approved: bool | None = None
    ledger_status: str = ""


@dataclass
class WorkflowEvent:
    type: str
    executor_id: str
    data: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class WorkflowContext:
    store: StateStore
    approval_handler: ApprovalHandler | None = None
    events: list[WorkflowEvent] = field(default_factory=list)

    def emit(self, event_type: str, executor_id: str, data: dict[str, Any] | None = None) -> None:
        event = WorkflowEvent(type=event_type, executor_id=executor_id, data=data or {})
        self.events.append(event)
        self.store.append_trace({"event": "workflow", **event.to_dict()})


class Executor(Protocol):
    id: str

    def handle(self, case: InvoiceCase, ctx: WorkflowContext) -> InvoiceCase: ...


class NormalizeExecutor:
    id = "normalize"

    def handle(self, case: InvoiceCase, ctx: WorkflowContext) -> InvoiceCase:
        if not INVOICE_PATTERN.fullmatch(case.invoice_id):
            raise ValueError("invoice_id must look like INV-1234")
        if not case.vendor.strip():
            raise ValueError("vendor is required")
        if case.amount_cents <= 0:
            raise ValueError("amount_cents must be positive")
        return replace(case, vendor=case.vendor.strip(), text=" ".join(case.text.split()))


class ScreenExecutor:
    id = "screen"

    def handle(self, case: InvoiceCase, ctx: WorkflowContext) -> InvoiceCase:
        lower = case.text.lower()
        reasons: list[str] = []
        if "wire transfer" in lower or "wire " in lower:
            reasons.append("contains wire transfer")
        if case.amount_cents >= 1_000_000:
            reasons.append("amount is $10,000 or more")
        if reasons:
            return replace(case, risk="high", reason="; ".join(reasons))
        return replace(case, risk="low", reason="passed deterministic checks")


class ApprovalExecutor:
    id = "approval"

    def handle(self, case: InvoiceCase, ctx: WorkflowContext) -> InvoiceCase:
        if case.risk != "high":
            return replace(case, approved=True)
        decision = ctx.approval_handler(case) if ctx.approval_handler else None
        if decision is None:
            raise ApprovalRequired(
                f"Approval is required for {case.invoice_id}: {case.reason}"
            )
        return replace(case, approved=bool(decision))


class LedgerExecutor:
    id = "ledger"

    def handle(self, case: InvoiceCase, ctx: WorkflowContext) -> InvoiceCase:
        if not case.approved:
            return replace(case, ledger_status="rejected")
        ledger: dict[str, dict[str, Any]] = ctx.store.read_json("invoices.json", {})
        if case.invoice_id in ledger:
            return replace(case, ledger_status="already_recorded")
        ledger[case.invoice_id] = {
            "invoice_id": case.invoice_id,
            "vendor": case.vendor,
            "amount_cents": case.amount_cents,
            "approved": True,
        }
        ctx.store.write_json("invoices.json", ledger)
        return replace(case, ledger_status="recorded")


@dataclass
class WorkflowResult:
    case: InvoiceCase
    events: list[WorkflowEvent]


class InvoiceWorkflow:
    """Runs normalize -> screen -> approval -> ledger, checkpointing after every step."""

    name = "invoice_intake"
    checkpoint_name = "invoice_checkpoint.json"

    def __init__(self, store: StateStore) -> None:
        self.store = store
        self.executors: tuple[Executor, ...] = (
            NormalizeExecutor(),
            ScreenExecutor(),
            ApprovalExecutor(),
            LedgerExecutor(),
        )

    def _save_checkpoint(self, completed: list[str], case: InvoiceCase) -> None:
        self.store.write_json(
            self.checkpoint_name,
            {
                "workflow": self.name,
                "completed": completed,
                "case": asdict(case),
            },
        )

    def run(
        self,
        raw: RawInvoice,
        *,
        approval_handler: ApprovalHandler | None = None,
        resume: bool = False,
    ) -> WorkflowResult:
        ctx = WorkflowContext(store=self.store, approval_handler=approval_handler)
        completed: list[str] = []
        case = InvoiceCase(
            invoice_id=raw.invoice_id,
            vendor=raw.vendor,
            amount_cents=raw.amount_cents,
            text=raw.text,
        )

        if resume:
            checkpoint = self.store.read_json(self.checkpoint_name, None)
            if checkpoint and checkpoint.get("workflow") == self.name:
                completed = list(checkpoint.get("completed", []))
                case = InvoiceCase(**checkpoint["case"])
        else:
            self.store.write_json(self.checkpoint_name, {"workflow": self.name, "completed": [], "case": asdict(case)})

        pending = [executor for executor in self.executors if executor.id not in completed]
        for executor in pending:
            ctx.emit("executor_started", executor.id, {"invoice_id": case.invoice_id})
            case = executor.handle(case, ctx)
            completed.append(executor.id)
            self._save_checkpoint(completed, case)
            ctx.emit(
                "executor_completed",
                executor.id,
                {"invoice_id": case.invoice_id, "risk": case.risk, "approved": case.approved, "ledger_status": case.ledger_status},
            )

        ctx.emit("workflow_output", "workflow", {"invoice_id": case.invoice_id, "ledger_status": case.ledger_status})
        return WorkflowResult(case=case, events=ctx.events)
