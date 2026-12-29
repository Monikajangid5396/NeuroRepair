
import json
import logging

from app.services.cloud_ai import (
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


# Logging configuration
logger = logging.getLogger(__name__)
logger.setLevel(logging.INFO)

if not logger.handlers:
    handler = logging.StreamHandler()
    handler.setLevel(logging.INFO)

    formatter = logging.Formatter(
        "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
    )

    handler.setFormatter(formatter)
    logger.addHandler(handler)

logger.propagate = False


# Agent execution limits
MAX_TOOL_ROUNDS = 5
MAX_TOOL_CALLS = 10
MAX_CODE_LENGTH = 50000
MAX_OUTPUT_TOKENS = 800


def execute_agent_tool(tool_name: str, arguments: dict) -> str:
    """
    Safely execute supported Python analysis tools.
    """

    logger.info("Executing agent tool: %s", tool_name)

    if not isinstance(arguments, dict):
        logger.warning("Invalid tool arguments received.")

        return json.dumps({
            "error": "Tool arguments must be a valid object."
        })

    code = arguments.get("code")

    if not isinstance(code, str):
        logger.warning("Invalid code argument received.")

        return json.dumps({
            "error": "The code argument must be a string."
        })

    if len(code) > MAX_CODE_LENGTH:
        logger.warning("Code exceeded maximum allowed size.")

        return json.dumps({
            "error": "Code exceeds the maximum allowed size of 50000 characters."
        })

    if tool_name == "check_python_syntax":
        result = check_python_syntax(code)

    elif tool_name == "analyze_python_code":
        result = analyze_python_code(code)

    elif tool_name == "analyze_code_quality":
        result = analyze_code_quality(code)

    else:
        logger.warning(
            "Unknown agent tool requested: %s",
            tool_name
        )

        return json.dumps({
            "error": f"Unknown tool: {tool_name}"
        })

    logger.info("Agent tool completed: %s", tool_name)

    return result


class AgentUnavailableError(RuntimeError):
    pass


class AgentExecutionError(RuntimeError):
    pass


async def run_agent(message: str) -> str:
    """
    Multi-step Agentic AI engine with bounded tool execution.
    """

    if not isinstance(message, str) or not message.strip():
        logger.warning(
            "Agent received an empty or invalid message."
        )

        return "Please enter a valid message."

    if client is None:
        raise AgentUnavailableError("Cloud AI is not configured.")

    logger.info("Agent execution started.")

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

    # Track total tool executions for this request
    tool_call_count = 0

    try:

        for round_number in range(1, MAX_TOOL_ROUNDS + 1):

            logger.info(
                "Agent execution round %s/%s",
                round_number,
                MAX_TOOL_ROUNDS
            )

            response = await client.chat.completions.create(
                model=GROQ_MODEL,
                messages=messages,
                tools=AGENT_TOOLS,
                tool_choice="auto",
                temperature=0.2,
                max_tokens=MAX_OUTPUT_TOKENS
            )

            assistant_message = response.choices[0].message

            # No more tool calls required
            if not assistant_message.tool_calls:

                logger.info(
                    "Agent completed without additional tool calls."
                )

                logger.info(
                    "Total tools executed: %s/%s",
                    tool_call_count,
                    MAX_TOOL_CALLS
                )

                logger.info("Agent execution completed.")

                return (
                    assistant_message.content
                    or "I couldn't generate a response."
                )

            messages.append(assistant_message)

            for tool_call in assistant_message.tool_calls:

                # Enforce total tool execution limit
                if tool_call_count >= MAX_TOOL_CALLS:

                    logger.warning(
                        "Maximum tool execution limit reached: %s",
                        MAX_TOOL_CALLS
                    )

                    return (
                        "Maximum tool execution limit reached. "
                        "Please submit a new request if further analysis is needed."
                    )

                tool_name = tool_call.function.name

                logger.info(
                    "Agent requested tool: %s",
                    tool_name
                )

                try:

                    arguments = json.loads(
                        tool_call.function.arguments
                    )

                    if not isinstance(arguments, dict):

                        logger.warning(
                            "AI generated invalid tool arguments."
                        )

                        return "The AI generated invalid tool arguments."

                except (json.JSONDecodeError, TypeError):

                    logger.warning(
                        "AI generated malformed tool arguments."
                    )

                    return "The AI generated invalid tool arguments."

                # Increment only when a tool execution is about to happen
                tool_call_count += 1

                logger.info(
                    "Total tool executions: %s/%s",
                    tool_call_count,
                    MAX_TOOL_CALLS
                )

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

        logger.warning(
            "Maximum tool execution rounds reached: %s",
            MAX_TOOL_ROUNDS
        )

        final_response = await client.chat.completions.create(
            model=GROQ_MODEL,
            messages=messages,
            temperature=0.2,
            max_tokens=MAX_OUTPUT_TOKENS
        )

        logger.info(
            "Agent generated final response after tool limit."
        )

        return (
            final_response.choices[0].message.content
            or "Agent completed tool execution but could not generate a final response."
        )

    except Exception:
        logger.error("Cloud agent execution failed.")
        raise AgentExecutionError("Cloud agent execution failed.") from None
