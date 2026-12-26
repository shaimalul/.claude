---
name: database-patterns
description: Database judgment for TypeORM, Prisma, and raw SQL in Node.js covering transactions, indexes, migrations, soft delete, and bulk writes. Use when writing database queries, transactions, migrations, or optimizing query performance with TypeORM or Prisma.
user-invocable: false
---

# Database Patterns

Enforced by lint on every edit, all `claude-rules/`: `no-query-in-loop` (a read per item of a collection, N+1), `no-select-star`, `no-sql-interpolation`, `no-schema-sync` (TypeORM `synchronize: true`, Sequelize `sync({ alter })`), `no-data-access-in-controller`.

What follows needs judgment.

## Queries

- Load related rows with the query: a relation or join (`relations`, `include`, `leftJoinAndSelect`), or one batch read by ids (`In(ids)`, `{ id: { in: ids } }`)
- ORM reads name their columns too (`select: ['id', 'email']`) when the entity has wide or sensitive columns
- Change many rows with one statement (`UPDATE ... WHERE`, `updateMany`), not a load-modify-save loop

## Transactions

- Writes that must succeed or fail together run in one transaction (`dataSource.transaction`, `prisma.$transaction`). Every call inside uses the transaction's manager or client, not the injected repository
- No network calls (HTTP, email, queues) inside a transaction: they hold locks while waiting, and cannot roll back. Publish after commit (outbox table when it must not be lost)

## Indexes

- Index the columns hot queries filter, join, and sort on. In a composite index, equality columns come first, then the range or sort column. Confirm with `EXPLAIN` on production-sized data

## Migrations

- Every schema change is a generated migration, reviewed with the code. A breaking change (rename, drop, type change) goes expand, migrate data, contract, across releases (`migration-patterns`)

## Soft delete

- Use it when the product needs undo, audit, or history. Then use the ORM's built-in (`@DeleteDateColumn`, a Prisma extension) so every query filters deleted rows, and add the deleted column to unique indexes
