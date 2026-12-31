import tempfile
import unittest
from pathlib import Path

from maf_course.store import StateStore
from maf_course.week1_agent import AgentSession, OrderAgent, OrderTools, ToolError


class Week1AgentTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = StateStore(Path(self.tmp.name))
        self.tools = OrderTools(self.store)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_order_lookup_validates_and_returns_small_result(self) -> None:
        result = self.tools.get_order_status("ORD-1042")
        self.assertEqual(result["status"], "shipped")
        self.assertTrue(result["late"])

    def test_invalid_order_id_is_rejected_before_lookup(self) -> None:
        with self.assertRaises(ToolError):
            self.tools.get_order_status("'; DROP TABLE orders; --")

    def test_session_remembers_last_order_across_turns(self) -> None:
        session = AgentSession.create("test-session")
        agent = OrderAgent(self.tools, session=session)

        first = agent.run("Where is ORD-1042?")
        self.assertIn("shipped", first.text)
        self.assertEqual(session.state["last_order_id"], "ORD-1042")

        second = agent.run("It is late. Please refund the shipping fee.")
        self.assertTrue(second.tool_calls[-1].name == "issue_refund")

    def test_refund_without_approval_is_not_executed(self) -> None:
        agent = OrderAgent(self.tools, session=AgentSession.create("no-approval"))
        agent.run("Where is ORD-1042?")
        response = agent.run("It is late. Please refund the shipping fee.")

        refund_call = response.tool_calls[-1]
        self.assertIsNone(refund_call.approved)
        self.assertFalse(refund_call.executed)
        self.assertEqual(self.store.read_json("refunds.json", {}), {})

    def test_approved_refund_is_idempotent(self) -> None:
        agent = OrderAgent(
            self.tools,
            session=AgentSession.create("approved"),
            approval_handler=lambda _name, _args: True,
        )
        agent.run("Where is ORD-1042?")
        first = agent.run("It is late. Please refund the shipping fee.")
        second = agent.run("Please refund it again.")

        self.assertIn("shipping refund was issued", first.text)
        self.assertIn("idempotency key prevented a duplicate", second.text)
        ledger = self.store.read_json("refunds.json", {})
        self.assertEqual(len(ledger), 1)
        self.assertEqual(next(iter(ledger.values()))["amount_cents"], 1200)

    def test_rejected_refund_moves_no_money(self) -> None:
        agent = OrderAgent(
            self.tools,
            session=AgentSession.create("rejected"),
            approval_handler=lambda _name, _args: False,
        )
        agent.run("Where is ORD-1042?")
        response = agent.run("It is late. Please refund the shipping fee.")

        self.assertIn("was not approved", response.text)
        self.assertEqual(self.store.read_json("refunds.json", {}), {})


if __name__ == "__main__":
    unittest.main()
