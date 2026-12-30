# Lucky Store skill source

This directory owns the Lucky Store deployment, design system, monthly
flyer and branch-cleanup skills. The source is `skills/`; `SHA256.json`
inventories every installed file. Versions are 1.3.0, 1.0.2, 1.0.0 and
2.1.0 respectively.
The separately maintained addyosmani/agent-skills checkout contains an older
deployment skill; it is not this source. Do not sync it automatically.

## Install and verify

Export this directory from the reviewed commit into a new directory:

```sh
git archive <commit> system-docs/skills/luckystore | tar -x -C <empty-directory>
cd <empty-directory>/system-docs/skills/luckystore
python3 install.py install
python3 install.py verify
```

The installer uses ~/.agents/skills for deployment and design and
~/.codex/skills for the flyer. Existing matching directories are retained;
different directories and symlink destinations are rejected. Codex's existing
deployment link may point at the ~/.agents copy. OpenCode can discover the
same directory through its configured skills paths. No global configuration
is changed. Use `--sandbox <directory>` for an isolated installation.

## Recovery

Before replacing any differing installation, preserve it in a new private
directory and record hashes. Restore the verified backup into an empty
destination, then compare hashes. Never overwrite an unreviewed installation.
The 2026-12-17 candidate backup is post remediation; it cannot recover the
original flyer or other files absent from the earlier backups. Earlier
`.backups_skill_remediation*` directories were moved into the verified primary
checkout recovery archive (20261216T231823Z); their names alone do not
establish completeness.

## Qualification

Run from the canonical source checkout, with an existing local Playwright
installation on `NODE_PATH` and Chrome executable on `CHROME_PATH`. Use
`LS_SKILL_REPO` to point at the candidate checkout if the source was exported.

- `python3 skills/lucky-store-design-system/tests/skill_remediation.py`
  (requires browser-computed palette qualification; no static-only fallback).
- `python3 qualification/palette.py --repo <candidate-checkout>` tests all
  28 documented light tokens, affected dark tokens, compatibility aliases,
  and negative color/cycle fixtures. Use `--revision <sha>` for a frozen
  comparison baseline.
- `SKILL_UNDER_TEST=skills/luckystore-branch-cleanup/SKILL.md python3 qualification/branch-cleanup-acceptance.py`
  exercises the tracked branch-cleanup skill source.
- `python3 qualification/assets.py` checks source hashes and PNG assets.
- Set `HTML2CANVAS_PATH` to the pinned 1.4.1 CDN script vendored at
  `qualification/html2canvas.min.js`
  (SHA-256 e87e550794322e574a1fda0c1549a3c70dae5a93d9113417a429016838eab8cb).
  Run `node qualification/templates.cjs` for real renderer PNG exports
  (all three social formats, both flyers, edits, image crop, failure recovery).
  It intercepts the exact CDN URL with verified bytes, denies other HTTP(S)
  requests and uses synthetic local product images. Remote fonts, live CDN
  availability inside browser, actual catalog image CORS and operator image
  generation are separate checks. No stub renderer counts as a positive export.

The browser remediation candidate is not installed over existing skills:
sandbox installation, hash verification and rollback evidence precede
independent review and owner approval. Preserve the original frozen source.

The earlier 35-test acceptance record covers the earlier candidate. It
does not approve the browser-remediation candidate. Independent review and owner
acceptance remain separate release gates. Flyer image generation is deferred.
