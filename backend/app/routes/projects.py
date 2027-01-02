import asyncio

from fastapi import Query

from app.services.repair_activity import (
    ActivityLimitError,
    repair_activity_store,
)

from app.core.config import get_lab_token
import hmac
import os
import re

import httpx

from fastapi import APIRouter, HTTPException, Request, Response


router = APIRouter(
    prefix="/api/projects",
    tags=["Local Projects"],
)

from app.core.config import AI_ENGINE_URL as ENGINE_URL
MAX_UPLOAD_BODY = 3 * 1024 * 1024


def authorize_proxy(request: Request) -> str:

    token = get_lab_token()

    if not token:
        raise HTTPException(503, "Project service unavailable.")

    supplied = request.headers.get(
        "X-NeuroRepair-Lab-Token", ""
    )

    if not hmac.compare_digest(
        supplied.encode("utf-8"),
        token.encode("utf-8"),
    ):
        raise HTTPException(401, "Local proxy authorization required.")

    return token


def validate_duplicate_response(data):

    if not isinstance(data, dict):
        return None

    detail = data.get("detail")

    if (
        not isinstance(detail, dict)
        or detail.get("code") != "DUPLICATE_PROJECT"
    ):
        return None

    projects = detail.get("existing_projects")

    if (
        not isinstance(projects, list)
        or not 1 <= len(projects) <= 4
    ):
        raise HTTPException(
            502, "Invalid duplicate-project response."
        )

    validated = []
    ids = set()
    names = set()

    for item in projects:

        if not isinstance(item, dict):
            raise HTTPException(
                502, "Invalid duplicate-project response."
            )

        repository_id = item.get("repository_id")
        name = item.get("name")
        file_count = item.get("file_count")
        source_bytes = item.get("source_bytes")

        if (
            not isinstance(repository_id, str)
            or not re.fullmatch(r"[0-9a-f]{32}", repository_id)
            or repository_id in ids
            or not isinstance(name, str)
            or not 1 <= len(name) <= 80
            or not name.strip()
            or any(not char.isprintable() for char in name)
            or type(file_count) is not int
            or not 1 <= file_count <= 128
            or type(source_bytes) is not int
            or not 0 <= source_bytes <= 2 * 1024 * 1024
            or item.get("mode") != "analysis-only"
            or item.get("execution_enabled") is not False
        ):
            raise HTTPException(
                502, "Invalid duplicate-project response."
            )

        ids.add(repository_id)
        names.add(name)

        validated.append({
            "repository_id": repository_id,
            "name": name,
            "file_count": file_count,
            "source_bytes": source_bytes,
            "mode": "analysis-only",
            "execution_enabled": False,
        })

    if len(names) != 1:

        raise HTTPException(
            502, "Inconsistent duplicate-project response."
        )

    return {
        "code": "DUPLICATE_PROJECT",
        "message": "An identical project is already registered.",
        "existing_projects": validated,
    }


async def forward_project_request(
    method: str,
    endpoint: str,
    token: str,
    body: bytes | None = None,
    *,
    transport=None,
):

    adaptive_request = endpoint.endswith(
        "/adaptive-repair"
    )

    analysis_request = endpoint.endswith(
        (
            "/analyze",
            "/localize",
            "/propose-patch",
            "/verify-behavior",
            "/adaptive-repair",
        )
    )

    request_timeout = (
        300.0 if adaptive_request
        else 150.0 if analysis_request
        else 30.0
    )

    try:

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(
                request_timeout,
                connect=5.0,
            ),
            trust_env=False,
            follow_redirects=False,
            transport=transport,
        ) as client:

            upstream = await client.request(
                method,
                ENGINE_URL + endpoint,
                headers={
                    "X-NeuroRepair-Lab-Token": token,
                    "Content-Type": "application/json",
                },
                content=body,
            )

    except httpx.TimeoutException:

        raise HTTPException(
            504, "Project service timed out."
        ) from None

    except httpx.RequestError:

        raise HTTPException(
            503, "Project service unavailable."
        ) from None

    errors = {
        401: "Project engine authorization failed.",
        404: "Repository not found. Import the project again.",
        409: "Another analysis is running."
        if analysis_request
        else "Project registry is full.",
        413: "Project exceeds request limits.",
        504: "Project analysis timed out.",
        415: "JSON upload required.",
        422: "Invalid project files or metadata.",
        503: "Project engine unavailable.",
    }

    if (
        upstream.status_code == 409
        and method == "POST"
        and endpoint in (
            "/api/projects/register",
            "/api/projects/register-zip",
        )
    ):

        try:

            data = upstream.json()

        except ValueError:

            raise HTTPException(
                502, "Invalid project engine response."
            ) from None

        duplicate = validate_duplicate_response(data)

        if duplicate is not None:

            raise HTTPException(
                409,
                detail=duplicate,
                headers={"Cache-Control": "no-store"},
            )

    if adaptive_request:

        if upstream.status_code == 409:

            raise HTTPException(
                409,
                "Adaptive repair is busy or this proposal "
                "has already been used. A fresh proposal "
                "may be required.",
            )

        if upstream.status_code == 422:

            raise HTTPException(
                422,
                "Invalid reviewed cases or unsupported "
                "adaptive repair target.",
            )

    if upstream.status_code not in (200, 201):

        raise HTTPException(
            upstream.status_code
            if upstream.status_code in errors else 502,
            errors.get(
                upstream.status_code,
                "Project engine returned an error.",
            ),
        )

    try:
        upstream.json()

    except ValueError:

        raise HTTPException(
            502, "Invalid project engine response."
        ) from None

    return Response(
        content=upstream.content,
        status_code=upstream.status_code,
        media_type="application/json",
        headers={"Cache-Control": "no-store"},
    )


@router.post("/register")
async def register_project(request: Request):
    return await forward_upload(request, "/api/projects/register")


@router.post("/register-zip")
async def register_archive(request: Request):
    return await forward_upload(request, "/api/projects/register-zip")


async def forward_upload(request: Request, endpoint: str):

    token = authorize_proxy(request)

    content_type = request.headers.get(
        "content-type", ""
    ).split(";")[0].strip().lower()

    if content_type != "application/json":
        raise HTTPException(415, "JSON upload required.")

    body = bytearray()

    async for chunk in request.stream():

        if len(body) + len(chunk) > MAX_UPLOAD_BODY:
            raise HTTPException(413, "Project upload too large.")

        body.extend(chunk)

    return await forward_project_request(
        "POST",
        endpoint,
        token,
        bytes(body),
    )


@router.get("")
async def list_projects(request: Request):

    token = authorize_proxy(request)

    return await forward_project_request(
        "GET",
        "/api/projects",
        token,
    )


@router.get("/storage")
async def project_storage_status(request: Request):

    token = authorize_proxy(request)

    return await forward_project_request(
        "GET",
        "/api/projects/storage",
        token,
    )


async def forward_management(
    request: Request,
    repository_id: str,
    action: str,
):

    token = authorize_proxy(request)

    if not re.fullmatch(r"[0-9a-f]{32}", repository_id):
        raise HTTPException(404, "Repository not found.")

    if action not in ("rename", "delete"):
        raise HTTPException(404, "Invalid project action.")

    content_type = request.headers.get(
        "content-type", ""
    ).split(";")[0].strip().lower()

    if content_type != "application/json":
        raise HTTPException(415, "JSON request required.")

    body = bytearray()

    async for chunk in request.stream():

        if len(body) + len(chunk) > 2048:
            raise HTTPException(413, "Request too large.")

        body.extend(chunk)

    return await forward_project_request(
        "POST",
        f"/api/projects/{repository_id}/{action}",
        token,
        bytes(body),
    )


@router.post("/{repository_id}/rename")
async def rename_project(
    repository_id: str,
    request: Request,
):

    return await forward_management(
        request,
        repository_id,
        "rename",
    )


@router.post("/{repository_id}/delete")
async def delete_project(
    repository_id: str,
    request: Request,
):

    return await forward_management(
        request,
        repository_id,
        "delete",
    )


@router.get("/{repository_id}/files")
async def list_files(
    repository_id: str,
    request: Request,
):

    token = authorize_proxy(request)

    if not re.fullmatch(r"[0-9a-f]{32}", repository_id):
        raise HTTPException(404, "Repository not found.")

    return await forward_project_request(
        "GET",
        f"/api/projects/{repository_id}/files",
        token,
    )


@router.post("/{repository_id}/analyze")
async def analyze_project(
    repository_id: str,
    request: Request,
):

    token = authorize_proxy(request)

    if not re.fullmatch(r"[0-9a-f]{32}", repository_id):
        raise HTTPException(404, "Repository not found.")

    content_type = request.headers.get(
        "content-type", ""
    ).split(";")[0].strip().lower()

    if content_type != "application/json":
        raise HTTPException(415, "JSON request required.")

    body = bytearray()

    async for chunk in request.stream():

        if len(body) + len(chunk) > 8192:
            raise HTTPException(413, "Question is too large.")

        body.extend(chunk)

    return await forward_project_request(
        "POST",
        f"/api/repository/projects/{repository_id}/analyze",
        token,
        bytes(body),
    )



MAX_REPAIR_REPORT_BODY = 300 * 1024
MAX_ADAPTIVE_REQUEST_BODY = 32 * 1024


async def forward_project_repair(
    repository_id: str,
    request: Request,
    action: str,
):

    token = authorize_proxy(request)

    if not re.fullmatch(r"[0-9a-f]{32}", repository_id):
        raise HTTPException(404, "Repository not found.")

    if action not in {
        "localize",
        "propose-patch",
        "verify-behavior",
        "adaptive-repair",
    }:
        raise HTTPException(404, "Unsupported project action.")

    content_type = request.headers.get(
        "content-type", ""
    ).split(";")[0].strip().lower()

    if content_type != "application/json":
        raise HTTPException(415, "JSON request required.")

    body = bytearray()

    body_limit = (
        MAX_ADAPTIVE_REQUEST_BODY
        if action == "adaptive-repair"
        else MAX_REPAIR_REPORT_BODY
    )

    async for chunk in request.stream():

        if len(body) + len(chunk) > body_limit:
            raise HTTPException(413, "Repair request is too large.")

        body.extend(chunk)

    try:
        request_id = repair_activity_store.start(
            repository_id, action
        )
    except ActivityLimitError:
        raise HTTPException(
            429, "Repair activity capacity exhausted."
        ) from None

    try:
        result = await forward_project_request(
            "POST",
            f"/api/repository/projects/{repository_id}/{action}",
            token,
            bytes(body),
        )

    except asyncio.CancelledError:
        repair_activity_store.finish(
            request_id, "cancelled"
        )
        raise

    except HTTPException as exc:
        repair_activity_store.finish(
            request_id, "failed", exc.status_code
        )
        exc.headers = {
            **(exc.headers or {}),
            "X-NeuroRepair-Request-Id": request_id,
        }
        raise

    except Exception:
        repair_activity_store.finish(
            request_id, "failed", 500
        )
        raise

    repair_activity_store.finish(
        request_id, "completed", result.status_code
    )

    result.headers[
        "X-NeuroRepair-Request-Id"
    ] = request_id

    return result


@router.post("/{repository_id}/localize")
async def localize_project(
    repository_id: str,
    request: Request,
):
    return await forward_project_repair(
        repository_id,
        request,
        "localize",
    )


@router.post("/{repository_id}/propose-patch")
async def propose_project_patch(
    repository_id: str,
    request: Request,
):
    return await forward_project_repair(
        repository_id,
        request,
        "propose-patch",
    )



@router.post("/{repository_id}/verify-behavior")
async def verify_project_behavior(
    repository_id: str,
    request: Request,
):

    return await forward_project_repair(
        repository_id,
        request,
        "verify-behavior",
    )


@router.post("/{repository_id}/adaptive-repair")
async def adaptive_project_repair(
    repository_id: str,
    request: Request,
):

    return await forward_project_repair(
        repository_id,
        request,
        "adaptive-repair",
    )


@router.get("/{repository_id}/activity")
async def project_activity(
    repository_id: str,
    request: Request,
    limit: int = Query(20, ge=1, le=100),
):
    authorize_proxy(request)

    if not re.fullmatch(r"[0-9a-f]{32}", repository_id):
        raise HTTPException(404, "Repository not found.")

    return {
        "repository_id": repository_id,
        "storage_mode": "session",
        "activity": repair_activity_store.list_project(
            repository_id, limit=limit
        ),
    }
