import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { collectScope, run } from './index.mjs';

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'inspector-test-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null',
    '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', ...args],
  { cwd, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' }).trim();
  git('init', '--initial-branch=main');
  const put = (path, value) => writeFileSync(join(cwd, path), `${value}\n`);
  function commit(path, value) {
    put(path, value);
    git('add', '--', path);
    git('commit', '-m', 'fixture');
    return git('rev-parse', 'HEAD');
  }
  const root = commit('base.txt', 'root-content');
  git('update-ref', 'refs/remotes/origin/main', root);
  const head = commit('base.txt', 'committed-content');
  put('base.txt', 'staged-content');
  git('add', '--', 'base.txt');
  put('base.txt', 'working-content');
  put('untracked.txt', 'untracked-content');
  return { cwd, git, put, commit, root, head };
}

const settings = {
  INSPECTOR_BASE_URL: 'https://review.example.invalid/v1/',
  ['INSPECTOR_' + 'API_KEY']: ['fixture', 'credential'].join('-'),
  INSPECTOR_MODEL: 'fixture-model',
};

async function offline(args, cwd, env = settings) {
  const output = [];
  let called = false;
  try {
    await run(args, { cwd, env, write: (line) => output.push(line), fetchImpl: async () => {
      called = true;
      return new Response(null, { status: 500 });
    } });
  } finally {
    assert.equal(called, false, 'unexpected provider call');
  }
  return output.join('\n');
}

function providerReply(content) {
  return Response.json({ choices: [{ message: { content: JSON.stringify(content) } }] });
}

function providerReplyText(content) {
  return Response.json({ choices: [{ message: { content } }] });
}

test('default previews the tracked net patch and counts excluded untracked files', async (t) => {
  const { cwd } = fixture(t);
  const { patch, untrackedCount } = collectScope(cwd, { scope: 'working' });
  assert.match(patch, /^\+working-content$/m);
  assert.doesNotMatch(patch, /staged-content|untracked-content/);
  assert.equal(untrackedCount, 1);
  const preview = await offline([], cwd);
  assert.match(preview, /excluded untracked files: 1/);
  assert.match(preview, /Local preview only/);
  assert.doesNotMatch(preview, /working-content|untracked-content/);
});

test('staged and single-commit modes do not mix in working changes', (t) => {
  const { cwd, root, head } = fixture(t);
  const staged = collectScope(cwd, { scope: 'staged' }).patch;
  assert.match(staged, /^\+staged-content$/m);
  assert.doesNotMatch(staged, /working-content|untracked-content/);
  const revision = collectScope(cwd, { scope: 'rev', rev: head }).patch;
  assert.match(revision, /^\+committed-content$/m);
  assert.doesNotMatch(revision, /working-content|staged-content/);
  const initial = collectScope(cwd, { scope: 'rev', rev: root }).patch;
  assert.match(initial, /^\+root-content$/m);
  assert.doesNotMatch(initial, /committed-content/);
});

test('branch and revision ranges use documented tree comparisons', (t) => {
  const { cwd, git, commit, root, head } = fixture(t);
  git('restore', '--source=HEAD', '--staged', '--worktree', '--', 'base.txt');
  git('switch', '-c', 'other', root);
  const other = commit('other.txt', 'other-content');
  git('switch', 'main');
  const branch = collectScope(cwd, { scope: 'branch', base: 'other' }).patch;
  const mergeBase = collectScope(cwd, { scope: 'rev', rev: `${other}...${head}` }).patch;
  assert.equal(branch, mergeBase);
  assert.equal(branch, collectScope(cwd, { scope: 'branch' }).patch);
  assert.match(branch, /^\+committed-content$/m);
  assert.doesNotMatch(branch, /other-content/);
  const endpoints = collectScope(cwd, { scope: 'rev', rev: `${other}..${head}` }).patch;
  assert.match(endpoints, /^-other-content$/m);
});

test('invalid revisions, incompatible flags and missing bases stop before sending', async (t) => {
  const { cwd } = fixture(t);
  await assert.rejects(offline(['--rev', 'missing-ref', '--send'], cwd), /Could not resolve a commit/);
  await assert.rejects(offline(['--rev', 'HEAD..', '--send'], cwd), /Invalid revision range/);
  await assert.rejects(offline(['--branch', '--base', 'missing-base', '--send'], cwd), /Could not resolve a commit/);
  await assert.rejects(offline(['--staged', '--branch', '--send'], cwd), /Choose only one review scope/);
});

test('send requires an explicit HTTPS endpoint, a dedicated key and a model', async (t) => {
  const { cwd } = fixture(t);
  await assert.rejects(offline(['--send'], cwd, {}), /--send requires/);
  for (const endpoint of ['http://review.example.invalid', 'https://review.example.invalid/?mode=x']) {
    await assert.rejects(offline(['--send'], cwd, { ...settings, INSPECTOR_BASE_URL: endpoint }), /must use HTTPS/);
  }
  const { INSPECTOR_API_KEY, ...noDedicatedKey } = settings;
  const legacyEnv = { ...noDedicatedKey, ['OPENAI_' + 'API_KEY']: ['mock', 'legacy'].join('-') };
  await assert.rejects(offline(['--send'], cwd, legacyEnv), /--send requires/);
});

test('does not send large or empty patches', async (t) => {
  const { cwd, put, head } = fixture(t);
  put('base.txt', 'x'.repeat(65_536));
  await assert.rejects(offline(['--send'], cwd), /exceeds 64 KiB/);
  assert.match(await offline(['--rev', `${head}..${head}`, '--send'], cwd), /No patch/);
});

test('send uses the explicit endpoint and prints only validated fields', async (t) => {
  const { cwd } = fixture(t);
  const output = [];
  let calls = 0;
  await run(['--staged', '--send'], { cwd, env: settings, write: (line) => output.push(line),
    fetchImpl: async (url, request) => {
      calls++;
      assert.equal(url, 'https://review.example.invalid/v1/chat/completions');
      assert.equal(request.redirect, 'error');
      assert.ok(request.signal instanceof AbortSignal);
      assert.ok(request.headers.Authorization === `Bearer ${settings.INSPECTOR_API_KEY}`);
      const body = JSON.parse(request.body);
      assert.ok(body.model === settings.INSPECTOR_MODEL);
      assert.ok(body.messages[1].content.includes('+staged-content'));
      assert.ok(!body.messages[1].content.includes('working-content'));
      return providerReply({ findings: [{ category: 'correctness', severity: 'medium', patchLine: 1, extra: 'mock-extra' }] });
    } });
  assert.equal(calls, 1);
  assert.match(output.join('\n'), /medium \| patch line 1/);
  assert.doesNotMatch(output.join('\n'), /mock-extra|staged-content/);
});

test('accepts provider JSON wrapped in an optional json code fence', async (t) => {
  const { cwd } = fixture(t);
  const output = [];
  await run(['--send'], { cwd, env: settings, write: (line) => output.push(line),
    fetchImpl: async () => providerReplyText('```json\n{"findings":[{"category":"correctness","severity":"low","patchLine":1}]}\n```') });
  assert.match(output.join('\n'), /low \| patch line 1/);
});

test('provider errors and invalid findings are rejected without printing their contents', async (t) => {
  const { cwd } = fixture(t);
  const invoke = (fetchImpl) => run(['--send'], { cwd, env: settings, write() {}, fetchImpl });
  await assert.rejects(invoke(async () => new Response('mock-error', { status: 429 })),
    (error) => /HTTP 429/.test(error.message) && !error.message.includes('mock-error'));
  await assert.rejects(invoke(async () => providerReply({ findings: [{ category: 'correctness', severity: 'high', patchLine: 800 }] })),
    /expected findings format/);
});
