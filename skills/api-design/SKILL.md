---
name: api-design
description: REST API design judgment for resource naming, status code choice, response and error shapes, pagination, and request validation in Node.js backends. Use when designing REST APIs, implementing validation middleware, error responses, or choosing HTTP status codes.
user-invocable: false
---

# API Design

Enforced by lint on every edit: `claude-rules/` `rest-route-path` (a CRUD verb in a route path), `validate-request-body` (`req.body` with no schema, `@Body()` with no DTO class), `no-raw-http-status` (raw status numbers, `@HttpCode(201)` included), `no-error-detail-in-response`.

What follows needs judgment.

## Resources

- Plural nouns, kebab-case: `GET /feature-flags`, `GET /users/:userId/posts`. Nest one level at most; deeper data gets its own top-level resource with a filter (`/comments?postId=`)
- An action CRUD does not cover is a POST to a sub-resource: `POST /orders/:id/cancel`

## Status codes

- POST that creates: 201 with the new resource. DELETE: 204. A long job: 202 with a status URL
- 400 for a malformed request (schema failure), 422 for a valid request a business rule rejects, 409 for a conflict (duplicate, stale version)
- 401 when the caller is not authenticated, 403 when it is but may not act. Return 404 instead of 403 when even the existence of the resource is private

## Shapes

- Follow the envelope the API already uses. With none, use `{ data }` for success, `{ data, meta: { pagination } }` for lists, and `{ status: 'error', code, message, errors: [{ field, message }] }` for errors. `code` is a stable UPPER_SNAKE value clients can branch on; `message` is for people
- Derive the request type from the schema (`z.infer<typeof createUserSchema>`) or the DTO class, never a second hand-written interface

## Pagination

- Every list endpoint paginates, caps the page size (max 100), and returns `page`, `limit`, `total`, `totalPages`. Use a cursor instead of offset for feeds that change while being read
