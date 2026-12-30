import asyncio
import unittest

import httpx

from fastapi import HTTPException

from app.routes.projects import (
    forward_project_request,
)


PROJECT = {
    "repository_id": "a" * 32,
    "name": "Example",
    "file_count": 1,
    "source_bytes": 30,
    "mode": "analysis-only",
    "execution_enabled": False,
}


def duplicate(projects):

    return {
        "detail": {
            "code": "DUPLICATE_PROJECT",
            "existing_projects": projects,
        }
    }


class ProjectIdentityProxyTests(unittest.TestCase):

    def forward(self, payload, action="register"):

        transport = httpx.MockTransport(
            lambda request: httpx.Response(
                409,
                json=payload,
            )
        )

        return asyncio.run(
            forward_project_request(
                "POST",
                f"/api/projects/{action}",
                "test-token",
                b"{}",
                transport=transport,
            )
        )

    def test_duplicate_folder_response_preserved(self):

        with self.assertRaises(HTTPException) as error:

            self.forward(duplicate([PROJECT]))

        self.assertEqual(error.exception.status_code, 409)

        self.assertEqual(
            error.exception.detail["existing_projects"],
            [PROJECT],
        )

    def test_duplicate_zip_response_preserved(self):

        with self.assertRaises(HTTPException) as error:

            self.forward(
                duplicate([PROJECT]),
                "register-zip",
            )

        self.assertEqual(error.exception.status_code, 409)

        self.assertEqual(
            error.exception.detail["code"],
            "DUPLICATE_PROJECT",
        )

    def test_capacity_response_remains_distinct(self):

        with self.assertRaises(HTTPException) as error:

            self.forward({
                "detail": "Project registry is full."
            })

        self.assertEqual(error.exception.status_code, 409)

        self.assertIsInstance(
            error.exception.detail,
            str,
        )

    def test_invalid_identifier_rejected(self):

        with self.assertRaises(HTTPException) as error:

            self.forward(duplicate([
                {
                    **PROJECT,
                    "repository_id": "../unsafe",
                }
            ]))

        self.assertEqual(error.exception.status_code, 502)

    def test_extra_source_data_is_not_forwarded(self):

        with self.assertRaises(HTTPException) as error:

            self.forward(duplicate([
                {
                    **PROJECT,
                    "root": "/private/path",
                    "source": "private source code",
                }
            ]))

        self.assertEqual(error.exception.status_code, 409)

        self.assertEqual(
            error.exception.detail["existing_projects"],
            [PROJECT],
        )


if __name__ == "__main__":
    unittest.main()
