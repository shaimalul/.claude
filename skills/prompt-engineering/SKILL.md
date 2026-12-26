---
name: prompt-engineering
description: Prompt and RAG design judgment covering system prompt structure, few-shot examples, reasoning, structured output, chunking and retrieval, and prompt injection defense. Use when designing a prompt, building RAG retrieval, or reviewing user input that reaches an LLM.
user-invocable: false
---

# Prompt Engineering

Enforced by lint on every edit, all `claude-rules/`: `fence-prompt-input` (user input spliced into prompt text with no delimiters), `validate-tool-arguments`, `no-hardcoded-model`, `llm-request-limits`.

What follows needs judgment.

## Prompt structure

- Sections in this order: role, rules, output format, constraints (what not to do). Stable text first and per-request text last, so the provider's prompt cache reuses the prefix
- Keep instructions in a named constant or template file, not inline in the call, so a prompt change is one reviewed diff
- Every prompt change runs the feature's eval set before it ships

## Examples and reasoning

- Add few-shot examples when the label set or output shape must stay consistent. Cover the edge cases and every label, as user/assistant message pairs
- Ask for step-by-step reasoning only for multi-step problems, in its own output field (or use a reasoning model). Never parse the reasoning; skip it for simple classification, where it only adds cost

## Structured output

- Request a JSON schema (strict structured output, or a tool call) instead of "respond with JSON", and parse the reply with the same schema (`llm-integration`)

## Prompt injection

- Untrusted text (user input, retrieved documents, tool output, web pages) goes in its own user message or inside tags the instructions name, with a rule to treat it as data. Stripping words like `system:` does not stop injection
- Cap the length of untrusted input before it reaches the prompt
- A model that reads untrusted text gets only the tools it needs, and an action with side effects (send, delete, pay) needs a confirmation step or a validated, allow-listed argument set

## RAG

- Chunk on document structure (headings, paragraphs, code blocks) with a small overlap, sized to the embedding model's input limit. Keep source, title, and position as metadata on every chunk
- Retrieve more than you use, re-rank, then send the top few. The prompt cites sources and says "not in the provided context" when the chunks do not answer
