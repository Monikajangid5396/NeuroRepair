import hashlib
import json
import re
import subprocess
import threading
import uuid

from dataclasses import dataclass
from pathlib import Path


DOCKER = [
    "docker",
    "--host",
    "unix:///var/run/docker.sock",
]

IMAGE = "python:3.12-slim"
MARKER = "NEUROREPAIR_TEST_RESULT:"


HARNESS = r'''
import hashlib
import json
import sys
import unittest

sys.path.insert(0, "/workspace")

def flatten(suite):
    for item in suite:
        if isinstance(item, unittest.TestSuite):
            yield from flatten(item)
        else:
            yield item

suite = unittest.defaultTestLoader.discover(
    "/workspace/tests",
    pattern="test*.py",
)

ids = sorted(test.id() for test in flatten(suite))

if len(ids) > 5000 or len(ids) != len(set(ids)):
    raise SystemExit(2)

result = unittest.TestResult()
suite.run(result)

summary = {
    "tests_run": result.testsRun,
    "test_id_hash": hashlib.sha256(
        json.dumps(ids).encode("utf-8")
    ).hexdigest(),
    "failures": len(result.failures),
    "errors": len(result.errors),
    "skipped": len(result.skipped),
    "expected_failures": len(result.expectedFailures),
    "unexpected_successes": len(result.unexpectedSuccesses),
}

print(
    "\nNEUROREPAIR_TEST_RESULT:" +
    json.dumps(summary),
    flush=True,
)

raise SystemExit(0 if result.wasSuccessful() else 1)
'''


@dataclass(frozen=True)
class TestExecution:
    status: str
    tests_run: int = 0
    test_id_hash: str = ""
    failures: int = 0
    errors: int = 0
    skipped: int = 0
    expected_failures: int = 0
    unexpected_successes: int = 0


class DockerTestRunner:

    def __init__(self, timeout: int = 30):

        if type(timeout) is not int or not 1 <= timeout <= 120:
            raise ValueError("Invalid execution timeout.")

        self.timeout = timeout

    def resolve_image(self) -> str:

        result = subprocess.run(
            DOCKER + [
                "image", "inspect",
                "--format", "{{.Id}}",
                IMAGE,
            ],
            capture_output=True,
            text=True,
            timeout=15,
            check=True,
        )

        image_id = result.stdout.strip()

        if not re.fullmatch(
            r"sha256:[0-9a-f]{64}",
            image_id,
        ):
            raise RuntimeError("Invalid Docker image ID.")

        return image_id

    def run(
        self,
        workspace: Path,
        image_id: str,
    ) -> TestExecution:

        if not re.fullmatch(
            r"sha256:[0-9a-f]{64}",
            image_id,
        ):
            return TestExecution("error")

        name = "neurorepair-" + uuid.uuid4().hex

        command = DOCKER + [
            "run",
            "--rm",
            "--name", name,
            "--pull=never",
            "--network", "none",
            "--read-only",
            "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges=true",
            "--user", "65534:65534",
            "--memory", "384m",
            "--memory-swap", "384m",
            "--cpus", "1",
            "--pids-limit", "64",
            "--shm-size", "16m",
            "--log-driver", "none",
            "--tmpfs",
            "/tmp:rw,noexec,nosuid,nodev,size=32m",
            "--env", "HOME=/tmp",
            "--workdir", "/workspace",
            "--mount",
            f"type=bind,source={workspace},"
            "target=/workspace,readonly",
            "--entrypoint", "python",
            image_id,
            "-I",
            "-B",
            "-c",
            HARNESS,
        ]

        output = bytearray()
        process = None
        reader = None

        def drain():
            try:
                while True:
                    data = process.stdout.read(4096)

                    if not data:
                        break

                    output.extend(data)

                    if len(output) > 65536:
                        del output[:-65536]
            except (OSError, ValueError):
                pass

        try:
            process = subprocess.Popen(
                command,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
            )

            reader = threading.Thread(
                target=drain,
                daemon=True,
            )

            reader.start()

            returncode = process.wait(
                timeout=self.timeout,
            )

            reader.join(timeout=5)

            if reader.is_alive():
                return TestExecution("error")

            text = output.decode(
                "utf-8",
                errors="replace",
            )

            lines = [
                line[len(MARKER):]
                for line in text.splitlines()
                if line.startswith(MARKER)
            ]

            if len(lines) != 1:
                return TestExecution("error")

            data = json.loads(lines[0])

            fields = {
                "tests_run",
                "test_id_hash",
                "failures",
                "errors",
                "skipped",
                "expected_failures",
                "unexpected_successes",
            }

            if set(data) != fields:
                return TestExecution("error")

            counts = fields - {"test_id_hash"}

            if any(
                type(data[key]) is not int
                or not 0 <= data[key] <= 5000
                for key in counts
            ):
                return TestExecution("error")

            if not isinstance(data["test_id_hash"], str):
                return TestExecution("error")

            if not re.fullmatch(
                r"[0-9a-f]{64}",
                data["test_id_hash"],
            ):
                return TestExecution("error")

            if any(
                data[key] > data["tests_run"]
                for key in counts - {"tests_run"}
            ):
                return TestExecution("error")

            unsuccessful = (
                data["failures"]
                + data["errors"]
                + data["unexpected_successes"]
            )

            expected_exit = 1 if unsuccessful else 0

            if returncode != expected_exit:
                return TestExecution("error")

            return TestExecution(
                status="completed",
                **data,
            )

        except subprocess.TimeoutExpired:

            return TestExecution("timeout")

        except (
            OSError,
            ValueError,
            TypeError,
            subprocess.SubprocessError,
        ):

            return TestExecution("error")

        finally:

            if process is not None:

                if process.poll() is None:
                    process.kill()

                    try:
                        process.wait(timeout=5)
                    except subprocess.TimeoutExpired:
                        pass

                try:
                    subprocess.run(
                        DOCKER + ["rm", "-f", name],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=15,
                        check=False,
                    )
                except (OSError, subprocess.SubprocessError):
                    pass

                if reader is not None:
                    reader.join(timeout=2)

                if process.stdout is not None:
                    process.stdout.close()
