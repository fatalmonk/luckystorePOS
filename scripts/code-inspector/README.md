# Lucky Store Code Inspector

A dependency-free Node.js CLI for previewing Git review scope and, optionally, requesting advisory review of a patch. Use Node.js 22+ and Git. This is not a CI gate or a substitute for review and tests.

```sh
node scripts/code-inspector/index.mjs --help
node scripts/code-inspector/index.mjs
node scripts/code-inspector/index.mjs --staged
node scripts/code-inspector/index.mjs --branch --base refs/remotes/origin/main
node scripts/code-inspector/index.mjs --rev HEAD
node scripts/code-inspector/index.mjs --rev 'HEAD~1..HEAD'
```

The default compares the tracked working tree with `HEAD` (the net result of staged and unstaged changes). `--staged` compares the index with `HEAD`. `--branch` compares the merge base of the selected base ref and `HEAD` with `HEAD`; it uses local refs and does not fetch. A single `--rev` reviews that commit against its first parent (or the empty tree for a root commit). `A..B` compares the two trees; `A...B` compares the merge base with `B`. Untracked content is never included. Git errors stop the review rather than select a different diff.

## Optional remote review

The default is local: only scope and size are reported, with no patch printed or network request. Before using `--send`, inspect the patch locally and confirm that the endpoint is approved to receive it. The CLI does **not** scan or redact the patch; do not submit credentials, customer data, or other restricted material. Set `INSPECTOR_BASE_URL` to the approved HTTPS OpenAI-compatible API base, provide a credential for that same endpoint via `INSPECTOR_API_KEY` using your normal secret-management process, and set `INSPECTOR_MODEL` (or use `--model`). The CLI has no provider fallback and does not load dotenv files. Do not put credentials into command arguments or repository files.

```sh
node scripts/code-inspector/index.mjs --staged --send
```

The configured provider receives the complete selected patch (maximum 64 KiB) and any `--prompt` focus. Requests have a 30-second timeout and do not follow redirects. The CLI reports model-suggested categories and one-based patch line numbers using fixed local text; it does not print raw provider responses or error bodies. Model findings are unverified, including an empty findings list. Do not include a secret in `--prompt`.

## Tests

```sh
node --test scripts/code-inspector/index.test.mjs
```

Tests use temporary Git repositories and an injected mock provider; they make no external requests.
