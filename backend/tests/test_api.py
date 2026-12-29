
import asyncio
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.main import app
from app.services import agent_engine


client = TestClient(app)


# ==========================================
# BASIC API TESTS
# ==========================================

def test_root_endpoint():

    response = client.get("/")

    assert response.status_code == 200
    assert response.json() == {
        "message": "Welcome to NeuroRepair Backend!",
        "status": "running",
    }


def test_health_endpoint():

    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "healthy",
        "service": "NeuroRepair API",
    }


def test_cors_allows_frontend_origin():

    response = client.options(
        "/health",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "GET",
        },
    )

    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == (
        "http://localhost:3000"
    )


# ==========================================
# AGENTIC AI API TESTS
# ==========================================

def test_agent_chat_endpoint(monkeypatch):

    async def mock_run_agent(message):
        return "Python syntax is valid."

    monkeypatch.setattr(
        "app.routes.chat.run_agent",
        mock_run_agent
    )

    response = client.post(
        "/api/agent/chat",
        json={
            "message": "Check my Python code"
        }
    )

    assert response.status_code == 200
    assert response.json()["status"] == "success"
    assert response.json()["reply"] == "Python syntax is valid."


def test_agent_chat_returns_500_on_execution_failure(monkeypatch):

    async def mock_run_agent(message):
        return (
            "Agent execution failed. "
            "Please check the backend logs."
        )

    monkeypatch.setattr(
        "app.routes.chat.run_agent",
        mock_run_agent
    )

    response = client.post(
        "/api/agent/chat",
        json={
            "message": "Analyze my Python code"
        }
    )

    assert response.status_code == 500
    assert "Agent execution failed" in response.json()["detail"]


def test_agent_chat_returns_503_when_ai_unavailable(monkeypatch):

    async def mock_run_agent(message):
        return (
            "AI service is not configured. "
            "Please check GROQ_API_KEY."
        )

    monkeypatch.setattr(
        "app.routes.chat.run_agent",
        mock_run_agent
    )

    response = client.post(
        "/api/agent/chat",
        json={
            "message": "Analyze my Python code"
        }
    )

    assert response.status_code == 503
    assert "AI service is currently unavailable" in (
        response.json()["detail"]
    )


def test_agent_chat_rejects_empty_message():

    response = client.post(
        "/api/agent/chat",
        json={
            "message": ""
        }
    )

    assert response.status_code == 422


# ==========================================
# AGENT INPUT VALIDATION TEST
# ==========================================

def test_agent_rejects_invalid_message():

    result = asyncio.run(
        agent_engine.run_agent("")
    )

    assert result == "Please enter a valid message."


# ==========================================
# AGENT TOOL EXECUTION LIMIT TEST
# ==========================================

def test_agent_tool_execution_limit(monkeypatch):

    class MockClient:

        def __init__(self):

            self.call_count = 0

            self.chat = SimpleNamespace(
                completions=self
            )

        async def create(self, **kwargs):

            self.call_count += 1

            tool_calls = []

            # Generate 11 tool calls to test the 10-call limit
            for index in range(11):

                tool_calls.append(
                    SimpleNamespace(
                        id=f"tool_{index}",
                        function=SimpleNamespace(
                            name="check_python_syntax",
                            arguments='{"code": "print(hello)"}'
                        )
                    )
                )

            return SimpleNamespace(
                choices=[
                    SimpleNamespace(
                        message=SimpleNamespace(
                            tool_calls=tool_calls,
                            content=None
                        )
                    )
                ]
            )

    mock_client = MockClient()

    monkeypatch.setattr(
        agent_engine,
        "client",
        mock_client
    )

    result = asyncio.run(
        agent_engine.run_agent(
            "Check this Python code."
        )
    )

    assert "Maximum tool execution limit reached" in result
    assert mock_client.call_count == 1


# ==========================================
# NORMAL AI CHAT API TEST
# ==========================================

def test_normal_chat_endpoint(monkeypatch):

    async def mock_generate_response(message):
        return "Hello from NeuroRepair AI."

    monkeypatch.setattr(
        "app.routes.chat.generate_response",
        mock_generate_response
    )

    response = client.post(
        "/api/chat",
        json={
            "message": "Hello NeuroRepair"
        }
    )

    assert response.status_code == 200
    assert response.json()["status"] == "success"
    assert response.json()["reply"] == "Hello from NeuroRepair AI."


# ==========================================
# STREAMING ASSISTANT API TEST
# ==========================================

def test_assistant_streaming_endpoint(monkeypatch):

    async def mock_stream_response(
        message,
        conversation_history=None,
        context_text=None
    ):
        yield "Hello "
        yield "from NeuroRepair."

    monkeypatch.setattr(
        "app.routes.chat.stream_response",
        mock_stream_response
    )

    response = client.post(
        "/api/assistant/chat",
        json={
            "messages": [
                {
                    "role": "user",
                    "content": "Hello"
                }
            ]
        }
    )

    assert response.status_code == 200
    assert response.headers["content-type"].startswith(
        "text/event-stream"
    )

    assert '"text": "Hello "' in response.text
    assert '"text": "from NeuroRepair."' in response.text
    assert '"type": "done"' in response.text


# ==========================================
# CODE DEBUGGING API TEST
# ==========================================

def test_debug_code_endpoint(monkeypatch):

    async def mock_analyze_code(
        language,
        code,
        error_message=""
    ):
        return "No bugs found in the provided code."

    monkeypatch.setattr(
        "app.routes.chat.analyze_code",
        mock_analyze_code
    )

    response = client.post(
        "/api/debug",
        json={
            "language": "python",
            "code": "print('Hello World')",
            "error_message": ""
        }
    )

    assert response.status_code == 200
    assert response.json()["status"] == "success"
    assert response.json()["analysis"] == (
        "No bugs found in the provided code."
    )
