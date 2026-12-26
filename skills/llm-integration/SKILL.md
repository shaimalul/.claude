---
name: llm-integration
description: LLM provider integration judgment (OpenAI, Anthropic, Bedrock, AI SDK) covering model choice, retries, streaming, structured output, tool loops, embeddings, cost, and fallbacks. Use when writing or reviewing code that calls an LLM provider, streams model responses, or budgets token cost.
user-invocable: false
---

# LLM Integration

Enforced by lint on every edit, all `claude-rules/`: `llm-request-limits` (client without `timeout`, request without an output-token cap, AI SDK call without `abortSignal`), `no-hardcoded-model` (model ids outside the AI config module), `validate-tool-arguments` (tool-call arguments used without a schema), `no-sensitive-log`, `no-error-detail-in-response`.

What follows needs judgment.

## Models

- Model ids, prices, and SDK features change: verify them on the provider's docs before writing them down, never from memory
- Match the model to the task: a small model for classification, extraction, and routing; a large one for multi-step reasoning. Change a model only after running the feature's eval set on the new one

## Layers

- Controller: validation, per-user rate limit, streaming. AI service: prompt building, model choice, response parsing. Below it: the provider client, a cache, a vector store

## Failures

- Let the SDK retry 429 and 5xx with backoff (`maxRetries`) and honor `Retry-After`. Never retry 400 or 401
- Map provider errors to typed errors with a `retryable` flag, and those to a fixed user message
- Define the fallback when the provider is down: the feature degrades (cached answer, plain search, "try again"), the page does not fail

## Streaming

- Stream any user-facing answer longer than a sentence (SSE). Pass the request's abort signal to the provider call, so a closed tab stops the generation and its cost

## Structured output and tools

- Ask for structured output (JSON schema, structured outputs, a tool call) instead of parsing free text, and parse the result with the same schema
- Cap a tool loop's steps (`maxSteps`). A tool that fails returns its error to the model as the tool result instead of throwing out of the loop

## Embeddings

- Embed in batches (one call with an array input), never one call per text
- Index and query with the same embedding model; store the model id next to each vector and re-embed everything when it changes

## Cost

- Count tokens before an expensive call and trim the context to a budget (oldest turns, lowest-ranked chunks first)
- Cache responses only for deterministic requests (temperature 0), keyed on model, messages, and tools
