"""Week 4 capstone: a support copilot with triage handoffs, RAG, and gated refunds."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

from .store import StateStore
from .week1_agent import ORDER_PATTERN, AgentSession, OrderTools, ToolError
from .week2_grounding import PolicyAgent

ApprovalHandler = Callable[[str, dict[str, Any]], bool | None]


@dataclass
class CapstoneResponse:
    text: str
    route: str
    handoffs: list[str] = field(default_factory=list)
    citations: list[dict[str, str]] = field(default_factory=list)
    tool_calls: list[str] = field(default_factory=list)
    approval_status: str | None = None
    session: AgentSession | None = None


class SupportCopilot:
    """Offline stand-in for a triage + specialist handoff orchestration."""

    def __init__(
        self,
        store: StateStore,
        *,
        approval_handler: ApprovalHandler | None = None,
    ) -> None:
        self.store = store
        self.tools = OrderTools(store)
        self.policy_agent = PolicyAgent()
        self.approval_handler = approval_handler
        self.session = AgentSession.create("capstone-session")

    def _trace(self, event: str, **fields: Any) -> None:
        self.store.append_trace({"event": event, "session_id": self.session.session_id, **fields})

    @staticmethod
    def classify(text: str) -> str:
        lower = text.lower()
        has_order = bool(ORDER_PATTERN.search(text.upper()))
        policy_words = ("policy", "return", "window", "sla", "how long", "restocking", "require", "approval")
        if not has_order and any(word in lower for word in policy_words):
            return "policy_agent"
        if has_order and "refund" in lower:
            return "refund_agent"
        if has_order:
            return "order_agent"
        if "refund" in lower:
            return "refund_agent"
        if any(word in lower for word in policy_words):
            return "policy_agent"
        return "human_queue"

    def _status_text(self, order_id: str, status: dict[str, Any]) -> str:
        fee = status["refund_fee_cents"] / 100
        return (
            f"Order {order_id} is {status['status']}. Estimated delivery: {status['eta']}. "
            f"It is marked {'late' if status['late'] else 'on time'}; the shipping fee is ${fee:.2f}."
        )

    def handle(
        self,
        user_text: str,
        *,
        approval_handler: ApprovalHandler | None = None,
    ) -> CapstoneResponse:
        self.session.messages.append({"role": "user", "text": user_text})
        self._trace("run_started", input=user_text)
        route = self.classify(user_text)
        handoffs = [f"triage -> {route}"]
        self._trace("handoff", source="triage", target=route)

        if route == "policy_agent":
            grounded = self.policy_agent.answer(user_text)
            response = CapstoneResponse(
                text=grounded.text,
                route=route,
                handoffs=handoffs,
                citations=grounded.citations,
                tool_calls=grounded.tool_calls,
                session=self.session,
            )
        elif route == "order_agent":
            response = self._order_response(user_text, route, handoffs)
        elif route == "refund_agent":
            response = self._refund_response(user_text, route, handoffs, approval_handler)
        else:
            response = CapstoneResponse(
                text="I am not confident this is safe to automate. I am handing the conversation to a human specialist.",
                route=route,
                handoffs=handoffs,
                session=self.session,
            )

        self.session.messages.append({"role": "assistant", "text": response.text})
        self.store.write_json("session.json", self.session.to_dict())
        self._trace("run_completed", route=route, output=response.text)
        return response

    def _order_response(self, text: str, route: str, handoffs: list[str]) -> CapstoneResponse:
        match = ORDER_PATTERN.search(text.upper())
        if match is None:
            return CapstoneResponse(
                text="Please provide the order ID in the form ORD-1234.",
                route=route,
                handoffs=handoffs,
                session=self.session,
            )
        order_id = match.group(0)
        self.session.state["last_order_id"] = order_id
        self._trace("tool_call", tool="get_order_status", arguments={"order_id": order_id})
        try:
            status = self.tools.get_order_status(order_id)
        except ToolError as exc:
            return CapstoneResponse(text=f"I could not look up {order_id}: {exc}", route=route, handoffs=handoffs, session=self.session)
        self._trace("tool_result", tool="get_order_status", result=status)
        return CapstoneResponse(
            text=self._status_text(order_id, status),
            route=route,
            handoffs=handoffs,
            tool_calls=["get_order_status"],
            session=self.session,
        )

    def _refund_response(
        self,
        text: str,
        route: str,
        handoffs: list[str],
        approval_handler: ApprovalHandler | None,
    ) -> CapstoneResponse:
        match = ORDER_PATTERN.search(text.upper())
        order_id = match.group(0) if match else self.session.state.get("last_order_id")
        if not order_id:
            return CapstoneResponse(
                text="Please provide the order ID in the form ORD-1234 so I can check refund eligibility.",
                route=route,
                handoffs=handoffs,
                session=self.session,
            )
        self.session.state["last_order_id"] = order_id
        self._trace("tool_call", tool="get_order_status", arguments={"order_id": order_id})
        try:
            status = self.tools.get_order_status(order_id)
        except ToolError as exc:
            return CapstoneResponse(text=f"I could not look up {order_id}: {exc}", route=route, handoffs=handoffs, tool_calls=["get_order_status"], session=self.session)
        self._trace("tool_result", tool="get_order_status", result=status)

        summary = self._status_text(order_id, status)
        if not (status["late"] and status["refund_eligible"]):
            return CapstoneResponse(
                text=summary + " This order is not eligible for a late-delivery shipping refund.",
                route=route,
                handoffs=handoffs,
                tool_calls=["get_order_status"],
                session=self.session,
            )

        arguments = {
            "order_id": order_id,
            "amount_cents": status["refund_fee_cents"],
            "reason": "late_delivery",
            "idempotency_key": f"refund:{order_id}:{status['refund_fee_cents']}",
        }
        handler = approval_handler or self.approval_handler
        self._trace("approval_request", tool="issue_refund", arguments=arguments)
        decision = handler("issue_refund", arguments) if handler else None
        if decision is None:
            self._trace("approval_pending", tool="issue_refund")
            return CapstoneResponse(
                text=summary + " The refund needs human approval. The run is paused; no money moved.",
                route=route,
                handoffs=handoffs,
                tool_calls=["get_order_status", "issue_refund"],
                approval_status="pending",
                session=self.session,
            )
        if not decision:
            self._trace("approval_rejected", tool="issue_refund")
            return CapstoneResponse(
                text=summary + " The refund was not approved. No money moved.",
                route=route,
                handoffs=handoffs,
                tool_calls=["get_order_status", "issue_refund"],
                approval_status="rejected",
                session=self.session,
            )

        self._trace("approval_approved", tool="issue_refund")
        self._trace("tool_call", tool="issue_refund", arguments=arguments)
        try:
            result = self.tools.issue_refund(**arguments)
        except ToolError as exc:
            self._trace("tool_error", tool="issue_refund", error=str(exc))
            return CapstoneResponse(
                text=summary + f" The refund could not be issued: {exc}.",
                route=route,
                handoffs=handoffs,
                tool_calls=["get_order_status", "issue_refund"],
                approval_status="approved",
                session=self.session,
            )
        self._trace("tool_result", tool="issue_refund", result=result)

        if result.get("duplicate"):
            suffix = " That refund was already processed; the idempotency key prevented a duplicate."
        else:
            suffix = f" A ${result['amount_cents'] / 100:.2f} shipping refund was issued."
        return CapstoneResponse(
            text=summary + suffix,
            route=route,
            handoffs=handoffs,
            tool_calls=["get_order_status", "issue_refund"],
            approval_status="approved",
            session=self.session,
        )


def demo_queries() -> list[str]:
    return [
        "What is the return window for unused items?",
        "Where is ORD-1042?",
        "ORD-1042 is late; refund my shipping fee.",
        "Can you repair the bicycle frame?",
    ]
