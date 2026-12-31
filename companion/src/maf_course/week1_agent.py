"""Week 1 lab: a small, deterministic agent loop with tools, a session, and approvals.

This deliberately mirrors Agent Framework concepts without pretending to be the framework:
a model chooses a tool, the harness validates and gates it, and a session carries state.
"""

from __future__ import annotations

import re
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from typing import Any

from .data import ORDERS
from .store import RefundLedger, StateStore

ORDER_PATTERN = re.compile(r"\bORD-\d{4,}\b")
TraceSink = Callable[[dict[str, Any]], None]
ApprovalHandler = Callable[[str, dict[str, Any]], bool | None]


class ToolError(ValueError):
    """Raised when tool arguments or local policy reject an operation."""


@dataclass(frozen=True)
class ToolSpec:
    name: str
    description: str
    requires_approval: bool


@dataclass
class ToolCall:
    name: str
    arguments: dict[str, Any]
    approval_mode: str
    approved: bool | None = None
    executed: bool = False
    result: dict[str, Any] | None = None

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class AgentSession:
    session_id: str
    messages: list[dict[str, str]] = field(default_factory=list)
    state: dict[str, Any] = field(default_factory=dict)

    @classmethod
    def create(cls, session_id: str | None = None) -> AgentSession:
        return cls(session_id=session_id or "session-demo")

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> AgentSession:
        return cls(
            session_id=str(data["session_id"]),
            messages=[dict(message) for message in data.get("messages", [])],
            state=dict(data.get("state", {})),
        )


@dataclass
class AgentResponse:
    text: str
    tool_calls: list[ToolCall]
    session: AgentSession


class OrderTools:
    """Function tools with typed validation, approval metadata, and idempotency."""

    def __init__(self, store: StateStore) -> None:
        self.store = store
        self.ledger = RefundLedger(store)

    @property
    def specs(self) -> tuple[ToolSpec, ...]:
        return (
            ToolSpec(
                name="get_order_status",
                description="Return the current status, delivery estimate, and refund eligibility for an order.",
                requires_approval=False,
            ),
            ToolSpec(
                name="issue_refund",
                description="Refund the shipping fee to the original payment method. Requires human approval.",
                requires_approval=True,
            ),
        )

    def get_order_status(self, order_id: str) -> dict[str, Any]:
        if not isinstance(order_id, str) or not ORDER_PATTERN.fullmatch(order_id):
            raise ToolError("order_id must look like ORD-1234")
        order = ORDERS.get(order_id)
        if order is None:
            raise ToolError(f"unknown order: {order_id}")
        return {
            "order_id": order.order_id,
            "status": order.status,
            "eta": order.eta,
            "late": order.late,
            "refund_eligible": order.refund_eligible,
            "refund_fee_cents": order.refund_fee_cents,
        }

    def issue_refund(
        self,
        *,
        order_id: str,
        amount_cents: int,
        reason: str,
        idempotency_key: str,
    ) -> dict[str, Any]:
        if not isinstance(order_id, str) or not ORDER_PATTERN.fullmatch(order_id):
            raise ToolError("order_id must look like ORD-1234")
        order = ORDERS.get(order_id)
        if order is None:
            raise ToolError(f"unknown order: {order_id}")
        if not order.refund_eligible:
            raise ToolError(f"order {order_id} is not eligible for a refund")
        if not isinstance(amount_cents, int) or isinstance(amount_cents, bool):
            raise ToolError("amount_cents must be an integer")
        if amount_cents <= 0 or amount_cents > order.refund_fee_cents:
            raise ToolError("amount_cents is outside the refundable range")
        if not reason.strip():
            raise ToolError("reason is required")
        if len(idempotency_key) < 8:
            raise ToolError("idempotency_key must be at least 8 characters")
        return self.ledger.issue(
            order_id=order_id,
            amount_cents=amount_cents,
            reason=reason.strip(),
            idempotency_key=idempotency_key,
        )


class OrderAgent:
    """A deterministic stand-in for the model-driven agent in the Week 1 lesson."""

    def __init__(
        self,
        tools: OrderTools,
        *,
        session: AgentSession | None = None,
        approval_handler: ApprovalHandler | None = None,
        trace: TraceSink | None = None,
    ) -> None:
        self.tools = tools
        self.session = session or AgentSession.create()
        self.approval_handler = approval_handler
        self.trace = trace
        self._specs = {spec.name: spec for spec in tools.specs}

    def _emit(self, event: str, **fields: Any) -> None:
        if self.trace:
            self.trace({"event": event, "session_id": self.session.session_id, **fields})

    def _call_tool(
        self,
        name: str,
        arguments: dict[str, Any],
        approval_handler: ApprovalHandler | None,
    ) -> ToolCall:
        spec = self._specs[name]
        call = ToolCall(
            name=name,
            arguments=arguments,
            approval_mode="always_require" if spec.requires_approval else "never_require",
        )
        self._emit("tool_call", tool=name, arguments=arguments)

        if spec.requires_approval:
            handler = approval_handler or self.approval_handler
            self._emit("approval_request", tool=name, arguments=arguments)
            decision = handler(name, arguments) if handler else None
            call.approved = decision
            if decision is None:
                self._emit("approval_pending", tool=name)
                return call
            if not decision:
                self._emit("approval_rejected", tool=name)
                return call
            self._emit("approval_approved", tool=name)

        try:
            handler_fn = getattr(self.tools, name)
            result = handler_fn(**arguments)
        except (ToolError, TypeError, ValueError) as exc:
            call.result = {"error": str(exc)}
            self._emit("tool_error", tool=name, error=str(exc))
            return call

        call.executed = True
        call.result = result
        self._emit("tool_result", tool=name, result=result)
        return call

    def _remember(self, role: str, text: str) -> None:
        self.session.messages.append({"role": role, "text": text})

    def run(
        self,
        user_text: str,
        *,
        approval_handler: ApprovalHandler | None = None,
    ) -> AgentResponse:
        self._remember("user", user_text)
        self._emit("run_started", input=user_text)
        lower = user_text.lower()

        match = ORDER_PATTERN.search(user_text.upper())
        order_id = match.group(0) if match else self.session.state.get("last_order_id")
        if not order_id:
            text = "I need an order ID in the form ORD-1234 before I can check that order."
            self._remember("assistant", text)
            self._emit("run_completed", output=text)
            return AgentResponse(text=text, tool_calls=[], session=self.session)

        self.session.state["last_order_id"] = order_id
        calls: list[ToolCall] = []
        status_call = self._call_tool("get_order_status", {"order_id": order_id}, approval_handler)
        calls.append(status_call)
        status = status_call.result or {}

        if "error" in status:
            text = f"I could not look up {order_id}: {status['error']}."
            self._remember("assistant", text)
            self._emit("run_completed", output=text)
            return AgentResponse(text=text, tool_calls=calls, session=self.session)

        fee = status["refund_fee_cents"]
        summary = (
            f"Order {order_id} is {status['status']}. Estimated delivery: {status['eta']}. "
            f"It is marked {'late' if status['late'] else 'on time'}; the shipping fee is "
            f"${fee / 100:.2f}."
        )

        if "refund" not in lower:
            text = summary
            self._remember("assistant", text)
            self._emit("run_completed", output=text)
            return AgentResponse(text=text, tool_calls=calls, session=self.session)

        if not (status["late"] and status["refund_eligible"]):
            text = summary + " This order is not eligible for a late-delivery shipping refund."
            self._remember("assistant", text)
            self._emit("run_completed", output=text)
            return AgentResponse(text=text, tool_calls=calls, session=self.session)

        refund_call = self._call_tool(
            "issue_refund",
            {
                "order_id": order_id,
                "amount_cents": fee,
                "reason": "late_delivery",
                "idempotency_key": f"refund:{order_id}:{fee}",
            },
            approval_handler,
        )
        calls.append(refund_call)

        if refund_call.approved is None:
            text = summary + " The refund needs human approval. The run is paused; no money moved."
        elif not refund_call.approved:
            text = summary + " The refund was not approved. No money moved."
        elif refund_call.result and "error" in refund_call.result:
            text = summary + f" The refund could not be issued: {refund_call.result['error']}."
        elif refund_call.result and refund_call.result.get("duplicate"):
            text = summary + " That refund was already processed; the idempotency key prevented a duplicate."
        else:
            text = summary + f" A ${fee / 100:.2f} shipping refund was issued."

        self._remember("assistant", text)
        self._emit("run_completed", output=text)
        return AgentResponse(text=text, tool_calls=calls, session=self.session)
