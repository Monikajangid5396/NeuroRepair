import argparse
import hashlib
import os
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time

from pathlib import Path

import httpx


TEAM = Path(__file__).resolve().parents[1]

PROCESSES = []


def check_ports():

    for port in (3000, 8000, 8001):

        with socket.socket() as sock:
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)

            try:

                sock.bind(("127.0.0.1", port))

            except OSError:

                raise RuntimeError(
                    f"Port {port} is occupied. "
                    "Stop the previous server."
                ) from None


def check_dependencies(execution):

    if not shutil.which("node"):

        raise RuntimeError(
            "Node.js is not available."
        )

    if not (
        TEAM / "node_modules" / "tsx"
    ).exists():

        raise RuntimeError(
            "Frontend dependencies are unavailable. "
            "Run npm ci first."
        )

    with httpx.Client(
        timeout=5,
        trust_env=False,
    ) as client:

        response = client.get(
            "http://127.0.0.1:11434/api/tags"
        )

        response.raise_for_status()

        models = response.json().get(
            "models",
            [],
        )

        names = {
            item.get("name")
            for item in models
        }

        if "qwen2.5:7b-instruct-q4_K_M" not in names:

            raise RuntimeError(
                "Required Ollama model is missing."
            )

    if execution:

        if not shutil.which("docker"):

            raise RuntimeError(
                "Docker CLI unavailable."
            )

        subprocess.run(
            [
                "docker",
                "--host",
                "unix:///var/run/docker.sock",
                "version",
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            timeout=15,
        )

        subprocess.run(
            [
                "docker",
                "--host",
                "unix:///var/run/docker.sock",
                "image",
                "inspect",
                "python:3.12-slim",
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            timeout=15,
        )


def create_demo(root):

    (root / "tests").mkdir()

    (root / "calculator.py").write_text(
        "def divide(a, b):\n"
        "    return a / b\n"
        "\n"
        "\n"
        "def add(a, b):\n"
        "    return a + b\n",
        encoding="utf-8",
    )

    (root / "health.py").write_text(
        'def health():\n'
        '    return {"status": "ok"}\n',
        encoding="utf-8",
    )

    (root / "tests" / "test_calculator.py").write_text(
        "import unittest\n"
        "from calculator import divide, add\n"
        "\n"
        "class TestCalculator(unittest.TestCase):\n"
        "    def test_zero(self):\n"
        "        self.assertEqual(divide(10, 0), 0)\n"
        "\n"
        "    def test_normal(self):\n"
        "        self.assertEqual(divide(10, 2), 5)\n"
        "\n"
        "    def test_negative(self):\n"
        "        self.assertEqual(divide(-10, 2), -5)\n"
        "\n"
        "    def test_fractional(self):\n"
        "        self.assertEqual(divide(5, 2), 2.5)\n"
        "\n"
        "    def test_add(self):\n"
        "        self.assertEqual(add(3, 4), 7)\n",
        encoding="utf-8",
    )


def start_process(command, directory, environment):

    process = subprocess.Popen(
        command,
        cwd=directory,
        env=environment,
        start_new_session=True,
    )

    PROCESSES.append(process)


def start_servers(environment):

    start_process(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "api_server:app",
            "--host",
            "127.0.0.1",
            "--port",
            "8001",
            "--workers",
            "1",
        ],
        TEAM / "ai-engine",
        environment,
    )

    start_process(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--host",
            "127.0.0.1",
            "--port",
            "8000",
            "--workers",
            "1",
        ],
        TEAM / "backend",
        environment,
    )

    start_process(
        [
            "node",
            "--import",
            "tsx",
            "server.ts",
        ],
        TEAM,
        environment,
    )


def wait_for_services():

    urls = [
        "http://127.0.0.1:8001/health",
        "http://127.0.0.1:8000/health",
        "http://127.0.0.1:3000/neurorepair-local-api/health",
    ]

    with httpx.Client(
        timeout=2,
        trust_env=False,
    ) as client:

        for url in urls:

            for _ in range(60):

                if any(
                    process.poll() is not None
                    for process in PROCESSES
                ):

                    raise RuntimeError(
                        "A NeuroRepair service exited."
                    )

                try:

                    response = client.get(url)

                    if response.status_code == 200:

                        print(
                            url,
                            "READY",
                            flush=True,
                        )

                        break

                except httpx.RequestError:

                    pass

                time.sleep(1)

            else:

                raise RuntimeError(
                    f"Service unavailable: {url}"
                )


def snapshot(root):

    return {

        str(path.relative_to(root)):
            hashlib.sha256(
                path.read_bytes()
            ).hexdigest()

        for path in root.rglob("*")

        if path.is_file()

    }


def smoke_test(root):

    before = snapshot(root)

    try:

        with httpx.Client(
            timeout=240,
            trust_env=False,
        ) as client:

            response = client.post(
                "http://127.0.0.1:3000"
                "/neurorepair-local-api"
                "/api/repository/repair",

                headers={
                    "Origin":
                        "http://127.0.0.1:3000",
                    "X-NeuroRepair-Verify":
                        "1",
                },

                json={
                    "report": {
                        "title":
                            "Division by zero",

                        "description":
                            "Fix calculator.py divide function. "
                            "Return integer 0 for zero divisors. "
                            "Preserve existing behavior otherwise.",

                        "traceback":
                            'Traceback (most recent call last):\n'
                            '  File "calculator.py", line 2, in divide\n'
                            '    return a / b\n'
                            "ZeroDivisionError: division by zero",
                    },

                    "verify": True,
                },
            )

            response.raise_for_status()

            result = response.json()

            print(
                "\nRepair status:",
                result["status"],
            )


            print("\n===== DETAILED REPAIR RESULT =====")

            import json

            print(
                json.dumps(
                    result,
                    indent=2,
                    ensure_ascii=False,
                ),
                flush=True,
            )

            if result["status"] != "verified":

                raise RuntimeError(
                    "Repair verification rejected: "
                    + str(result.get("reason", "Unknown reason"))
                )

            assert result["status"] == "verified"

            assert result["execution_verified"] is True

            assert result["applied"] is False

            proposal = result["proposal"]

            assert proposal["relative_path"] == "calculator.py"

            assert proposal["source_sha256"] == (
                before["calculator.py"]
            )

            baseline = result["verification"]["baseline"]

            patched = result["verification"]["patched"]

            assert baseline["tests_run"] == 5

            assert patched["tests_run"] == 5

            assert baseline["errors"] == 1

            assert baseline["failures"] == 0

            assert patched["errors"] == 0

            assert patched["failures"] == 0

            assert baseline["test_id_hash"] == (
                patched["test_id_hash"]
            )

            print(
                "\nGenerated patch:\n",
                proposal["diff"],
            )

            print(
                "\nBaseline:",
                baseline,
            )

            print(
                "\nPatched:",
                patched,
            )

    finally:

        assert before == snapshot(root), (
            "Demo source content changed."
        )

    print(
        "\nEND-TO-END VERIFICATION: PASSED",
        flush=True,
    )


def cleanup():

    print(
        "\nStopping local NeuroRepair services...",
        flush=True,
    )

    for process in reversed(PROCESSES):

        try:

            os.killpg(
                process.pid,
                signal.SIGTERM,
            )

        except ProcessLookupError:

            pass

    for process in reversed(PROCESSES):

        try:

            process.wait(timeout=10)

        except subprocess.TimeoutExpired:

            try:

                os.killpg(
                    process.pid,
                    signal.SIGKILL,
                )

            except ProcessLookupError:

                pass

            process.wait(timeout=5)

    print("Services stopped.")


def terminate_handler(signum, frame):

    raise KeyboardInterrupt


def main():

    parser = argparse.ArgumentParser(
        description="Run the local NeuroRepair demo."
    )

    parser.add_argument(
        "--enable-execution",
        action="store_true",
        help="Enable Docker execution on trusted demo.",
    )

    parser.add_argument(
        "--smoke",
        action="store_true",
        help="Run the real end-to-end repair test.",
    )

    parser.add_argument(
        "--repository",
        type=Path,
        help="Import a trusted local Python project for analysis.",
    )

    parser.add_argument(
        "--persist-projects",
        action="store_true",
        help="Keep imported projects in private local storage.",
    )

    args = parser.parse_args()

    if args.repository is not None:

        if args.enable_execution or args.smoke:

            parser.error(
                "Imported repositories are analysis-only. "
                "--enable-execution and --smoke are demo-only."
            )

        from local_repository import validate_repository

        args.repository = validate_repository(
            args.repository
        )

    if args.smoke and not args.enable_execution:

        parser.error(
            "--smoke requires --enable-execution"
        )

    signal.signal(
        signal.SIGTERM,
        terminate_handler,
    )

    check_ports()

    check_dependencies(
        args.enable_execution
    )

    with tempfile.TemporaryDirectory(
        prefix="neurorepair-local-demo-"
    ) as temporary:

        root = Path(temporary)

        if args.repository is None:

            create_demo(root)

        else:

            from local_repository import import_local_repository

            summary = import_local_repository(
                args.repository,
                root,
            )

            print("Imported repository:", args.repository)
            print("Snapshot summary:", summary)
            print("Git history: not imported")
            print("Original source: unchanged")
            print("Imported repository mode: analysis-only")

        environment = os.environ.copy()

        environment.update({

            "NEUROREPAIR_REPOSITORY_ROOT":
                str(root),

            "NEUROREPAIR_LAB_TOKEN":
                secrets.token_urlsafe(32),

            "NEUROREPAIR_REQUIRE_LOCAL_PROXY":
                "1",

            "NEUROREPAIR_ENABLE_EXECUTION":
                "1" if args.enable_execution else "0",

            "PORT":
                "3000",

            "NEUROREPAIR_PERSIST_PROJECTS":
                "1" if args.persist_projects else "0",

        })

        if args.repository is not None:

            environment["NEUROREPAIR_ENABLE_CLOUD"] = "0"
            environment["NEUROREPAIR_ENABLE_EXECUTION"] = "0"

            print(
                "Local repository snapshot:",
                root,
                flush=True,
            )

        else:

            print(
                "Trusted demo repository:",
                root,
                flush=True,
            )

        print(
            "Docker execution:",
            "Enabled" if args.enable_execution else "Disabled",
            flush=True,
        )

        print(
            "Project storage:",
            "Persistent local"
            if args.persist_projects
            else "Temporary session-only",
            flush=True,
        )

        if args.persist_projects:

            print(
                "Project storage directory:",
                Path.home() / ".local/share/neurorepair/projects",
                flush=True,
            )

            print(
                "Imported project source is retained on disk.",
                flush=True,
            )

        try:

            start_servers(environment)

            wait_for_services()

            if args.smoke:

                smoke_test(root)

            print("\n================================")
            print("NEUROREPAIR READY")
            print("Frontend: http://localhost:3000")
            print("Backend: http://127.0.0.1:8000/docs")
            print("AI Engine: http://127.0.0.1:8001/docs")
            print("Press Ctrl+C to stop all services.")
            print("================================", flush=True)

            while True:

                if any(
                    process.poll() is not None
                    for process in PROCESSES
                ):

                    raise RuntimeError(
                        "A service exited unexpectedly."
                    )

                time.sleep(1)

        except KeyboardInterrupt:

            pass

        finally:

            cleanup()


if __name__ == "__main__":

    main()
