import json
import unittest

from unittest.mock import AsyncMock, patch

import httpx

from fastapi import FastAPI, HTTPException, Response

from app.routes import projects


TOKEN = "adaptive-proxy-test-token"

PROJECT_ID = "a" * 32
PROPOSAL_ID = "b" * 32

BODY = {
    "proposal_id": PROPOSAL_ID,
    "confirmed": True,
    "cases": [
        {"args": [200, 20], "expected": 160},
        {"args": [500, 10], "expected": 450},
    ],
}

ENGINE_ENDPOINT = (
    f"/api/repository/projects/{PROJECT_ID}/adaptive-repair"
)

LOCAL_ENDPOINT = (
    f"/api/projects/{PROJECT_ID}/adaptive-repair"
)


class AdaptiveProxyTests(
    unittest.IsolatedAsyncioTestCase
):

    def setUp(self):

        environment = patch.dict(
            "os.environ",
            {"NEUROREPAIR_LAB_TOKEN": TOKEN},
        )

        environment.start()
        self.addCleanup(environment.stop)

        self.app = FastAPI()
        self.app.include_router(projects.router)

    async def post(
        self,
        endpoint=LOCAL_ENDPOINT,
        authorized=True,
        **kwargs,
    ):

        headers = {
            "X-NeuroRepair-Lab-Token": TOKEN
        } if authorized else {}

        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(
                app=self.app
            ),
            base_url="http://testserver",
        ) as client:

            return await client.post(
                endpoint,
                headers=headers,
                **kwargs,
            )

    async def test_exact_adaptive_endpoint(self):

        with patch.object(
            projects,
            "forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            forward.return_value = Response(
                content='{"status":"behavior_passed"}',
                status_code=200,
                media_type="application/json",
            )

            response = await self.post(json=BODY)

            self.assertEqual(response.status_code, 200)

            forward.assert_awaited_once()

            method, endpoint, token, body = (
                forward.await_args.args
            )

            self.assertEqual(method, "POST")
            self.assertEqual(endpoint, ENGINE_ENDPOINT)
            self.assertEqual(token, TOKEN)
            self.assertEqual(json.loads(body), BODY)

    async def test_authorization_required(self):

        with patch.object(
            projects,
            "forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            response = await self.post(
                authorized=False,
                json=BODY,
            )

            self.assertEqual(response.status_code, 401)
            forward.assert_not_awaited()

    async def test_invalid_project_id_rejected(self):

        with patch.object(
            projects,
            "forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            response = await self.post(
                endpoint="/api/projects/invalid/adaptive-repair",
                json=BODY,
            )

            self.assertEqual(response.status_code, 404)
            forward.assert_not_awaited()

    async def test_non_json_request_rejected(self):

        with patch.object(
            projects,
            "forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            response = await self.post(
                content="not json",
            )

            self.assertEqual(response.status_code, 415)
            forward.assert_not_awaited()

    async def test_oversized_adaptive_request_rejected(self):

        with patch.object(
            projects,
            "forward_project_request",
            new_callable=AsyncMock,
        ) as forward:

            response = await self.post(
                json={
                    "oversized": "x" * (33 * 1024)
                },
            )

            self.assertEqual(response.status_code, 413)
            forward.assert_not_awaited()

    async def test_adaptive_timeout_budget(self):

        def handler(request):

            self.assertEqual(
                request.extensions["timeout"]["read"],
                300.0,
            )

            self.assertEqual(
                request.extensions["timeout"]["connect"],
                5.0,
            )

            return httpx.Response(
                200,
                json={"status": "behavior_passed"},
            )

        response = await projects.forward_project_request(
            "POST",
            ENGINE_ENDPOINT,
            TOKEN,
            json.dumps(BODY).encode(),
            transport=httpx.MockTransport(handler),
        )

        self.assertEqual(response.status_code, 200)

    async def test_existing_analysis_timeout_preserved(self):

        def handler(request):

            self.assertEqual(
                request.extensions["timeout"]["read"],
                150.0,
            )

            return httpx.Response(
                200,
                json={"status": "proposed"},
            )

        response = await projects.forward_project_request(
            "POST",
            f"/api/repository/projects/{PROJECT_ID}/propose-patch",
            TOKEN,
            b"{}",
            transport=httpx.MockTransport(handler),
        )

        self.assertEqual(response.status_code, 200)

    async def test_adaptive_conflict_preserved(self):

        transport = httpx.MockTransport(
            lambda request: httpx.Response(
                409,
                json={
                    "detail": {
                        "code": "ADAPTIVE_RUN_USED"
                    }
                },
            )
        )

        with self.assertRaises(HTTPException) as error:

            await projects.forward_project_request(
                "POST",
                ENGINE_ENDPOINT,
                TOKEN,
                b"{}",
                transport=transport,
            )

        self.assertEqual(
            error.exception.status_code,
            409,
        )

        self.assertIn(
            "already been used",
            error.exception.detail,
        )

    async def test_timeout_returns_504(self):

        def handler(request):

            raise httpx.ReadTimeout(
                "Synthetic timeout",
                request=request,
            )

        with self.assertRaises(HTTPException) as error:

            await projects.forward_project_request(
                "POST",
                ENGINE_ENDPOINT,
                TOKEN,
                b"{}",
                transport=httpx.MockTransport(handler),
            )

        self.assertEqual(
            error.exception.status_code,
            504,
        )


if __name__ == "__main__":
    unittest.main()
