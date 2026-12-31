import tempfile
import unittest
from pathlib import Path

from maf_course.store import StateStore
from maf_course.week4_capstone import SupportCopilot


class Week4CapstoneTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = StateStore(Path(self.tmp.name))
        self.approved = SupportCopilot(self.store, approval_handler=lambda _tool, _args: True)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_policy_question_routes_to_rag_with_citations(self) -> None:
        response = self.approved.handle("What is the return window for unused items?")
        self.assertEqual(response.route, "policy_agent")
        self.assertIn("30 days", response.text)
        self.assertTrue(response.citations)
        self.assertEqual(response.tool_calls, ["search_policies"])

    def test_order_question_uses_order_tool(self) -> None:
        response = self.approved.handle("Where is ORD-1042?")
        self.assertEqual(response.route, "order_agent")
        self.assertIn("shipped", response.text)
        self.assertEqual(response.tool_calls, ["get_order_status"])

    def test_refund_is_gated_and_idempotent(self) -> None:
        first = self.approved.handle("ORD-1042 is late; refund my shipping fee.")
        second = self.approved.handle("ORD-1042 is late; refund my shipping fee.")

        self.assertEqual(first.approval_status, "approved")
        self.assertIn("shipping refund was issued", first.text)
        self.assertIn("idempotency key prevented a duplicate", second.text)
        ledger = self.store.read_json("refunds.json", {})
        self.assertEqual(len(ledger), 1)

    def test_refund_without_approval_is_pending(self) -> None:
        copilot = SupportCopilot(self.store)
        response = copilot.handle("ORD-1042 is late; refund my shipping fee.")
        self.assertEqual(response.approval_status, "pending")
        self.assertIn("no money moved", response.text)
        self.assertEqual(self.store.read_json("refunds.json", {}), {})

    def test_unknown_request_hands_off_to_human(self) -> None:
        response = self.approved.handle("Can you repair the bicycle frame?")
        self.assertEqual(response.route, "human_queue")
        self.assertIn("human specialist", response.text)

    def test_trace_is_written(self) -> None:
        self.approved.handle("Where is ORD-1042?")
        trace = self.store.path("trace.jsonl").read_text(encoding="utf-8")
        self.assertIn("run_started", trace)
        self.assertIn("tool_result", trace)


if __name__ == "__main__":
    unittest.main()
