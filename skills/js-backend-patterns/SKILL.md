---
name: js-backend-patterns
description: Node.js/Express and NestJS backend judgment for the three-layer architecture, service and repository boundaries, response DTOs, error handling, and config. Use when writing or reviewing Node.js backend code including controllers, services, repositories, or API endpoints.
user-invocable: false
---

# JS/TS Backend Patterns

Enforced by lint on every edit: `claude-rules/` `layer-boundaries` (a controller or route imports a repository or database client), `no-data-access-in-controller` (a route handler calls a database client or repository; a `@Controller` injects one), `validate-request-body` (`req.body` with no schema; a `@Body()` with no DTO class), `no-error-detail-in-response` (`err.message` or `err.stack` sent to the client), `no-credentials-in-url` (a connection string with a literal password), `no-raw-http-status`. `edit-content-guard.js` blocks known key formats.

What follows needs judgment.

## Layers

- Controller -> Service -> Repository. The controller maps HTTP to a service call and the result to a response. The checks see data access; they cannot see business logic, so pricing, stock checks, permissions, and orchestration in a handler are yours to move into a service
- A repository holds queries only: no rules, no HTTP, no calls to other services
- A NestJS feature module exports its services, not its repositories. A shared data library (a Redis or search client package) may export its repository on purpose

## Responses and errors

- Return a response DTO or mapper (`toUserResponse(user)`), never an ORM entity: an entity carries password hashes, soft-delete flags, and internal ids, and its shape changes with the schema
- One error middleware (Express) or exception filter (NestJS) turns errors into responses. Express 4 does not catch a rejected async handler: wrap it (`asyncHandler`) or call `next(err)`; Express 5 and NestJS forward rejections
- A client sees a fixed message and a status; the log gets the error, the stack, and the correlation id

## Config

- Read environment variables in one config module, validate them at startup with a schema, and fail fast when one is missing. The rest of the code imports the typed config object

## Requests

- Never mutate a shared request or response object to change its behavior (`req.streamWriter.write = ...`). Wrap it in an adapter (a `Proxy`, or a new object) so other middleware sees the original
- Within one request, call an expensive dependency (config fetch, DB read, LLM call) once and pass the result down

## Two code paths

When a new path ships behind a flag next to the legacy one, list what the legacy path does and check each item on the new one before release: streaming, tool or side-effect tracking, error handling (generic client messages), logging levels with no sensitive data, and correlation-id propagation.
