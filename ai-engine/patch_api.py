import os

from pathlib import Path
from threading import Lock
from dataclasses import asdict

from fastapi import APIRouter, Depends

from conversation_api import require_lab_token
from repository_api import api_error, resolve_registered_root

from ai_engine.repository.project_registry import ProjectRegistry

from ai_engine.providers.base import BaseModelProvider
from ai_engine.exceptions import ProviderError

from ai_engine.repository.exceptions import (
    RepositoryError,
    RepositoryLimitError,
    RepositoryIndexError,
)

from ai_engine.bug_localization.schemas import BugReport

from ai_engine.patch_generation.service import (
    PatchGenerationService,
)


def build_patch_router(
    provider: BaseModelProvider,
    registry: ProjectRegistry | None = None,
) -> APIRouter:

    router = APIRouter(
        prefix="/api/repository",
        tags=["Patch Generation"],
        dependencies=[Depends(require_lab_token)],
    )

    service = PatchGenerationService(provider)
    lock = Lock()

    @router.post("/propose-patch")
    def propose_patch(report: BugReport):

        configured_root = os.getenv(
            "NEUROREPAIR_REPOSITORY_ROOT"
        )

        if not configured_root:

            raise api_error(
                503,
                "REPOSITORY_NOT_CONFIGURED",
                "Repository is not configured."
            )

        root = Path(configured_root)

        if not root.is_absolute() or not root.is_dir():

            raise api_error(
                503,
                "REPOSITORY_UNAVAILABLE",
                "Repository is unavailable."
            )

        return propose_root(root, report)

    @router.post("/projects/{repository_id}/propose-patch")
    def propose_registered_patch(
        repository_id: str,
        report: BugReport,
    ):

        root = resolve_registered_root(
            registry,
            repository_id,
        )

        return propose_root(root, report)

    def propose_root(
        root: Path,
        report: BugReport,
    ):

        if not lock.acquire(blocking=False):

            raise api_error(
                409,
                "PATCH_BUSY",
                "Another patch request is running."
            )

        try:

            proposal = service.propose(
                str(root),
                report
            )

            return asdict(proposal)

        except RepositoryLimitError:

            raise api_error(
                413,
                "REPOSITORY_LIMIT_EXCEEDED",
                "Repository exceeds analysis limits."
            ) from None

        except RepositoryIndexError:

            raise api_error(
                500,
                "REPOSITORY_INDEX_ERROR",
                "Unable to build repository index."
            ) from None

        except (RepositoryError, ValueError):

            raise api_error(
                422,
                "PATCH_ANALYSIS_ERROR",
                "Unable to analyse the requested bug."
            ) from None

        except ProviderError as error:

            status_codes = {
                "REQUEST_TIMEOUT": 504,
                "SERVER_UNAVAILABLE": 503,
                "MODEL_OR_ENDPOINT_NOT_FOUND": 503,
            }

            raise api_error(
                status_codes.get(error.code, 502),
                error.code,
                "Unable to generate proposed patch."
            ) from None

        finally:

            lock.release()

    return router
