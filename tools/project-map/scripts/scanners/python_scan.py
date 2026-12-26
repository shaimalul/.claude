"""Python scanner for project-map: every definition, the calls between them, and HTTP calls to settings hosts.

Usage: python3 -E -s python_scan.py <root> [--include-tests] > facts.json
"""

from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

from py_ast import Definition, ModuleFacts, read_module

SKIP = re.compile(r"(^|/)(\.venv|venv|node_modules|\.git|build|dist|migrations|__pycache__)(/|$)")
TESTS = re.compile(r"(^|/)tests?(/|$)|(^|/)test_[^/]*\.py$")


def files_of(root: Path, include_tests: bool) -> list[Path]:
    paths = sorted(p for p in root.rglob("*.py") if not SKIP.search(str(p.relative_to(root))))
    return [p for p in paths if include_tests or not TESTS.search(str(p.relative_to(root)))]


class Resolver:
    """Finds the definition a call name reaches, from the caller's module, class, and local types."""

    def __init__(self, modules: list[ModuleFacts]) -> None:
        self.by_module = {m.path[:-3].replace("/", "."): m for m in modules}
        self.classes = {d.qualname: m for m in modules for d in m.definitions if d.kind == "class"}
        self.ids = {(m.path, d.qualname) for m in modules for d in m.definitions}

    def find(self, module: ModuleFacts, qualname: str) -> str | None:
        return f"{module.path}::{qualname}" if (module.path, qualname) in self.ids else None

    def method(self, cls: str, name: str) -> str | None:
        owner = self.classes.get(cls.split(".")[-1])
        return self.find(owner, f"{cls.split('.')[-1]}.{name}") if owner else None

    def imported(self, module: ModuleFacts, name: str, attr: str | None) -> str | None:
        target = module.imports.get(name, "")
        mod, _, leaf = target.rpartition(".")
        if attr is None:
            owner = self.by_module.get(mod)
            return self.find(owner, leaf) if owner else None
        if target in self.by_module:
            return self.find(self.by_module[target], attr)
        return self.method(leaf, attr)

    def resolve(self, module: ModuleFacts, d: Definition, call: str) -> str | None:
        parts = call.split(".")
        cls = d.qualname.split(".")[0] if d.kind == "method" else ""
        if len(parts) == 1:
            return self.find(module, parts[0]) or self.imported(module, parts[0], None)
        head, *mid, name = parts
        if head == "self" and not mid:
            return self.method(cls, name)
        if head == "self" and len(mid) == 1:
            kind = module.attr_types.get(cls, {}).get(mid[0])
            return self.method(kind, name) if kind else None
        if not mid and head in d.local_types:
            return self.method(d.local_types[head], name)
        if not mid:
            return self.method(head, name) if head in self.classes else self.imported(module, head, name)
        return None


def host_defaults(modules: list[ModuleFacts], root: Path) -> dict[str, str]:
    pattern = re.compile(r'^\s*(\w+_HOST)\s*:\s*str\s*=\s*"([^"]+)"', re.M)
    return {k: v for m in modules for k, v in pattern.findall((root / m.path).read_text(encoding="utf-8"))}


def facts_of(root: Path, modules: list[ModuleFacts]) -> dict:
    resolver = Resolver(modules)
    hosts = host_defaults(modules, root)
    symbols, links, extra = [], [], {}
    for m in modules:
        for d in m.definitions:
            sid = f"{m.path}::{d.qualname}"
            meta = {"decorators": " ".join(d.decorators)} if d.decorators else {}
            symbols.append({"id": sid, "name": d.qualname, "kind": d.kind, "file": m.path, "start": d.start, "end": d.end, "doc": d.doc, "meta": meta})
            links += [{"from": sid, "to": t, "kind": "calls"} for t in {resolver.resolve(m, d, c) for c in d.calls} - {None, sid}]
            for u in d.urls:
                url_id, svc_id = f"url:{u.host} {u.verb} {u.path}", f"service:{u.host}"
                name = u.host.removesuffix("_API_HOST").removesuffix("_HOST").lower().replace("_", "-")
                extra[url_id] = {"id": url_id, "name": f"{u.verb} {u.path}", "kind": "url", "file": m.path, "start": d.start, "end": d.end, "meta": {"service": f"{name}-api"}}
                extra[svc_id] = {"id": svc_id, "name": f"{name}-api", "kind": "service", "file": m.path, "start": d.start, "end": d.end, "meta": {"address": hosts.get(u.host, u.host)}}
                links += [{"from": sid, "to": url_id, "kind": "http"}, {"from": url_id, "to": svc_id, "kind": "http"}]
    return {"symbols": symbols + list(extra.values()), "links": links}


def git(root: Path, *args: str) -> str:
    done = subprocess.run(["git", "-C", str(root), *args], capture_output=True, text=True, check=False)
    return done.stdout.strip()


def main() -> None:
    root = Path(sys.argv[1]).resolve()
    modules = [read_module(root, p) for p in files_of(root, "--include-tests" in sys.argv)]
    remote = re.sub(r"^.*github\.com[:/](.+?)(\.git)?$", r"\1", git(root, "remote", "get-url", "origin"))
    facts = {"root": str(root), "repo": remote or None, "sha": git(root, "rev-parse", "HEAD") or None, **facts_of(root, modules)}
    sys.stdout.write(json.dumps(facts))


if __name__ == "__main__":
    main()
