"""Bounded metadata-only tracking for project repair requests."""

from collections import OrderedDict
from dataclasses import asdict, dataclass, replace
from datetime import datetime, timezone
from threading import Lock
from uuid import uuid4

import re


ALLOWED_OPERATIONS = frozenset({
    "localize",
    "propose-patch",
    "verify-behavior",
    "adaptive-repair",
})

MAX_ACTIVITY = 256


def timestamp():

    return datetime.now(
        timezone.utc
    ).isoformat()


@dataclass(frozen=True, slots=True)
class RepairActivity:

    request_id: str
    repository_id: str
    operation: str
    status: str
    started_at: str
    finished_at: str | None = None
    http_status: int | None = None


class ActivityLimitError(Exception):
    pass


class RepairActivityStore:

    def __init__(self, capacity=MAX_ACTIVITY):

        if type(capacity) is not int or capacity < 1:
            raise ValueError("Invalid activity capacity.")

        self.capacity = capacity
        self.records = OrderedDict()
        self.lock = Lock()

    def start(self, repository_id, operation):

        if not re.fullmatch(
            r"[0-9a-f]{32}",
            repository_id,
        ):
            raise ValueError("Invalid repository identifier.")

        if operation not in ALLOWED_OPERATIONS:
            raise ValueError("Invalid repair operation.")

        with self.lock:

            if len(self.records) >= self.capacity:

                removable = next(
                    (
                        key
                        for key, item in self.records.items()
                        if item.status != "running"
                    ),
                    None,
                )

                if removable is None:
                    raise ActivityLimitError(
                        "Repair activity capacity exhausted."
                    )

                del self.records[removable]

            request_id = uuid4().hex

            item = RepairActivity(
                request_id=request_id,
                repository_id=repository_id,
                operation=operation,
                status="running",
                started_at=timestamp(),
            )

            self.records[request_id] = item

            return request_id

    def finish(
        self,
        request_id,
        status,
        http_status=None,
    ):

        if status not in {
            "completed",
            "failed",
            "cancelled",
        }:
            raise ValueError("Invalid terminal state.")

        if status == "completed" and (
            type(http_status) is not int
            or not 200 <= http_status < 300
        ):
            raise ValueError("Invalid completion status.")

        if status == "failed" and (
            type(http_status) is not int
            or not 400 <= http_status <= 599
        ):
            raise ValueError("Invalid failure status.")

        if status == "cancelled" and http_status is not None:
            raise ValueError("Cancelled request has no HTTP status.")

        with self.lock:

            item = self.records.get(request_id)

            if item is None:
                return

            if item.status != "running":
                return

            self.records[request_id] = replace(
                item,
                status=status,
                finished_at=timestamp(),
                http_status=http_status,
            )

    def list_project(
        self,
        repository_id,
        limit=20,
    ):

        if not re.fullmatch(
            r"[0-9a-f]{32}",
            repository_id,
        ):
            raise ValueError("Invalid repository identifier.")

        if type(limit) is not int or not 1 <= limit <= 100:
            raise ValueError("Invalid activity limit.")

        with self.lock:

            return [
                asdict(item)
                for item in reversed(self.records.values())
                if item.repository_id == repository_id
            ][:limit]


repair_activity_store = RepairActivityStore()
