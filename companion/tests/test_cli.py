import contextlib
import io
import tempfile
import unittest

from maf_course.cli import main


class CompanionCliTests(unittest.TestCase):
    def test_list_command_mentions_all_labs(self) -> None:
        output = io.StringIO()
        with contextlib.redirect_stdout(output):
            code = main(["list"])
        self.assertEqual(code, 0)
        text = output.getvalue()
        for title in ("Order agent", "Grounded policy agent", "Invoice workflow", "Support copilot capstone"):
            self.assertIn(title, text)

    def test_run_week_one_auto_approves_in_ci(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                code = main(["run", "1", "--approve", "--state-dir", tmp])
            self.assertEqual(code, 0)
            self.assertIn("shipping refund was issued", output.getvalue())

    def test_run_week_three_resumes_after_approval(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            output = io.StringIO()
            with contextlib.redirect_stdout(output):
                code = main(["run", "3", "--approve", "--state-dir", tmp])
            self.assertEqual(code, 0)
            text = output.getvalue()
            self.assertIn("Paused for approval", text)
            self.assertIn("Resumed invoice: INV-2002 -> recorded", text)


if __name__ == "__main__":
    unittest.main()
