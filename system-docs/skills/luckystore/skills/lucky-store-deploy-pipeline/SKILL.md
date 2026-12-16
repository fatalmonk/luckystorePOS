---
metadata:
  version: "1.3.0"
  verified_as_of: "2026-12-17"
  regression_coverage: "skill-remediation-regression-fixtures"
  remediation_task: "LS-SKILL-REMEDIATION-20261217"
name: lucky-store-deploy-pipeline
description: Safely prepare and release Lucky Store changes to Hostinger storefront production, Vercel admin, storefront previews, or the Cloudflare image Worker. Use when asked to commit, push, deploy, release, verify, or roll back.
---

# Lucky Store Deploy Pipeline

Release only the surfaces the user explicitly authorizes. Inspection, review, or preparation does not authorize commits, pushes, deployments, aliases, rollbacks, or infrastructure changes.

## Deployment map

- Customer storefront production (luckystore1947.com): Hostinger behind Cloudflare, released through .github/workflows/storefront-hostinger.yml.
- Customer storefront previews: Vercel project lucky-store. Its ignored-build step intentionally skips production-target builds; do not change it to publish storefront production without an explicit deployment decision.
- Admin web (admin.luckystore1947.com): Vercel project lucky-store-pos.
- Product image Worker (images.luckystore1947.com): cloudflare/workers/images.

Before each release, read the current root AGENTS.md, DEPLOYMENT.md, and relevant workflow or provider configuration. These files govern live deployment details.

## Safety rules

- Confirm commit, push/PR, deploy, and rollback authorization separately.
- Preserve unrelated dirty-worktree changes; never stage broad globs.
- Keep secrets, tokens, passwords, and private environment values out of skills, commands, commits, and output.
- Do not weaken test-project preflights, RLS, tenant isolation, or production gates.
- Stop at the first failed validation, deployment, alias, or health check.
- Record the current production version before any authorized production mutation.
- Do not deploy an unreviewed dirty worktree. Use the reviewed commit or an isolated clean worktree.
- Do not manually upload app.zip for normal customer storefront releases.

## 1. Scope and preflight

Confirm the authorized app(s) and requested actions. Inspect:

    rtk git status --short
    rtk git branch --show-current
    rtk git diff --name-status
    git diff --check

Map changed app and shared dependency files to affected release surfaces. Preserve unrelated staged and unstaged user work. Before publishing, fetch the base branch and check divergence; do not merge, rebase, reset, stash, or switch over user changes without authorization.

For Vercel, verify the linked team/project and expected alias before running a deployment command. For Cloudflare, verify the authenticated account and Worker configuration without printing token values. Never create or relink a provider project implicitly.

## 2. Validate affected code

Always run git diff --check and the repository secret scan. Run the focused lint, typecheck, build, and relevant tests for each changed app. Report skipped checks distinctly from passed checks.

For the storefront, read the current Hostinger workflow. The normal main-branch workflow builds one immutable artifact, deploys it to staging, runs the configured staging smoke suite, then deploys that same artifact to production and runs production smoke checks. Playwright E2E and load checks are NOT wired into this workflow yet — do not describe them as configured. Database migration parity is inactive and must not be assumed validated. A manual workflow dispatch can select staging or production; production promotion remains gated on successful staging validation.

Keep storefront preview/E2E mutations on the Supabase test project. Preserve CI preflight that rejects the production project for order mutations. Never print credentials or full secret values.

## 3. Prepare a reviewable commit

Prefer a focused codex/<topic> branch and PR. Stage exact paths only:

    git add -- <explicit-paths>
    git diff --cached --check
    rtk git diff --cached

Review the staged diff and run the secret scan against it. Commit only when explicitly authorized. Push only when explicitly authorized; prefer git push -u origin HEAD from the reviewed branch. Direct-to-main publication requires explicit authorization and a clean, fast-forward-safe main.

## 4. Release authorized surfaces

### Customer storefront

Use .github/workflows/storefront-hostinger.yml for normal releases. A storefront-related push to main triggers the configured release workflow. For a manual run, inspect its inputs and select only the authorized target. Do not upload app.zip manually or bypass staging validation. Verify the same expected commit/artifact passed staging before production promotion.

For rollback, use Hostinger's previously validated release controls only when rollback is explicitly authorized or included in the original release request. Rerun production smoke checks afterward.

### Admin web

Deploy only from the verified Vercel lucky-store-pos project and only when authorized. Shared root dependency changes may trigger an admin build even if no admin source files changed; distinguish a preview build from production deployment.

### Image Worker

Deploy only when its files changed and the Worker was authorized. Inspect wrangler.toml, account identity, bindings, and routes without exposing secrets. Do not bundle unrelated Workers or migrations into the release.

## 5. Verify and report

- Confirm provider status, expected commit, and production alias.
- Smoke-test the affected route or Worker behavior; do not perform destructive business actions.
- Inspect relevant runtime logs for release-related errors.
- Stop if a health check fails; report the observed failure and known previous production version. Do not roll back without authorization.

Report the exact commit/branch, changed files, release surfaces, validation results, deployment state, health evidence, skipped checks, and rollback status.
