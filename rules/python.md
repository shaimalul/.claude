---
paths:
  - "**/*.py"
  - "**/pyproject.toml"
  - "**/Pipfile"
  - "**/setup.py"
  - "**/setup.cfg"
  - "**/.python-version"
---

# Python Development Rules

## Virtualenv

`edit-content-guard.js` blocks `pip install` outside a virtualenv and bare `python` in a Python project, and its message names the command to use instead. Pick the environment by what the project has:

- `pyproject.toml` with `[tool.poetry]`: `poetry run`
- `pyproject.toml` with `[tool.uv]` or `uv.lock`: `uv run`
- `.venv/`: `source .venv/bin/activate && ...`, or `.venv/bin/python`
- None of these: `python3 -m venv .venv`, activate it, then install from a `requirements.txt` you add

The stdlib-only helper scripts inside `~/.claude` skills run with the system `python3`. Avoid `pip install` outside notebooks and throwaway exploration.

## Python Version Management

- Use `pyenv` to select the correct Python version per project
- Check `.python-version` or `pyproject.toml` for required version
- If no version file exists, check `pyenv versions` and pick the latest stable 3.x

## Python Code Style

The lint hooks check type hints on every signature, custom exceptions over a bare `Exception`, and named results over anonymous tuples, and run the project's ruff on changed lines. The rest:

- Follow PEP8 coding standards
- Use lowercase with underscores for directories and files
- Prefer string enum-like classes over repeated plain string configuration
- Use `UPPER_SNAKE_CASE` for constants not in enum classes

## Library Usage

- Don't invent - if a library doesn't have a method, don't ignore the missing method, verify it exists
- Check library docs before assuming an API exists

## Python Code Quality Checklist

Before marking work complete:

- [ ] Correct Python version via pyenv
- [ ] Tests pass
