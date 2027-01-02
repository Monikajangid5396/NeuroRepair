import httpx


from app.core.config import AI_ENGINE_URL

MAX_MESSAGE_LENGTH = 3000


class AIEngineError(Exception):

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int,
    ):
        super().__init__(message)

        self.code = code
        self.message = message
        self.status_code = status_code


async def generate_response(message: str) -> str:
    """Request a real response from the local NeuroRepair AI engine."""

    if not isinstance(message, str) or not message.strip():
        raise AIEngineError(
            "INVALID_MESSAGE",
            "Please enter a valid message.",
            422,
        )

    if len(message) > MAX_MESSAGE_LENGTH:
        raise AIEngineError(
            "MESSAGE_TOO_LONG",
            "Message exceeds the supported length.",
            422,
        )

    try:

        async with httpx.AsyncClient(
            timeout=httpx.Timeout(
                150.0,
                connect=5.0,
            ),
            trust_env=False,
        ) as client:

            response = await client.post(
                f"{AI_ENGINE_URL}/api/chat",
                json={"message": message},
            )

    except httpx.TimeoutException:

        raise AIEngineError(
            "AI_TIMEOUT",
            "The AI engine took too long to respond.",
            504,
        ) from None

    except httpx.RequestError:

        raise AIEngineError(
            "AI_UNAVAILABLE",
            "The local AI engine is unavailable.",
            503,
        ) from None

    if response.status_code != 200:

        status_map = {
            422: 422,
            429: 429,
            503: 503,
            504: 504,
        }

        raise AIEngineError(
            "AI_REQUEST_FAILED",
            "The AI engine could not process the request.",
            status_map.get(
                response.status_code,
                502,
            ),
        )

    try:

        result = response.json()

        answer = result["answer"]

        if not isinstance(answer, str):
            raise ValueError("Invalid answer type.")

        if not answer.strip():
            raise ValueError("Empty AI response.")

        return answer

    except (KeyError, ValueError, TypeError):

        raise AIEngineError(
            "INVALID_AI_RESPONSE",
            "The AI engine returned an invalid response.",
            502,
        ) from None
