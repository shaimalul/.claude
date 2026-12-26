"""AST reader for one Python file: definitions, the names each one calls, and f-string URLs built on settings hosts.

Imported by python_scan.py; standard library only, so it runs on the system python3.
"""

from __future__ import annotations

import ast
from dataclasses import dataclass, field
from pathlib import Path
from typing import NamedTuple

HTTP_VERBS = {"get": "GET", "post": "POST", "put": "PUT", "patch": "PATCH", "delete": "DELETE"}
FUNCS = (ast.FunctionDef, ast.AsyncFunctionDef)


class Url(NamedTuple):
    host: str
    path: str


class UrlCall(NamedTuple):
    host: str
    path: str
    verb: str


@dataclass
class Definition:
    qualname: str
    kind: str
    start: int
    end: int
    doc: str
    decorators: list[str]
    calls: list[str] = field(default_factory=list)
    urls: list[UrlCall] = field(default_factory=list)
    local_types: dict[str, str] = field(default_factory=dict)


@dataclass
class ModuleFacts:
    path: str
    imports: dict[str, str]
    definitions: list[Definition]
    attr_types: dict[str, dict[str, str]]


def call_name(node: ast.Call) -> str:
    """`a.b.c(...)` as 'a.b.c'; empty when the callee is not a plain dotted name."""
    try:
        return ast.unparse(node.func)
    except (ValueError, TypeError):
        return ""


def url_of(node: ast.JoinedStr) -> Url | None:
    """Host setting and path of f"{settings.X_HOST}/path"."""
    if not node.values or not isinstance(node.values[0], ast.FormattedValue):
        return None
    head = ast.unparse(node.values[0].value)
    if not (head.startswith("settings.") and head.endswith("_HOST")):
        return None
    return Url(head.removeprefix("settings."), ast.unparse(ast.JoinedStr(values=node.values[1:]))[2:-1])


def verb_near(fn: ast.AST) -> str:
    for node in ast.walk(fn):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute):
            name = node.func.attr.lstrip("_")
            if name in HTTP_VERBS:
                return HTTP_VERBS[name]
    return "GET"


def local_types(fn: ast.AST) -> dict[str, str]:
    """Names whose class is known inside fn: annotated parameters and `x = ClassName(...)`."""
    found = {a.arg: ast.unparse(a.annotation).split("|")[0].strip() for a in getattr(getattr(fn, "args", None), "args", []) if a.annotation is not None}
    for node in ast.walk(fn):
        if isinstance(node, ast.Assign) and isinstance(node.value, ast.Call) and isinstance(node.value.func, ast.Name):
            found.update({t.id: node.value.func.id for t in node.targets if isinstance(t, ast.Name)})
    return found


def definition(fn: ast.AST, qualname: str, kind: str) -> Definition:
    calls = sorted({call_name(n) for n in ast.walk(fn) if isinstance(n, ast.Call)} - {""})
    urls = [UrlCall(u.host, u.path, verb_near(fn)) for n in ast.walk(fn) if isinstance(n, ast.JoinedStr) and (u := url_of(n))]
    return Definition(qualname, kind, fn.lineno, fn.end_lineno or fn.lineno, ast.get_docstring(fn) or "",
                      [ast.unparse(d) for d in getattr(fn, "decorator_list", [])], calls, urls[:1], local_types(fn))


def init_types(cls: ast.ClassDef) -> dict[str, str]:
    """self.<attr> → class name, from `self.x = x` where __init__ annotates x."""
    init = next((f for f in cls.body if isinstance(f, FUNCS) and f.name == "__init__"), None)
    if init is None:
        return {}
    hints = {a.arg: ast.unparse(a.annotation) for a in init.args.args if a.annotation is not None}
    found: dict[str, str] = {}
    for node in ast.walk(init):
        if isinstance(node, ast.Assign) and isinstance(node.value, ast.Name) and node.value.id in hints:
            for target in node.targets:
                if isinstance(target, ast.Attribute) and ast.unparse(target.value) == "self":
                    found[target.attr] = hints[node.value.id]
    return found


def imports_of(tree: ast.Module) -> dict[str, str]:
    names: dict[str, str] = {}
    for node in tree.body:
        if isinstance(node, ast.ImportFrom) and node.module:
            names.update({a.asname or a.name: f"{node.module}.{a.name}" for a in node.names})
        elif isinstance(node, ast.Import):
            names.update({a.asname or a.name: a.name for a in node.names})
    return names


def read_module(root: Path, path: Path) -> ModuleFacts:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    defs: list[Definition] = []
    attr_types: dict[str, dict[str, str]] = {}
    for node in tree.body:
        if isinstance(node, FUNCS):
            defs.append(definition(node, node.name, "function"))
        elif isinstance(node, ast.ClassDef):
            defs.append(definition(node, node.name, "class"))
            attr_types[node.name] = init_types(node)
            defs.extend(definition(f, f"{node.name}.{f.name}", "method") for f in node.body if isinstance(f, FUNCS))
    return ModuleFacts(str(path.relative_to(root)), imports_of(tree), defs, attr_types)
