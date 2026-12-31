"""Week 2 lab: retrieval, citations, an MCP-shaped tool surface, and local evaluation."""

from __future__ import annotations

import re
from collections.abc import Callable, Iterable
from dataclasses import dataclass, field
from typing import Any

from .data import POLICIES, PolicyDoc

STOPWORDS = {
    "a", "an", "and", "are", "can", "do", "does", "for", "how", "i", "is", "it",
    "my", "of", "on", "or", "the", "this", "to", "what", "when", "where", "with", "you",
}


def tokenize(text: str) -> set[str]:
    return {token for token in re.findall(r"[a-z0-9]+", text.lower()) if token not in STOPWORDS}


class PolicyRetriever:
    """A tiny lexical retriever; enough to make retrieval failures visible."""

    def __init__(self, docs: Iterable[PolicyDoc] = POLICIES) -> None:
        self.docs = tuple(docs)

    def search(self, query: str, *, top: int = 2) -> list[PolicyDoc]:
        query_tokens = tokenize(query)
        scored: list[tuple[int, PolicyDoc]] = []
        for doc in self.docs:
            title_tokens = tokenize(f"{doc.title} {' '.join(doc.tags)}")
            body_tokens = tokenize(doc.text)
            score = len(query_tokens & title_tokens) * 3 + len(query_tokens & body_tokens)
            if score:
                scored.append((score, doc))
        scored.sort(key=lambda pair: (-pair[0], pair[1].doc_id))
        return [doc for _, doc in scored[:top]]


@dataclass
class GroundedAnswer:
    text: str
    citations: list[dict[str, str]] = field(default_factory=list)
    tool_calls: list[str] = field(default_factory=list)


class PolicyAgent:
    """Offline RAG loop: always call search, answer only from retrieved text."""

    def __init__(self, retriever: PolicyRetriever | None = None) -> None:
        self.retriever = retriever or PolicyRetriever()

    def answer(self, question: str) -> GroundedAnswer:
        docs = self.retriever.search(question, top=2)
        if not docs:
            return GroundedAnswer(
                text="I could not find a policy that answers that question.",
                citations=[],
                tool_calls=["search_policies"],
            )
        best = docs[0]
        citations = [{"title": doc.title, "url": doc.url} for doc in docs]
        text = f"According to {best.title}: {best.text} Source: {best.url}"
        return GroundedAnswer(text=text, citations=citations, tool_calls=["search_policies"])


class LocalMCPServer:
    """A protocol-shaped local tool server, not a real MCP transport.

    It exposes list/call methods and JSON-style schemas so you can see how an MCP
    server presents tools. Swap it for Agent Framework's MCP tools for real traffic.
    """

    def __init__(self, retriever: PolicyRetriever | None = None) -> None:
        self.retriever = retriever or PolicyRetriever()

    def list_tools(self) -> list[dict[str, Any]]:
        return [
            {
                "name": "search_policies",
                "description": "Search the Contoso policy knowledge base.",
                "inputSchema": {
                    "type": "object",
                    "properties": {
                        "query": {"type": "string", "description": "Natural-language policy question"},
                    },
                    "required": ["query"],
                },
            }
        ]

    def call_tool(self, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        if name != "search_policies":
            return {"error": f"unknown tool: {name}"}
        query = arguments.get("query")
        if not isinstance(query, str) or not query.strip():
            return {"error": "query must be a non-empty string"}
        docs = self.retriever.search(query)
        return {
            "content": [
                {"type": "text", "text": f"{doc.title}: {doc.text} ({doc.url})"} for doc in docs
            ]
        }


@dataclass
class EvalItem:
    query: str
    answer: str
    tool_calls: list[str]
    expected_keywords: tuple[str, ...] = ()
    expect_refusal: bool = False


Check = Callable[[EvalItem], bool]


@dataclass
class EvalResult:
    total: int
    passed: int
    details: list[dict[str, Any]]

    @property
    def passed_all(self) -> bool:
        return self.total > 0 and self.passed == self.total


def keyword_check(*keywords: str) -> Check:
    """Require the expected keywords (per item, or the supplied fallback list)."""

    def check(item: EvalItem) -> bool:
        expected = item.expected_keywords or keywords
        answer = item.answer.lower()
        return all(keyword.lower() in answer for keyword in expected)

    return check


def refusal_check() -> Check:
    def check(item: EvalItem) -> bool:
        if not item.expect_refusal:
            return True
        return "could not find" in item.answer.lower()

    return check


def tool_called_check(*tool_names: str) -> Check:
    def check(item: EvalItem) -> bool:
        return all(name in item.tool_calls for name in tool_names)

    return check


def evaluate(items: list[EvalItem], checks: dict[str, Check]) -> EvalResult:
    details = []
    passed = 0
    for item in items:
        outcomes = {name: check(item) for name, check in checks.items()}
        item_passed = all(outcomes.values())
        passed += int(item_passed)
        details.append({"query": item.query, "passed": item_passed, "checks": outcomes})
    return EvalResult(total=len(items), passed=passed, details=details)


def demo_questions() -> list[str]:
    return [
        "What is the return window for unused items?",
        "What delivery commitment applies to Gold customers?",
        "Does a refund require approval?",
        "How long do I have to return opened electronics?",
        "What is the warranty on a bicycle frame?",
    ]
