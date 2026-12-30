---
name: luckystore-branch-cleanup
description: Use when closing a Lucky Store development task (TASK_CLOSE), auditing stale branches or worktrees, assessing squash integration, or investigating detached HEAD and orphaned commits.
metadata:
  version: "2.1.0"
---

# Lucky Store Branch and Worktree Cleanup

## Modes and authority

- `AUDIT` (default): read-only inventory and recommendations.
- `TASK_CLOSE`: reconcile the exact task branch, worktree, PR status, unpublished changes and remaining ownership. Without current authorization for the exact path/ref and operation, produce a read-only closure report and preserve them.
- `CLEANUP`: perform only individually authorized actions after the gates below pass. Authorization to remove a worktree does not authorize deleting its branch or generated assets.
- `RECOVERY`: read-only investigation of orphaned commits, broken refs or interrupted sessions. Do not create a rescue branch, tag or archive unless separately authorized. Verify any authorized preservation before reconsidering removal.

Read `LuckyStore/AGENTS.md` and the workspace `WORKSPACE-LIFECYCLE-POLICY.md`. Verify the real Git top-level/common directory, origin repository identity and default branch before relying on any evidence. The usual canonical checkout is `~/Desktop/Projects/LuckyStore`; confirm it with `git worktree list --porcelain -z`. Never remove the canonical checkout or delete `main`, `develop`, any other protected branch, or a branch that is still checked out in any worktree. Require any independent verification mandated by the workspace policy.

## Authorized post-merge retirement (standard task-close sequence)

When the user requests post-merge cleanup, execute the following sequence for the exact PR, subject to the canonical workspace policy. This sequence is the default going forward; it is not blanket authority for remote deletion or force operations. Explicit task-specific authorization for those operations remains required. Do not merge or deploy as part of cleanup.

1. Verify fresh GitHub PR state MERGED, repository, base main, exact head OID, head ref and merge OID. Inventory existing worktrees and protect unrelated dirty checkouts.
2. Fetch origin main, verify the remote base OID and integration commit ancestry. Locate the existing main checkout; if clean and inactive, run git merge --ff-only origin/main there. Never switch a dirty primary checkout or create a duplicate worktree. Verify local main equals origin/main.
3. Verify exact candidate tip equals the merged PR head. For squash merges, compare aggregate diffs and affected paths as described below; full tree equality (git diff --quiet <tip> <main>) is strong additional evidence, not commit reachability. Preserve unique history and evidence. A squash-integrated tip lacking ancestry needs a verified surviving durable ref or policy-approved recovery anchor before retirement; do not treat content equivalence alone as preservation of the original commit.
4. If explicitly authorized, delete the exact remote feature ref using git push --force-with-lease=refs/heads/<branch>:<verified-head-oid> origin :refs/heads/<branch>. Recheck remote ref absence with git ls-remote --heads origin refs/heads/<branch>; a lease rejection is HOLD, never retry with an unconditional deletion.
5. Recheck ownership, inactivity, locks, status, ignored assets and durable preservation immediately before removal. Only reproducible, approved generated assets may be retired; preserve meaningful ignored files. Use git worktree remove -- <exact-path> without force.
6. Delete the now-unattached local branch using git branch -d -- <branch> if ancestry permits. For a verified squash merge where normal deletion refuses, git branch -D -- <branch> is an exceptional operation only with explicit authorization, verified durable preservation of the exact tip, current integration evidence and all other policy gates satisfied. Otherwise retain and report HOLD.
7. Verify local main and origin/main OIDs, remote/local feature ref absence, worktree registration and path absence, surviving preservation anchor, and unrelated worktree inventory. Report actual before/after free space separately from removed directory footprint; record evidence and Project-Memory closure under existing policy.

If any gate fails, stop the affected action, preserve the target and report the precise blocker. Never weaken the canonical workspace policy. The PR #675 sequence is the operational pattern, not an exemption from preservation or authorization gates.

## Inventory and freshness

Record the real candidate path, current full HEAD OID, symbolic branch (or detached), lock/prunable state, upstream, stash/reflog dependencies, staged/unstaged/untracked files and relevant ignored files, and task owner. Use `git worktree list --porcelain -z`, `git for-each-ref`, `git rev-parse --verify 'HEAD^{commit}'` and `git status --porcelain=v1 -z --untracked-files=all --ignored=matching` in the candidate. Use read-only Git invocations (`GIT_OPTIONAL_LOCKS=0`) in report-only modes. Do not print sensitive file contents. Record filesystem free space when evaluating storage recovery.

Observe strict read-only and network scope. A local-only inventory labels locally cached remote refs `STALE` (if present) or `UNAVAILABLE`; a permitted read-only remote query may report its actual result without changing tracking refs. In an authorized cleanup, refresh from the verified origin (for example, `git fetch origin --prune` when tracking-ref pruning is in scope), capture success and the exact `refs/remotes/origin/main` OID. Confirm that the requested base was actually updated or verified and still exists on the expected origin. A command exit code alone is not proof when a fetch refspec excludes the base. If fetch fails or current remote ancestry or PR status is missing, continue reporting from local evidence, mark affected evidence `STALE` or `UNAVAILABLE`, and block any action depending on it. A successful fetch does not make PR metadata current. Never infer fresh PR status from a local commit message or cached tracking ref.

Classify branch dispositions as protected, active, merged by ancestry, squash-integrated, unpublished, archived, abandoned candidate, or unknown. Record whether integration into **current `origin/main`** is proved separately from whether standard Git deletion is eligible. Upstream synchronization, local `main`, integration into another base, and absence of a PR are insufficient for branch deletion.

## Detached HEAD and commit preservation

Capture the candidate's exact full HEAD OID. Identify a named durable ref that will survive **all** planned actions: a verified retained local branch or tag that is intentionally preserved, or a currently verified durable remote ref with independently confirmed retention. Never count a candidate's own HEAD, worktree metadata, reflog, `refs/stash`, a transient/tool ref, an unverified remote-tracking ref, or object existence (`git cat-file`, `git fsck`) as durable preservation. Do not count a ref scheduled for deletion, pruning, or uncertain retention.

Peel the chosen ref to a commit, record its full name/OID, and run `git merge-base --is-ancestor <exact-head-oid> <peeled-ref-oid>` in the verified repo. Exit 0 proves ancestry; exit 1 is no match; any other exit is unknown. Retain the worktree if no durable ref proves reachability. Squash or patch equivalence does not make the detached commit reachable. After authorized removal, resolve the same named ref afresh and repeat the ancestry test with the captured HEAD; stop further actions and report a preservation failure if the proof is lost. If the required proof depends on remote evidence, the freshness gate still applies.

## Squash integration and standard branch deletion

1. Verify a merged PR against the correct GitHub repository and `main` with exact PR number, head ref/OID, base, and merge commit. Obtain fresh PR data via an authorized read such as `gh pr view <number> --repo fatalmonk/luckystorePOS --json state,baseRefName,headRefName,headRefOid,mergeCommit`. Confirm the merge commit is an ancestor of freshly verified `refs/remotes/origin/main`. If exact PR history is ambiguous or unavailable, record that explicit limitation.
2. Compare the aggregate PR diff from its verified base to its exact head with the diff from the squash commit's parent to the squash commit. `git diff --no-ext-diff --no-textconv --binary` piped to `git patch-id --stable` is supporting evidence, not sole proof. Inspect targeted source differences at the union of affected paths, including deletions, modes, binary files and renames as applicable. Check both the integration commit and the current base for changes/reverts. Explain legitimate later changes with evidence or mark integration unknown.
3. Compare today's exact branch tip with the verified PR head. Retain additional/unexplained commits and any staged, unstaged, untracked or meaningful ignored changes. A merged PR is not proof those changes were published.
4. `SQUASH_MERGED_VERIFIED` identifies content integration only. Standard local branch deletion requires the exact tip's ancestry in current `origin/main`, no attached worktree, separate authorization, and successful `git branch -d -- <branch>`. If Git refuses, retain and report the refusal. Never switch to `git branch -D`, manually delete the ref, or change upstream/HEAD to make `-d` succeed. Force or other exceptional recovery operations require a separate authorization and workflow.

## Ownership, activity and dirty state

Resolve the candidate's absolute real path and match by path component (exact path or descendant). Corroborate all three inputs: current process CWDs (e.g. `lsof -nP -d cwd -Fn` on macOS or `/proc/<pid>/cwd` on Linux), relevant running agent/session registries (native list/status, workspace/service registries or owner-controlled equivalent), and the worktree ownership register and task owner disposition. Include builds, servers, editors, shared services and sessions that can act on the path from a different CWD. Match worktree and session identity, not just a process name or stale PID. Markers are leads only. Do not dump session transcripts or credentials. A relevant active process/session means `ACTIVE`; missing access, incomplete coverage, conflicting owner evidence or uncertain ownership means `UNKNOWN`. Preserve both `ACTIVE` and `UNKNOWN`. Where feasible, arrange an owner-confirmed quiescent window and prevent new agent assignments; if a handoff can race the removal and cannot be controlled, preserve.

Inspect the staged, unstaged, untracked and ignored inventory and archive dependencies. Dirty configuration and ignored assets may be valuable. For individually approved generated-file removal, verify provenance, exact real paths, absence of shared/symlink targets and current inactivity; measure reclaimed directory bytes and volume free space separately. Do not auto-commit, stash, reset, discard, or remove regenerated caches as part of a worktree action.

## Immediately before each authorized action

Repeat repository/target identity, authorization scope, lock and attachment state, exact HEAD/ref OIDs, status/ignored paths, preservation proofs, applicable remote/PR freshness, and live process/session/ownership checks immediately before that one destructive command. Abort on changes, uncertainties or intervening delays; do not reuse preflight results after another action or run bulk deletions. A user-supplied deadline or a clean status is not evidence of inactivity. Git does not atomically guard against external processes entering a worktree: keep the quiescent window through execution, otherwise retain.

- For an eligible linked worktree, use `git worktree remove -- <exact-path>` without force. For an attached branch, also prove the exact commit is durably preserved, the meaningful work integrated or otherwise explicitly preserved under workspace policy, and its owner has released the path. Then verify remaining worktree/ref inventories and re-test captured commit reachability. A worktree removed successfully does not imply its branch is eligible.
- For an eligible local branch, use `git branch -d -- <exact-branch>`. Verify remaining refs and the captured tip's reachability after deletion. Do not run remote deletion, force removal, reset, aggressive garbage collection or manual metadata repair in routine cleanup.
- For stale registrations, use `git worktree prune --dry-run --verbose` with the intended expiry/options. A missing directory may be moved, locked, or temporarily unmounted. Verify preservation, ownership, and absence, and repeat the dry run immediately before pruning. The prune command has no per-path target: if the exact set is not individually authorized, fully verified and stable, do not prune. Verify the remaining registrations and reachability after pruning.

## Closure and evidence

Report the mode, exact task branch/HEAD and worktree, PR state and freshness, unpublished changes, remaining owner/dependencies, what was retained or removed and why, and before/after evidence and storage if applicable. Use `HOLD` for blocked eligibility, `PARTIAL` for incomplete evidence or outcomes, and `GO` for verified outcome within the requested scope; GO does not grant further authorization.

Follow repository `AGENTS.md` and the canonical Project-Memory policy for persistent evidence. Where authorized, write the sanitized evidence under `Project-Memory/projects/luckystore/audits/` and journal under `Project-Memory/projects/luckystore/journal/`; verify the write, scoped local commit and journal check before reporting success. **Project-Memory unavailable:** continue using `AGENTS.md`, `CONTEXT-MAP.md`, relevant domain `CONTEXT.md` files and current evidence. Explicitly report **journal not written or verified** with the reason. Do not create an alternative journal, request unrestricted filesystem access, or claim a write or verification succeeded. Hand off the missing journal entry to a locally authorized owner.

Run the isolated Git regression fixtures with `python3 tests/acceptance.py` from the skill directory. Fixture passes are evidence for the documented Git procedures, not proof of agent compliance, session-registry coverage or independent qualification.
