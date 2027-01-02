"""Local proxy authentication for configured repository routes."""

import hmac

from starlette.datastructures import Headers
from starlette.responses import JSONResponse

from app.core.config import (
    get_lab_token,
    local_proxy_required,
)


class LocalProxyAuthMiddleware:

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):

        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        path = scope.get("path", "")

        protected = (
            path == "/api/repository"
            or path.startswith("/api/repository/")
        )

        if (
            not protected
            or not local_proxy_required()
            or scope.get("method") == "OPTIONS"
        ):
            return await self.app(scope, receive, send)

        expected = get_lab_token()

        if not expected:

            response = JSONResponse(
                status_code=503,
                content={
                    "detail": "Local proxy is not configured."
                },
                headers={"Cache-Control": "no-store"},
            )

            return await response(scope, receive, send)

        headers = Headers(scope=scope)

        supplied = headers.get(
            "X-NeuroRepair-Lab-Token",
            "",
        )

        if not hmac.compare_digest(
            supplied.encode("utf-8"),
            expected.encode("utf-8"),
        ):

            response = JSONResponse(
                status_code=401,
                content={
                    "detail": "Local proxy authorization required."
                },
                headers={"Cache-Control": "no-store"},
            )

            return await response(scope, receive, send)

        return await self.app(scope, receive, send)
