import unittest

from maf_course.week2_grounding import (
    EvalItem,
    LocalMCPServer,
    PolicyAgent,
    PolicyRetriever,
    evaluate,
    keyword_check,
    refusal_check,
    tool_called_check,
)


class Week2GroundingTests(unittest.TestCase):
    def test_retrieval_finds_returns_policy(self) -> None:
        docs = PolicyRetriever().search("How long do I have to return an unused item?")
        self.assertTrue(docs)
        self.assertEqual(docs[0].doc_id, "returns-refunds")

    def test_policy_answer_contains_citation_and_source(self) -> None:
        answer = PolicyAgent().answer("What delivery commitment applies to Gold customers?")
        self.assertIn("search_policies", answer.tool_calls)
        self.assertIn("2-business-day", answer.text)
        self.assertIn("https://contoso.example", answer.citations[0]["url"])

    def test_unanswerable_question_refuses(self) -> None:
        answer = PolicyAgent().answer("What is the warranty on a bicycle frame?")
        self.assertIn("could not find", answer.text.lower())
        self.assertEqual(answer.citations, [])

    def test_mcp_shaped_server_lists_and_calls_tool(self) -> None:
        server = LocalMCPServer()
        tools = server.list_tools()
        self.assertEqual(tools[0]["name"], "search_policies")
        result = server.call_tool("search_policies", {"query": "refund approval"})
        self.assertTrue(result["content"])
        error = server.call_tool("missing_tool", {})
        self.assertIn("error", error)

    def test_local_evaluator_runs_checks_per_item(self) -> None:
        agent = PolicyAgent()
        questions = [
            ("What is the return window for unused items?", ("30 days",), False),
            ("What is the warranty on a bicycle frame?", (), True),
        ]
        items = []
        for question, keywords, expect_refusal in questions:
            answer = agent.answer(question)
            items.append(
                EvalItem(
                    query=question,
                    answer=answer.text,
                    tool_calls=answer.tool_calls,
                    expected_keywords=keywords,
                    expect_refusal=expect_refusal,
                )
            )
        result = evaluate(
            items,
            {
                "tool": tool_called_check("search_policies"),
                "evidence": keyword_check(),
                "refusal": refusal_check(),
            },
        )
        self.assertTrue(result.passed_all, result.details)


if __name__ == "__main__":
    unittest.main()
