# Lucky Store skill source

This directory owns the Lucky Store deployment, design system and monthly
flyer skills. The source is `skills/`; `SHA256.json` inventories every
installed file. Versions are 1.3.0, 1.0.0 and 1.0.0 respectively.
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
`.backups_skill_remediation*` in the LuckyStore checkout are retained as
historical evidence; their names alone do not establish completeness.

## Qualification

Run the permanent suite at
`skills/lucky-store-design-system/tests/skill_remediation.py`. This preserved
suite reads the local LuckyStore origin/main ref and the installed flyer.
Run `qualification/branch-cleanup-acceptance.py` with
`SKILL_UNDER_TEST` pointing to the installed branch-cleanup SKILL.md.
That skill is a test dependency and is outside this installation.
Run `qualification/palette.py --repo <LuckyStore-checkout>` for the pinned
first-declaration comparison. Later CSS compatibility aliases can introduce
cycles; first-declaration comparisons do not establish computed CSS values.

For the optional bounded browser check, provide a local Playwright installation
through NODE_PATH and a Chrome executable through CHROME_PATH, then run
`node qualification/templates.cjs`. Network requests are blocked. The two
flyer handlers use a local html2canvas stand-in; the real CDN dependency and
remote fonts require separate qualification. The social kit uses its own
browser export path. The 2026-12-17 local Chrome check passed the two flyer
handlers with the stand-in and failed the social kit export at image loading.
The real CDN rendering path was not run.

The earlier 35-test acceptance record covers the earlier candidate. It
does not approve this 18-test candidate. Independent review and owner
acceptance remain separate release gates. Flyer image generation is deferred.
