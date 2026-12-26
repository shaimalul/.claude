---
name: terraform-patterns
description: Terraform judgment for AWS infrastructure built from a shared modules repo and per-workload consumer repos, covering layout, state backends, naming and tagging, variable validation, and module wrapping. Use when writing or reviewing Terraform.
user-invocable: false
---

# Terraform Patterns

Enforced by lint on every `.tf` and `backend-config/` edit, so this skill does not restate them: `tf/variable-type-description`, `tf/output-identifiers`, `tf/pinned-module`, `tf/global-tags`, `tf/backend-encrypt`, `tf/backend-lock`, `tf/required-version` (or a repo-wide `.terraform-version`), `tf/provider-version`, `tf/no-aws-auth`. `terraform apply` and `destroy` are the user's to run: `git-guardrails.js` denies them.

What follows needs judgment.

## Layout

- A shared modules repo (`terraform-modules`) is consumed by per-workload `tf-*` repos with one folder per region (`ca-central-1/`)
- In a consumer root module, number the files in dependency order (`01-networking.tf`, `02-cdn-ingress.tf`, `03-ecr.tf`); `providers.tf`, `variables.tf`, `locals.tf`, and `backend.tf` keep their names. Terraform orders by the graph; the numbers are for the reader
- Wrap upstream `terraform-aws-modules` in the shared repo instead of calling them from every consumer, so version bumps and hardened defaults happen in one place: EKS with access entries, IRSA, and a private endpoint; RDS multi-AZ in prod with IAM auth; ECR keeping the last 30 tagged images; S3 encrypted, versioned, public access blocked
- Reach another account through a provider alias with `assume_role { role_arn = "arn:aws:iam::${var.networking_account}:role/..." }`, not with keys

## State

- One S3 backend per region and environment: `backend "s3" {}` in `backend.tf`, its settings in `backend-config/<env>.conf`, passed with `-backend-config`
- Name the bucket `{org}-{app}-{env}-{region}-tfstate`

## Naming and tagging

- Build names from one prefix: `resources_prefix_name = "${local.general.prefix}-${local.general.app_name}-${local.general.env_name}"`
- Every taggable resource gets `tags = merge(local.global_tags, { Name = ... })`, with `env`, `project`, and `created_by` in `global_tags`; an untagged resource cannot be attributed for cost or ownership
- Add `validation {}` to a variable whose values are limited (environment names, sizes)

Run `terraform validate` and `terraform plan` before handing an apply to the user.
