"""Small, deterministic datasets used by the offline companion labs."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Order:
    order_id: str
    status: str
    eta: str
    late: bool
    refund_fee_cents: int
    refund_eligible: bool


ORDERS: dict[str, Order] = {
    "ORD-1042": Order(
        order_id="ORD-1042",
        status="shipped",
        eta="2026-12-30",
        late=True,
        refund_fee_cents=1200,
        refund_eligible=True,
    ),
    "ORD-2001": Order(
        order_id="ORD-2001",
        status="delivered",
        eta="2026-12-20",
        late=False,
        refund_fee_cents=900,
        refund_eligible=True,
    ),
    "ORD-3003": Order(
        order_id="ORD-3003",
        status="processing",
        eta="2027-01-04",
        late=False,
        refund_fee_cents=1500,
        refund_eligible=False,
    ),
}


@dataclass(frozen=True)
class PolicyDoc:
    doc_id: str
    title: str
    url: str
    text: str
    tags: tuple[str, ...] = ()


POLICIES: tuple[PolicyDoc, ...] = (
    PolicyDoc(
        doc_id="returns-refunds",
        title="Contoso Outdoors Return Policy",
        url="https://contoso.example/policies/returns",
        text=(
            "Customers may return any unused item within 30 days of delivery. "
            "Items must include original packaging. Refunds are issued to the original "
            "payment method within 5 business days after inspection."
        ),
        tags=("return", "refund", "30 days", "policy"),
    ),
    PolicyDoc(
        doc_id="shipping-sla",
        title="Contoso Outdoors Shipping SLA",
        url="https://contoso.example/policies/shipping-sla",
        text=(
            "Gold plan customers receive a 2-business-day delivery commitment. "
            "Standard customers receive a 5 to 7 business-day estimate. When a shipment "
            "is marked late, the shipping fee is eligible for refund."
        ),
        tags=("shipping", "sla", "gold", "late", "delivery"),
    ),
    PolicyDoc(
        doc_id="refund-approval",
        title="Refund Approval and Idempotency Policy",
        url="https://contoso.example/policies/refund-approval",
        text=(
            "Every monetary refund requires human approval before execution. "
            "Retries must carry an idempotency key so the payment service can deduplicate "
            "the operation. A rejected refund must not be retried automatically."
        ),
        tags=("refund", "approval", "idempotency", "money"),
    ),
    PolicyDoc(
        doc_id="electronics-returns",
        title="Electronics Return Addendum",
        url="https://contoso.example/policies/electronics-returns",
        text=(
            "Opened electronics may be returned within 15 days of delivery and are subject "
            "to a 15 percent restocking fee. Defective electronics are exempt from the "
            "restocking fee when the defect is reported within 48 hours."
        ),
        tags=("electronics", "return", "15 days", "restocking"),
    ),
)
