
import asyncio
import json

from app.services.agent_engine import (
    run_agent,
    execute_agent_tool
)


# ==========================================
# MULTI-STEP AGENT WORKFLOW
# ==========================================

async def run_multi_step_agent():

    message = """
    Perform a complete Python code review using all relevant tools.

    1. Check Python syntax.
    2. Identify security risks and dangerous patterns.
    3. Analyze code quality and naming conventions.
    4. Suggest corrected code.

    Python code:

    import os
    import sys

    def CalculateTotal(values=[]):
        try:
            result = eval("10 + 20")
        except:
            result = 0

        return result

    class bad_class:
        pass
    """

    result = await run_agent(message)

    print("\n========== MULTI-STEP AGENT TEST ==========")
    print(result)
    print("===========================================")


# ==========================================
# INPUT VALIDATION TESTS
# ==========================================

def run_agent_input_validation():

    print("\n========== INPUT VALIDATION TESTS ==========")

    test_cases = [
        (
            "Invalid arguments",
            "check_python_syntax",
            "invalid"
        ),
        (
            "Missing code",
            "check_python_syntax",
            {}
        ),
        (
            "Invalid code type",
            "check_python_syntax",
            {"code": 123}
        ),
        (
            "Oversized code",
            "check_python_syntax",
            {"code": "a" * 50001}
        )
    ]

    for test_name, tool_name, arguments in test_cases:

        result = execute_agent_tool(
            tool_name,
            arguments
        )

        print(f"\n{test_name}:")
        print(result)

        result_data = json.loads(result)

        assert "error" in result_data, (
            f"{test_name} was not rejected."
        )

    print("\nAll input validation tests passed.")
    print("============================================")


# ==========================================
# MAIN RUNNER
# ==========================================

async def main():

    run_agent_input_validation()

    await run_multi_step_agent()


if __name__ == "__main__":
    asyncio.run(main())
