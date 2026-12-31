"""Environment and optional dependency checks for the live Agent Framework track."""

from __future__ import annotations

import importlib.util
import os
import sys
from dataclasses import dataclass


@dataclass(frozen=True)
class DoctorReport:
    python_version: str
    agent_framework_installed: bool
    azure_identity_installed: bool
    foundry_endpoint_configured: bool
    foundry_model_configured: bool
    offline_ready: bool = True

    @property
    def live_ready(self) -> bool:
        return (
            self.agent_framework_installed
            and self.azure_identity_installed
            and self.foundry_endpoint_configured
            and self.foundry_model_configured
        )


def _installed(module_name: str) -> bool:
    try:
        return importlib.util.find_spec(module_name) is not None
    except (ImportError, ModuleNotFoundError, ValueError):
        return False


def check_environment() -> DoctorReport:
    return DoctorReport(
        python_version=sys.version.split()[0],
        agent_framework_installed=_installed("agent_framework"),
        azure_identity_installed=_installed("azure.identity"),
        foundry_endpoint_configured=bool(os.environ.get("FOUNDRY_PROJECT_ENDPOINT")),
        foundry_model_configured=bool(os.environ.get("FOUNDRY_MODEL")),
    )
