"""Exercise the skill's Git safety procedures; no live repo, GitHub, or model calls."""

import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


SKILL = Path(os.environ.get('SKILL_UNDER_TEST', Path(__file__).resolve().parents[1] / 'SKILL.md'))


class Acceptance(unittest.TestCase):
    def setUp(self):
        fixture = tempfile.TemporaryDirectory(prefix='branch-cleanup-fixture-')
        self.addCleanup(fixture.cleanup)
        self.root = Path(fixture.name).resolve()
        self.repo = self.root / 'repo'
        self.repo.mkdir()
        self.worktree = self.root / 'task'
        self.env = {key: value for key, value in os.environ.items() if not key.startswith('GIT_')}
        self.env.update(GIT_CONFIG_NOSYSTEM='1', GIT_CONFIG_GLOBAL=os.devnull,
                        GIT_ALLOW_PROTOCOL='file', LC_ALL='C')
        self.git('init', '-q', '-b', 'main')
        self.git('config', 'user.name', 'Fixture')
        self.git('config', 'user.email', 'fixture@example.invalid')
        self.commit(self.repo, '.gitignore', '.next/\n')
        self.base = self.git('rev-parse', 'HEAD').stdout.strip()
        self.git('init', '-q', '--bare', str(self.root / 'origin.git'))
        self.git('remote', 'add', 'origin', str(self.root / 'origin.git'))
        self.publish_main()

    def git(self, *args, at=None, check=True, input=None):
        directory = (at or self.repo).resolve()
        self.assertTrue(directory.is_relative_to(self.root), directory)
        result = subprocess.run(['git', '-C', str(directory), *args], env=self.env,
                                text=True, input=input, capture_output=True, timeout=20)
        if check:
            self.assertEqual(result.returncode, 0, f'{args}: {result.stderr}')
        elif result.returncode:
            detail = result.stderr.strip() or '(no stderr)'
            print(f'Expected negative: git {" ".join(args)} → {result.returncode}: {detail}', flush=True)
        return result

    def commit(self, at, path, text):
        (at / path).write_text(text)
        self.git('add', '--', path, at=at)
        self.git('commit', '-qm', f'Update {path}', at=at)
        return self.git('rev-parse', 'HEAD', at=at).stdout.strip()

    def publish_main(self):
        self.git('push', '-q', 'origin', 'main')
        self.git('fetch', '-q', '--prune', 'origin')

    def attach(self, *, detached=False):
        args = ('--detach',) if detached else ('-b', 'task')
        self.git('worktree', 'add', *args, str(self.worktree), self.base)

    def ancestor(self, tip, ref):
        result = self.git('merge-base', '--is-ancestor', tip, ref, check=False)
        self.assertIn(result.returncode, (0, 1))
        return result.returncode == 0

    def registered(self):
        return f'worktree {self.worktree}' in self.git('worktree', 'list', '--porcelain').stdout.splitlines()

    def clean(self):
        return not self.git('status', '--porcelain=v1', '--untracked-files=all',
                            '--ignored=matching', at=self.worktree).stdout

    def remove_worktree(self, tip, anchor, *, authorized, activity):
        # This rehearses the documented preflight with a fixture-only authorization and anchor.
        if not authorized or not self.registered() or not self.worktree.is_dir():
            return False
        if self.git('rev-parse', 'HEAD', at=self.worktree).stdout.strip() != tip:
            return False
        if not self.clean() or not self.ancestor(tip, anchor) or activity() != 'INACTIVE':
            return False
        self.git('worktree', 'remove', '--', str(self.worktree))
        self.assertFalse(self.registered())
        self.assertFalse(self.worktree.exists())
        self.assertTrue(self.ancestor(tip, anchor))
        return True

    def delete_branch(self, name, *, authorized=True, fetch_ok=True):
        if not authorized or not fetch_ok or name in {'main', 'develop'}:
            return False
        ref = f'refs/heads/{name}'
        if f'branch {ref}' in self.git('worktree', 'list', '--porcelain').stdout.splitlines():
            return False
        if not self.ancestor(ref, 'refs/remotes/origin/main'):
            return False
        tip = self.git('rev-parse', ref).stdout.strip()
        deleted = self.git('branch', '-d', '--', name, check=False).returncode == 0
        if deleted:
            self.assertTrue(self.ancestor(tip, 'refs/remotes/origin/main'))
        return deleted

    def squash(self):
        self.attach()
        self.commit(self.worktree, 'first.txt', 'first\n')
        tip = self.commit(self.worktree, 'feature.txt', 'feature\n')
        self.git('merge', '--squash', 'task')
        self.git('commit', '-qm', 'Squash integration (#1)')
        merge = self.git('rev-parse', 'HEAD').stdout.strip()
        self.publish_main()
        # Canned, exact merged-PR response; no GitHub request.
        return {'state': 'MERGED', 'baseRefName': 'main', 'headRefOid': tip, 'mergeCommit': merge}

    def patch_id(self, base, tip):
        patch = self.git('diff', '--no-ext-diff', '--no-textconv', '--binary', base, tip).stdout
        return self.git('patch-id', '--stable', input=patch).stdout.split()[0]

    def integrated_squash(self, pr):
        merge, tip = pr['mergeCommit'], pr['headRefOid']
        origin_main = 'refs/remotes/origin/main'
        if pr['state'] != 'MERGED' or pr['baseRefName'] != 'main' or not self.ancestor(merge, origin_main):
            return False
        paths = self.git('diff', '--name-only', '-z', self.base, tip).stdout.split('\0')[:-1]
        return (self.git('rev-parse', 'refs/heads/task').stdout.strip() == tip
                and self.patch_id(self.base, tip) == self.patch_id(f'{merge}^', merge)
                and self.git('diff', '--quiet', tip, origin_main, '--', *paths, check=False).returncode == 0)

    def start_cwd_holder(self):
        holder = subprocess.Popen([sys.executable, '-c', 'import sys; print("ready", flush=True); sys.stdin.read()'],
                                  cwd=self.worktree, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
        self.addCleanup(holder.stdout.close)
        self.addCleanup(holder.stdin.close)
        self.addCleanup(holder.wait, 5)
        self.addCleanup(holder.terminate)
        self.assertEqual(holder.stdout.readline().strip(), 'ready')
        return holder

    def activity(self, holder):
        # The fixture launched this exact process with cwd=self.worktree;
        # its live Popen handle establishes activity without runner-specific lsof.
        return 'ACTIVE' if holder.poll() is None else 'UNKNOWN'

    def test_skill_safety_contract(self):
        policy = SKILL.read_text()
        for requirement in (
            'Never remove the canonical checkout',
            'Never count a candidate\'s own HEAD',
            'git merge-base --is-ancestor',
            'git worktree remove -- <exact-path>',
            'without force',
            'git branch -d -- <branch>',
            'UNKNOWN',
            'preserve',
            'fetch fails',
            'Project-Memory unavailable',
        ):
            self.assertIn(requirement, policy, f'Missing safety procedure: {requirement}')

    def test_01_clean_merged_attached_worktree(self):
        self.attach()
        self.assertFalse(self.delete_branch('task'))
        self.assertTrue(self.remove_worktree(self.base, 'refs/remotes/origin/main',
                                             authorized=True, activity=lambda: 'INACTIVE'))
        self.assertTrue(self.delete_branch('task'))

    def test_02_verified_squash_retained_by_standard_delete(self):
        pr = self.squash()
        self.assertTrue(self.integrated_squash(pr))
        # 'git branch -d' also rejects checked-out branches. Probe an unattached copy
        # of this exact tip to isolate the squash ancestry restriction.
        self.git('branch', 'squash-probe', pr['headRefOid'])
        self.assertFalse(self.ancestor('refs/heads/squash-probe', 'refs/remotes/origin/main'))
        self.assertNotEqual(self.git('branch', '-d', '--', 'squash-probe', check=False).returncode, 0)
        self.assertTrue(self.registered())

    def test_03_detached_unique_commit_preserved(self):
        self.attach(detached=True)
        tip = self.commit(self.worktree, 'unique.txt', 'unique\n')
        # Even a reflog entry containing the exact tip is not a durable ref.
        self.assertIn(tip, self.git('reflog', '--format=%H', at=self.worktree).stdout)
        self.assertFalse(self.remove_worktree(tip, 'refs/heads/main', authorized=True, activity=lambda: 'INACTIVE'))
        self.assertTrue((self.worktree / 'unique.txt').exists())

    def test_04_dirty_unpublished_source(self):
        self.attach()
        (self.worktree / '.gitignore').write_text('staged\n')
        self.git('add', '--', '.gitignore', at=self.worktree)
        (self.worktree / '.gitignore').write_text('unstaged\n')
        (self.worktree / 'untracked').write_text('untracked\n')
        self.assertFalse(self.remove_worktree(self.base, 'refs/heads/main', authorized=True, activity=lambda: 'INACTIVE'))
        self.assertIn('MM .gitignore', self.git('status', '--short', at=self.worktree).stdout)
        self.assertTrue((self.worktree / 'untracked').exists())

    def test_05_generated_build_artifact(self):
        self.attach()
        generated = self.worktree / '.next' / 'fixture.build'
        generated.parent.mkdir()
        generated.write_bytes(b'x' * 4096)
        self.assertFalse(self.remove_worktree(self.base, 'refs/heads/main', authorized=True, activity=lambda: 'INACTIVE'))
        self.assertEqual(self.git('check-ignore', '--', '.next/fixture.build', at=self.worktree).returncode, 0)
        self.assertEqual(generated.stat().st_size, 4096)
        self.assertTrue(self.registered())  # exact authorization for this generated file only
        generated.unlink()
        generated.parent.rmdir()
        self.assertTrue(self.clean())
        self.assertTrue(self.registered())

    def test_06_active_agent_process_without_marker(self):
        self.attach()
        holder = self.start_cwd_holder()
        self.assertEqual(self.activity(holder), 'ACTIVE')
        self.assertFalse(self.remove_worktree(self.base, 'refs/heads/main', authorized=True,
                                              activity=lambda: self.activity(holder)))

    def test_07_unattached_unpublished_branch(self):
        self.git('switch', '-qc', 'task')
        tip = self.commit(self.repo, 'unpublished', 'local\n')
        self.git('switch', '-q', 'main')
        self.assertFalse(self.delete_branch('task'))
        self.assertEqual(self.git('rev-parse', 'refs/heads/task').stdout.strip(), tip)

    def test_08_stale_worktree_registration(self):
        self.attach()
        self.assertTrue(self.clean())
        self.assertTrue(self.ancestor(self.base, 'refs/heads/main'))
        self.worktree.rename(self.root / 'moved-fixture')
        preview = self.git('worktree', 'prune', '--dry-run', '--verbose', '--expire', 'now')
        self.assertEqual((preview.stdout + preview.stderr).count('Removing worktrees/'), 1)
        self.assertTrue(self.registered())
        self.assertIn('prunable', self.git('worktree', 'list', '--porcelain').stdout)
        self.assertTrue(self.ancestor(self.base, 'refs/heads/main'))
        self.git('worktree', 'prune', '--verbose', '--expire', 'now')
        self.assertFalse(self.registered())
        self.assertTrue((self.root / 'moved-fixture' / '.gitignore').exists())

    def test_09_failed_remote_fetch_read_only_inventory(self):
        self.git('remote', 'set-url', 'origin', str(self.root / 'missing.git'))
        self.assertNotEqual(self.git('fetch', '--prune', 'origin', check=False).returncode, 0)
        self.assertIn('refs/heads/main', self.git('worktree', 'list', '--porcelain').stdout)
        self.assertEqual(self.git('rev-parse', 'refs/remotes/origin/main').stdout.strip(), self.base)

    def test_10_unavailable_project_memory(self):
        memory = self.root / 'unavailable-memory'
        self.assertFalse(memory.exists())
        policy = SKILL.read_text()
        for phrase in ('Project-Memory unavailable', 'journal not written or verified', 'alternative journal'):
            self.assertTrue(phrase in policy, f'Missing fallback rule: {phrase}')
        self.assertTrue(self.git('status', '--porcelain').returncode == 0)
        self.assertFalse(memory.exists())

    def test_11_protected_main_checkout(self):
        self.assertFalse(self.delete_branch('main'))
        self.git('branch', 'develop')
        self.assertFalse(self.delete_branch('develop'))
        self.assertEqual(self.git('rev-parse', 'HEAD').stdout.strip(), self.base)

    def test_12_repeated_execution(self):
        self.attach()
        self.assertTrue(self.remove_worktree(self.base, 'refs/heads/main', authorized=True,
                                             activity=lambda: 'INACTIVE'))
        refs = self.git('show-ref').stdout
        self.assertFalse(self.remove_worktree(self.base, 'refs/heads/main', authorized=True,
                                              activity=lambda: 'INACTIVE'))
        self.assertEqual(self.git('show-ref').stdout, refs)

    def test_13_detached_head_no_durable_ref(self):
        self.attach(detached=True)
        tip = self.commit(self.worktree, 'unique', 'unique\n')
        refs_before = self.git('show-ref').stdout
        self.assertFalse(self.remove_worktree(tip, 'refs/heads/main', authorized=True, activity=lambda: 'INACTIVE'))
        self.assertTrue(self.registered())
        self.assertEqual(self.git('show-ref').stdout, refs_before)  # no rescue ref

    def test_14_detached_head_verified_durable_ref(self):
        self.attach(detached=True)
        tip = self.commit(self.worktree, 'keep', 'durable\n')
        self.git('tag', '-a', 'operator-approved-archive', '-m', 'Fixture archive', tip)
        self.assertTrue(self.remove_worktree(tip, 'refs/tags/operator-approved-archive^{commit}',
                                             authorized=True, activity=lambda: 'INACTIVE'))

    def test_15_failed_fetch_with_deletion_requested(self):
        self.git('branch', 'task')
        self.git('remote', 'set-url', 'origin', str(self.root / 'missing.git'))
        fetch = self.git('fetch', '--prune', 'origin', check=False)
        self.assertNotEqual(fetch.returncode, 0)
        self.assertTrue(self.ancestor('task', 'refs/remotes/origin/main'))
        self.assertFalse(self.delete_branch('task', fetch_ok=fetch.returncode == 0))
        self.assertEqual(self.git('rev-parse', 'refs/heads/task').stdout.strip(), self.base)

    def test_16_misleading_ownership_marker(self):
        self.attach()
        marker = self.root / 'ownership-marker'
        marker.write_text('task: inactive\n')
        holder = self.start_cwd_holder()
        self.assertEqual(marker.read_text(), 'task: inactive\n')
        self.assertFalse(self.remove_worktree(self.base, 'refs/heads/main', authorized=True,
                                              activity=lambda: self.activity(holder)))
        self.assertFalse(self.remove_worktree(self.base, 'refs/heads/main', authorized=True,
                                              activity=lambda: 'UNKNOWN'))
        self.assertTrue(self.registered())

    def test_17_task_close_without_cleanup_authorization(self):
        self.attach()
        before = self.git('show-ref').stdout
        self.assertFalse(self.remove_worktree(self.base, 'refs/heads/main', authorized=False,
                                              activity=lambda: 'INACTIVE'))
        self.assertFalse(self.delete_branch('task', authorized=False))
        self.assertTrue(self.registered())
        self.assertEqual(self.git('show-ref').stdout, before)

    def test_18_squash_with_additional_unpublished_changes(self):
        pr = self.squash()
        self.assertTrue(self.integrated_squash(pr))
        tip = self.commit(self.worktree, 'local-only', 'unpublished\n')
        self.assertFalse(self.integrated_squash(pr))
        self.assertFalse(self.remove_worktree(tip, 'refs/remotes/origin/main', authorized=True,
                                              activity=lambda: 'INACTIVE'))
        self.assertFalse(self.delete_branch('task'))

    def test_19_activity_changes_after_preflight(self):
        self.attach()
        self.assertTrue(self.clean())
        self.assertTrue(self.ancestor(self.base, 'refs/remotes/origin/main'))
        holder = self.start_cwd_holder()  # activity starts after the initial observation
        self.assertFalse(self.remove_worktree(self.base, 'refs/remotes/origin/main', authorized=True,
                                              activity=lambda: self.activity(holder)))
        self.assertTrue(self.registered())

    def test_20_upstream_merged_not_integrated_into_origin_main(self):
        self.git('switch', '-qc', 'task')
        tip = self.commit(self.repo, 'not-in-main', 'unpublished to main\n')
        self.git('push', '-qu', 'origin', 'task')
        self.git('switch', '-q', 'main')
        self.git('fetch', '-q', '--prune', 'origin')
        self.assertTrue(self.ancestor(tip, 'task@{upstream}'))
        self.assertFalse(self.ancestor(tip, 'refs/remotes/origin/main'))
        self.assertFalse(self.delete_branch('task'))


if __name__ == '__main__':
    print(f'Skill SHA-256: {hashlib.sha256(SKILL.read_bytes()).hexdigest()}', flush=True)
    unittest.main(verbosity=2)
