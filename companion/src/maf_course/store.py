"""File-backed state for offline labs: traces, checkpoints, and idempotent refunds."""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any


def default_state_dir() -> Path:
    return Path(os.environ.get("MAF_COURSE_STATE_DIR", ".maf-course-state"))


@dataclass
class StateStore:
    """Tiny JSON/JSONL store. Tests pass a temporary directory."""

    root: Path

    def __post_init__(self) -> None:
        self.root = Path(self.root)
        self.root.mkdir(parents=True, exist_ok=True)

    def path(self, name: str) -> Path:
        return self.root / name

    def read_json(self, name: str, default: Any) -> Any:
        path = self.path(name)
        if not path.exists():
            return default
        try:
            return json.loads(path.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            return default

    def write_json(self, name: str, value: Any) -> None:
        path = self.path(name)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(value, indent=2, sort_keys=True) + "\n", encoding="utf-8")

    def append_trace(self, event: dict[str, Any], name: str = "trace.jsonl") -> None:
        path = self.path(name)
        with path.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(event, sort_keys=True) + "\n")


class RefundLedger:
    """Idempotent refund ledger used to make approval retries safe."""

    def __init__(self, store: StateStore) -> None:
        self.store = store
        self.name = "refunds.json"

    def issue(
        self,
        *,
        order_id: str,
        amount_cents: int,
        reason: str,
        idempotency_key: str,
    ) -> dict[str, Any]:
        records: dict[str, dict[str, Any]] = self.store.read_json(self.name, {})
        if idempotency_key in records:
            return {**records[idempotency_key], "duplicate": True}

        record = {
            "order_id": order_id,
            "amount_cents": amount_cents,
            "reason": reason,
            "idempotency_key": idempotency_key,
            "status": "refunded",
        }
        records[idempotency_key] = record
        self.store.write_json(self.name, records)
        return {**record, "duplicate": False}
