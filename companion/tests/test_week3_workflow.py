import tempfile
import unittest
from pathlib import Path

from maf_course.store import StateStore
from maf_course.week3_workflow import ApprovalRequired, InvoiceWorkflow, RawInvoice


class Week3WorkflowTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.store = StateStore(Path(self.tmp.name))
        self.workflow = InvoiceWorkflow(self.store)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def test_low_risk_invoice_skips_approval_and_records(self) -> None:
        result = self.workflow.run(
            RawInvoice("INV-1001", "Contoso Office", 120_000, "Monthly office supplies")
        )
        self.assertEqual(result.case.risk, "low")
        self.assertTrue(result.case.approved)
        self.assertEqual(result.case.ledger_status, "recorded")
        ids = [event.executor_id for event in result.events if event.type == "executor_completed"]
        self.assertEqual(ids, ["normalize", "screen", "approval", "ledger"])

    def test_high_risk_invoice_pauses_without_approval(self) -> None:
        raw = RawInvoice("INV-2002", "Northwind", 1_250_000, "Wire transfer for equipment")
        with self.assertRaises(ApprovalRequired):
            self.workflow.run(raw)
        checkpoint = self.store.read_json("invoice_checkpoint.json", {})
        self.assertEqual(checkpoint["completed"], ["normalize", "screen"])
        self.assertEqual(self.store.read_json("invoices.json", {}), {})

    def test_high_risk_invoice_resumes_with_approval(self) -> None:
        raw = RawInvoice("INV-2002", "Northwind", 1_250_000, "Wire transfer for equipment")
        with self.assertRaises(ApprovalRequired):
            self.workflow.run(raw)

        result = self.workflow.run(raw, approval_handler=lambda _case: True, resume=True)
        self.assertEqual(result.case.ledger_status, "recorded")
        completed = [event.executor_id for event in result.events if event.type == "executor_completed"]
        self.assertEqual(completed, ["approval", "ledger"])
        self.assertIn("INV-2002", self.store.read_json("invoices.json", {}))

    def test_rejection_does_not_write_ledger(self) -> None:
        raw = RawInvoice("INV-2003", "Northwind", 1_250_000, "Wire transfer")
        result = self.workflow.run(raw, approval_handler=lambda _case: False)
        self.assertEqual(result.case.ledger_status, "rejected")
        self.assertEqual(self.store.read_json("invoices.json", {}), {})

    def test_ledger_is_idempotent_on_rerun(self) -> None:
        raw = RawInvoice("INV-1004", "Contoso Office", 50_000, "Paper")
        first = self.workflow.run(raw)
        second = self.workflow.run(raw)
        self.assertEqual(first.case.ledger_status, "recorded")
        self.assertEqual(second.case.ledger_status, "already_recorded")


if __name__ == "__main__":
    unittest.main()
