"""Central local backend configuration."""

import os


AI_ENGINE_URL = "http://127.0.0.1:8001"


def get_lab_token() -> str | None:
    return os.getenv("NEUROREPAIR_LAB_TOKEN")


def cloud_enabled() -> bool:
    return os.getenv("NEUROREPAIR_ENABLE_CLOUD") == "1"


def execution_enabled() -> bool:
    return os.getenv("NEUROREPAIR_ENABLE_EXECUTION") == "1"


def local_proxy_required() -> bool:
    return os.getenv("NEUROREPAIR_REQUIRE_LOCAL_PROXY") == "1"
