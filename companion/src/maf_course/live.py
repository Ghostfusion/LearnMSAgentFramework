"""Optional live examples. Install the `live` extra and configure Microsoft Foundry.

These examples follow the current Agent Framework 1.0 Python surface. They are not
exercised by the offline test suite because they require an Azure model deployment.
"""

from __future__ import annotations

import asyncio
import importlib.util
import os
import sys


def _installed(module_name: str) -> bool:
    try:
        return importlib.util.find_spec(module_name) is not None
    except (ImportError, ModuleNotFoundError, ValueError):
        return False


def _missing_live_dependencies() -> list[str]:
    missing = []
    if not _installed("agent_framework"):
        missing.append("agent-framework")
    if not _installed("azure.identity"):
        missing.append("azure-identity")
    return missing


def _prepare_environment() -> None:
    try:
        from dotenv import load_dotenv
    except ImportError:
        return
    load_dotenv()


def _require_configuration() -> bool:
    missing = [
        name
        for name in ("FOUNDRY_PROJECT_ENDPOINT", "FOUNDRY_MODEL")
        if not os.environ.get(name)
    ]
    if missing:
        print("Missing environment variables: " + ", ".join(missing))
        print("Copy companion/.env.example to companion/.env, fill it in, and run `az login`.")
        return False
    return True


def _foundry_client():
    from agent_framework.foundry import FoundryChatClient
    from azure.identity import AzureCliCredential

    return FoundryChatClient(
        project_endpoint=os.environ["FOUNDRY_PROJECT_ENDPOINT"],
        model=os.environ["FOUNDRY_MODEL"],
        credential=AzureCliCredential(),
    )


async def _hello() -> None:
    from agent_framework import Agent

    agent = Agent(
        client=_foundry_client(),
        name="HelloAgent",
        instructions="You are a concise, friendly assistant. If you are unsure, say so.",
    )
    result = await agent.run("What is the largest city in France?")
    print(result.text)


async def _tools() -> None:
    from agent_framework import Agent, tool

    @tool(approval_mode="never_require")
    def get_order_status(order_id: str) -> str:
        """Return the current status for a demo order."""
        if not order_id.startswith("ORD-"):
            raise ValueError("order_id must start with ORD-")
        return '{"order_id":"ORD-1042","status":"shipped","eta":"2026-12-30","late":true}'

    agent = Agent(
        client=_foundry_client(),
        name="OrderAgent",
        instructions="Use get_order_status for order questions. Do not guess order facts.",
        tools=[get_order_status],
    )
    result = await agent.run("Where is ORD-1042?")
    print(result.text)


async def _harness() -> None:
    from agent_framework import create_harness_agent

    agent = create_harness_agent(
        client=_foundry_client(),
        name="ResearchAgent",
        agent_instructions="You break research tasks into steps and report verified results.",
        disable_file_memory=True,
        disable_web_search=True,
    )
    session = agent.create_session()
    first = await agent.run("Plan a comparison of two commuter e-bikes.", session=session)
    print(first.text)
    second = await agent.run("Turn that plan into a short checklist.", session=session)
    print(second.text)


async def _workflow() -> None:
    from agent_framework import Agent
    from agent_framework.orchestrations import SequentialBuilder

    client = _foundry_client()
    writer = Agent(
        client=client,
        name="writer",
        instructions="Write one punchy tagline from the brief.",
    )
    reviewer = Agent(
        client=client,
        name="reviewer",
        instructions="Critique the tagline against the brief in two sentences.",
    )
    workflow = SequentialBuilder(participants=[writer, reviewer]).build()
    events = await workflow.run("A budget-friendly e-bike for city commuters.")
    outputs = events.get_outputs()
    if outputs:
        print(outputs[-1])


EXAMPLES = {
    "hello": _hello,
    "tools": _tools,
    "harness": _harness,
    "workflow": _workflow,
}


def run_live_example(example: str) -> int:
    _prepare_environment()
    missing = _missing_live_dependencies()
    if missing:
        print("Live mode needs optional dependencies: " + ", ".join(missing))
        print("From the companion directory run: uv sync --extra live")
        return 1
    if not _require_configuration():
        return 1
    runner = EXAMPLES.get(example)
    if runner is None:
        print(f"Unknown live example: {example}. Choose from: {', '.join(EXAMPLES)}")
        return 2
    asyncio.run(runner())
    return 0


if __name__ == "__main__":
    selected = sys.argv[1] if len(sys.argv) > 1 else "hello"
    raise SystemExit(run_live_example(selected))
