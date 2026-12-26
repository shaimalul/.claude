---
name: docker-patterns
description: Docker judgment for multi-stage builds, non-root users, build secrets, image slimming, and the build context. Use when writing or reviewing Dockerfiles or .dockerignore files.
user-invocable: false
---

# Docker Patterns

Enforced by lint on every Dockerfile edit, so this skill does not restate them: `docker/pinned-base`, `docker/slim-base`, `docker/multi-stage`, `docker/non-root-user`, `docker/no-secret-env`, `docker/dockerignore`, `docker/apt-cleanup`, `docker/apk-no-cache`, `docker/layer-order`, `docker/prod-deps-only`, `docker/arch-neutral`. The runtime stage is the last one that is not a `test`, `dev`, or `debug` target.

What follows needs judgment.

- Keep the Dockerfile to the image. Health probes belong to the orchestrator: no `HEALTHCHECK` when Kubernetes probes run the service, since two health signals disagree on restarts. Use `HEALTHCHECK` only for plain Docker or Compose
- Multi-arch builds belong to CI (`docker buildx --platform`), not to the Dockerfile
- In CI, pull base images through a registry mirror (`public.ecr.aws/docker/library/node:22-alpine`) so Docker Hub rate limits cannot fail a build
- Keep the build context small: `.dockerignore` also leaves out `.git`, `dist/`, `coverage/`, and `node_modules`. Keep `node_modules` in the context only when the pipeline passes prebuilt dependencies in on purpose
- Copy only what runs into the runtime stage: the build output and production dependencies, never the sources, tests, or build tools
