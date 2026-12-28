
import json

from app.services.ai_engine import (
    client,
    GROQ_MODEL,
    SYSTEM_PROMPT
)

from app.services.agent_tools import (
    AGENT_TOOLS,
    check_python_syntax,
    analyze_python_code,
    analyze_code_quality
)


MAX_TOOL_ROUNDS = 5
MAX_CODE_LENGTH = 50000


def execute_agent_tool(tool_name: str, arguments: dict) -> str:
    """
    Safely execute supported Python analysis tools.
    """

    if not isinstance(arguments, dict):
        return json.dumps({
            "error": "Tool arguments must be a valid object."
        })

    code = arguments.get("code")

    if not isinstance(code, str):
        return json.dumps({
            "error": "The code argument must be a string."
        })

    if len(code) > MAX_CODE_LENGTH:
        return json.dumps({
            "error": "Code exceeds the maximum allowed size of 50000 characters."
        })

    if tool_name == "check_python_syntax":
        return check_python_syntax(code)

    elif tool_name == "analyze_python_code":
        return analyze_python_code(code)

    elif tool_name == "analyze_code_quality":
        return analyze_code_quality(code)

    return json.dumps({
        "error": f"Unknown tool: {tool_name}"
    })


async def run_agent(message: str) -> str:
    """
    Multi-step Agentic AI engine with bounded tool execution.
    """

    if not isinstance(message, str) or not message.strip():
        return "Please enter a valid message."

    if client is None:
        return "AI service is not configured. Please check GROQ_API_KEY."

    messages = [
        {
            "role": "system",
            "content": (
                SYSTEM_PROMPT
                + "\nYou are an agentic coding assistant. "
                "Use available tools whenever relevant. "
                "You may call multiple tools when needed. "
                "Never claim a tool was executed unless it was. "
                "After receiving tool results, provide a clear final response."
            )
        },
        {
            "role": "user",
            "content": message.strip()
        }
    ]

    try:
        for round_number in range(MAX_TOOL_ROUNDS):

            response = await client.chat.completions.create(
                model=GROQ_MODEL,
                messages=messages,
                tools=AGENT_TOOLS,
                tool_choice="auto",
                temperature=0.2
            )

            assistant_message = response.choices[0].message

            if not assistant_message.tool_calls:
                return (
                    assistant_message.content
                    or "I couldn't generate a response."
                )

            messages.append(assistant_message)

            for tool_call in assistant_message.tool_calls:

                tool_name = tool_call.function.name

                try:
                    arguments = json.loads(
                        tool_call.function.arguments
                    )

                    if not isinstance(arguments, dict):
                        return "The AI generated invalid tool arguments."

                except (json.JSONDecodeError, TypeError):
                    return "The AI generated invalid tool arguments."

                tool_result = execute_agent_tool(
                    tool_name,
                    arguments
                )

                messages.append({
                    "role": "tool",
                    "tool_call_id": tool_call.id,
                    "name": tool_name,
                    "content": tool_result
                })

        # Final response after maximum tool rounds
        final_response = await client.chat.completions.create(
            model=GROQ_MODEL,
            messages=messages,
            temperature=0.2
        )

        return (
            final_response.choices[0].message.content
            or "Agent completed tool execution but could not generate a final response."
        )

    except Exception as error:
        return f"Agent execution failed: {str(error)}"
