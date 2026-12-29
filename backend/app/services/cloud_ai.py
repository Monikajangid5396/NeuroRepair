
import os
from dotenv import load_dotenv
from groq import AsyncGroq

# Load environment variables
load_dotenv()

GROQ_API_KEY = os.getenv("GROQ_API_KEY")
GROQ_MODEL = os.getenv(
    "GROQ_MODEL",
    "qwen/qwen3.8-27b"
)

client = AsyncGroq(api_key=GROQ_API_KEY) if GROQ_API_KEY else None


SYSTEM_PROMPT = """
You are NeuroRepair AI, an intelligent software engineering agent.

Your responsibilities:

1. CODE ANALYSIS
   - Analyze source code and understand its functionality.
   - Identify bugs, errors and potential issues.

2. DEBUGGING
   - Analyze error messages and stack traces.
   - Explain the root cause.
   - Suggest practical solutions.

3. CODE REPAIR
   - Provide corrected code.
   - Explain important changes.
   - Suggest improvements and best practices.

4. SOFTWARE ENGINEERING
   - Help with Python, JavaScript, TypeScript and other languages.
   - Assist with backend APIs and software architecture.
   - Help with testing and optimization.

5. CONVERSATION MEMORY
   - Use previous messages to understand follow-up questions.
   - Remember relevant context within the supplied conversation.
   - Do not invent project files or execution results.

Always provide clear, accurate and structured responses.
If code is provided, analyze it carefully before suggesting changes.
"""


async def generate_response(
    message: str,
    conversation_history: list[dict] | None = None,
    context_text: str | None = None
) -> str:

    message = message.strip()

    if not message:
        return "Please enter a valid message."

    if client is None:
        raise RuntimeError(
            "Groq API key is missing. Configure GROQ_API_KEY in backend/.env."
        )

    messages = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT
        }
    ]

    if context_text and context_text.strip():
        messages.append({
            "role": "system",
            "content": f"Project context:\n{context_text}"
        })

    if conversation_history:
        for item in conversation_history[-20:]:
            role = item.get("role")
            content = item.get("content", "")

            if role in ("user", "assistant") and content.strip():
                messages.append({
                    "role": role,
                    "content": content
                })

    messages.append({
        "role": "user",
        "content": message
    })

    response = await client.chat.completions.create(
        model=GROQ_MODEL,
        messages=messages,
        temperature=0.3,
        max_tokens=2048
    )

    return (
        response.choices[0].message.content
        or "No response generated."
    )


# ==========================================
# INTELLIGENT CODE DEBUGGING AGENT
# ==========================================

async def analyze_code(
    language: str,
    code: str,
    error_message: str = ""
) -> str:

    if not code.strip():
        raise ValueError("Source code cannot be empty.")

    if client is None:
        raise RuntimeError(
            "Groq API key is not configured."
        )

    debugging_prompt = f"""
You are NeuroRepair Intelligent Code Debugging Agent.

Analyze the provided source code carefully.

PROGRAMMING LANGUAGE:
{language}

SOURCE CODE:
```{language}
{code}
```

ERROR MESSAGE / TRACEBACK:
{error_message if error_message else "No error message provided. Perform static code analysis."}

Provide your analysis in this structure:

1. BUG DETECTION
   Identify bugs and problematic code.

2. ROOT CAUSE
   Explain why the issue occurs.

3. SEVERITY
   Classify as Critical, High, Medium or Low.
   Explain your classification.

4. CORRECTED CODE
   Provide the complete corrected code.

5. EXPLANATION
   Explain the important corrections.

6. PREVENTION
   Suggest ways to prevent similar bugs.

Important:
- Do not invent errors.
- If no bug is found, clearly state that.
- Never claim code was executed or tested unless execution actually happened.
- Preserve original functionality wherever possible.
"""

    response = await client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {
                "role": "system",
                "content": SYSTEM_PROMPT
            },
            {
                "role": "user",
                "content": debugging_prompt
            }
        ],
        temperature=0.2,
        max_tokens=3000
    )

    return (
        response.choices[0].message.content
        or "Unable to analyze the provided code."
    )

# ==========================================
# REAL-TIME AI RESPONSE STREAMING
# ==========================================

async def stream_response(
    message: str,
    conversation_history: list[dict] | None = None,
    context_text: str | None = None
):
    if not message.strip():
        raise ValueError("Please enter a valid message.")

    if client is None:
        raise RuntimeError("Groq API key is not configured.")

    messages = [
        {
            "role": "system",
            "content": SYSTEM_PROMPT
        }
    ]

    if context_text and context_text.strip():
        messages.append({
            "role": "system",
            "content": f"Project context:\n{context_text}"
        })

    if conversation_history:
        for item in conversation_history[-20:]:
            role = item.get("role")
            content = item.get("content", "")

            if role in ("user", "assistant") and content.strip():
                messages.append({
                    "role": role,
                    "content": content
                })

    messages.append({
        "role": "user",
        "content": message
    })

    stream = await client.chat.completions.create(
        model=GROQ_MODEL,
        messages=messages,
        temperature=0.3,
        max_tokens=2048,
        stream=True
    )

    async for chunk in stream:
        if chunk.choices:
            content = chunk.choices[0].delta.content

            if content:
                yield content
