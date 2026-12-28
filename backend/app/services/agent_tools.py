import ast
import json
import re
# ==========================================
# SAFE PYTHON SYNTAX CHECKING TOOL
# ==========================================

def check_python_syntax(code: str) -> str:
    """
    Check Python source code for syntax errors.
    Does not execute the supplied code.
    """

    if not code or not code.strip():
        return json.dumps({
            "valid": False,
            "message": "Python code cannot be empty."
        })

    try:
        ast.parse(code)

        return json.dumps({
            "valid": True,
            "message": "Python syntax is valid.",
            "details": "No syntax errors detected."
        })

    except SyntaxError as error:
        return json.dumps({
            "valid": False,
            "message": "Python syntax error detected.",
            "error": error.msg,
            "line": error.lineno,
            "column": error.offset
        })


# ==========================================
# AI TOOL DEFINITIONS
# ==========================================

AGENT_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "check_python_syntax",
            "description": (
                "Check Python source code for syntax errors. "
                "Use this tool when the user asks to validate "
                "or check Python code syntax. This tool does "
                "not execute code."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "code": {
                        "type": "string",
                        "description": "Python source code to validate."
                    }
                },
                "required": ["code"],
                "additionalProperties": False
            }
        }
    }
]
# ==========================================
# PYTHON STATIC CODE ANALYSIS TOOL
# ==========================================

def analyze_python_code(code: str) -> str:
    """
    Analyze Python code without executing it.
    Detect selected risky coding patterns.
    """

    if not code or not code.strip():
        return json.dumps({
            "valid": False,
            "message": "Python code cannot be empty."
        })

    try:
        tree = ast.parse(code)

    except SyntaxError as error:
        return json.dumps({
            "valid": False,
            "message": "Syntax error detected.",
            "error": error.msg,
            "line": error.lineno
        })

    issues = []

    for node in ast.walk(tree):

        if isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name):
                if node.func.id in ("eval", "exec"):
                    issues.append({
                        "issue": f"Use of {node.func.id}() detected.",
                        "line": node.lineno,
                        "severity": "warning"
                    })

        if isinstance(node, ast.ExceptHandler):
            if node.type is None:
                issues.append({
                    "issue": "Bare except block detected.",
                    "line": node.lineno,
                    "severity": "warning"
                })

        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            defaults = node.args.defaults

            for default in defaults:
                if isinstance(default, (ast.List, ast.Dict, ast.Set)):
                    issues.append({
                        "issue": "Mutable default argument detected.",
                        "line": node.lineno,
                        "severity": "warning"
                    })

    return json.dumps({
        "valid": True,
        "message": "Static analysis completed.",
        "issues_found": len(issues),
        "issues": issues
    })


# ==========================================
# STATIC ANALYSIS AI TOOL DEFINITION
# ==========================================

AGENT_TOOLS.append({
    "type": "function",
    "function": {
        "name": "analyze_python_code",
        "description": (
            "Analyze Python code for selected risky coding "
            "patterns without executing the code. Use this "
            "for Python code quality and security checks."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "code": {
                    "type": "string",
                    "description": "Python source code to analyze."
                }
            },
            "required": ["code"],
            "additionalProperties": False
        }
    }
})
# ==========================================
# PYTHON CODE QUALITY ANALYZER
# ==========================================

def analyze_code_quality(code: str) -> str:
    """
    Analyze Python code for common quality issues.
    Does not execute supplied code.
    """

    if not code or not code.strip():
        return json.dumps({
            "valid": False,
            "message": "Python code cannot be empty."
        })

    try:
        tree = ast.parse(code)

    except SyntaxError as error:
        return json.dumps({
            "valid": False,
            "message": "Syntax error detected.",
            "error": error.msg,
            "line": error.lineno
        })

    issues = []

    # Detect unused imports
    imported_names = {}

    for node in ast.walk(tree):

        if isinstance(node, ast.Import):
            for alias in node.names:
                name = alias.asname or alias.name.split(".")[0]
                imported_names[name] = node.lineno

        elif isinstance(node, ast.ImportFrom):
            for alias in node.names:
                if alias.name != "*":
                    name = alias.asname or alias.name
                    imported_names[name] = node.lineno

    used_names = {
        node.id
        for node in ast.walk(tree)
        if isinstance(node, ast.Name)
    }

    for name, line in imported_names.items():
        if name not in used_names:
            issues.append({
                "issue": f"Possibly unused import: {name}",
                "line": line,
                "severity": "warning"
            })

    # Detect long functions and too many arguments
    for node in ast.walk(tree):

        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):

            function_length = (
                node.end_lineno - node.lineno + 1
                if node.end_lineno else 1
            )

            if function_length > 50:
                issues.append({
                    "issue": f"Long function detected: {node.name}",
                    "line": node.lineno,
                    "severity": "warning"
                })

            arguments = [
                arg.arg for arg in node.args.args
                if arg.arg not in ("self", "cls")
            ]

            if len(arguments) > 5:
                issues.append({
                    "issue": f"Too many arguments in function: {node.name}",
                    "line": node.lineno,
                    "severity": "warning"
                })

            if not re.match(r"^[a-z_][a-z0-9_]*$", node.name):
                issues.append({
                    "issue": f"Function naming convention issue: {node.name}",
                    "line": node.lineno,
                    "severity": "warning"
                })

        # Detect class naming convention issues
        if isinstance(node, ast.ClassDef):

            if not re.match(r"^[A-Z][a-zA-Z0-9]*$", node.name):
                issues.append({
                    "issue": f"Class naming convention issue: {node.name}",
                    "line": node.lineno,
                    "severity": "warning"
                })

    return json.dumps({
        "valid": True,
        "message": "Code quality analysis completed.",
        "issues_found": len(issues),
        "issues": issues
    })


# ==========================================
# CODE QUALITY AI TOOL DEFINITION
# ==========================================

AGENT_TOOLS.append({
    "type": "function",
    "function": {
        "name": "analyze_code_quality",
        "description": (
            "Analyze Python code quality. Detect possibly "
            "unused imports, long functions, excessive "
            "function arguments, and naming convention issues. "
            "Does not execute code."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "code": {
                    "type": "string",
                    "description": "Python source code to analyze."
                }
            },
            "required": ["code"],
            "additionalProperties": False
        }
    }
})