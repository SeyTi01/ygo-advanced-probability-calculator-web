import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { stageRefreshBundle, ensureRefreshCi, publishRefresh, publishScheduledRefresh } from './publish-refresh.mjs';
import { refreshPaths, dataRoot } from './refresh-card-data.mjs';

const branch = 'codex/card-data-refresh';
const sha = 'a'.repeat(40);

test('publication stages every locale asset and projection, including future registered locales', async () => {
    const root = await mkdtemp(join(tmpdir(), 'refresh-index-'));
    const env = { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' };
    for (const key of Object.keys(env)) {
        if (/^GIT_(AUTHOR|COMMITTER|CONFIG_COUNT|CONFIG_KEY|CONFIG_VALUE|DIR$|WORK_TREE$|INDEX_FILE$)/.test(key)) delete env[key];
    }
    const run = (program, args) => execFileSync(program, args, { cwd: root, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    try {
        run('git', ['init']);
        run('git', ['config', 'user.name', 'Refresh Test']);
        run('git', ['config', 'user.email', 'refresh@example.invalid']);
        const locales = ['de', 'ja', 'fr', 'it', 'pt', 'es'].map(id => ({ id, cardNames: { asset: `data/card-names.${id}.v1.json` } }));
        for (const path of refreshPaths(locales)) {
            await mkdir(dirname(join(root, path)), { recursive: true });
            await writeFile(join(root, path), 'baseline\n');
        }
        run('git', ['add', '.']);
        run('git', ['commit', '-m', 'Fixture']);
        for (const path of refreshPaths(locales)) await writeFile(join(root, path), 'refreshed\n');
        await writeFile(join(root, 'policy.json'), 'must not publish');
        assert.equal(stageRefreshBundle(locales, run), true);
        assert.deepEqual(run('git', ['diff', '--cached', '--name-only']).split('\n').sort(), refreshPaths(locales).sort());
        run('git', ['commit', '-m', 'Complete bundle']);
        for (const locale of locales) assert.equal(run('git', ['show', `HEAD:YGOProbabilityCalculatorBlazor/wwwroot/${locale.cardNames.asset}`]), 'refreshed');
        assert.equal(stageRefreshBundle(locales, run), false);
        run('git', ['add', 'policy.json']);
        assert.throws(() => stageRefreshBundle(locales, run), /Unexpected staged/);
    } finally { await rm(root, { recursive: true, force: true }); }
});

test('CI dispatch uses the existing workflow exactly once per head and preserves completed failures', () => {
    for (const runs of [[], [{ head_sha: 'b'.repeat(40), head_branch: branch, event: 'push' }]]) {
        const calls = [];
        const run = (program, args) => {
            calls.push([program, args]);
            return args[0] === 'api' ? JSON.stringify({ workflow_runs: runs }) : '';
        };
        assert.equal(ensureRefreshCi(sha, branch, run), true);
        assert.deepEqual(calls.at(-1), ['gh', ['workflow', 'run', 'tests.yml', '--ref', branch]]);
        assert.ok(calls[0][1].includes(`head_sha=${sha}`));
    }
    for (const event of ['push', 'workflow_dispatch']) {
        for (const status of ['queued', 'in_progress', 'completed']) {
            let calls = 0;
            assert.equal(ensureRefreshCi(sha, branch, () => {
                calls++;
                return JSON.stringify({ workflow_runs: [{ head_sha: sha, head_branch: branch, event, status, conclusion: 'failure' }] });
            }), false);
            assert.equal(calls, 1);
        }
    }
    assert.throws(() => ensureRefreshCi(sha, branch, () => { throw new Error('API unavailable'); }), /API unavailable/);
    assert.throws(() => ensureRefreshCi(sha, branch, () => '{}'), /Invalid CI/);
});

function publicationFixture({ expectedSha = sha, remoteSha = sha, fail, runs = [], hasPr = true, ahead = true } = {}) {
    const calls = [];
    const run = (program, args) => {
        calls.push([program, args]);
        if (fail?.(program, args)) throw new Error('Publication stopped');
        if (program === 'git') {
            if (args[0] === 'branch') return branch;
            if (args[0] === 'rev-list') return ahead ? '1' : '0';
            if (args[0] === 'rev-parse') return sha;
            if (args[0] === 'ls-remote') return `${remoteSha}\trefs/heads/${branch}`;
        }
        if (program === 'gh') {
            if (args[0] === 'api') return JSON.stringify({ workflow_runs: runs });
            if (args[0] === 'pr' && args[1] === 'list') return hasPr ? '350' : '';
        }
        return '';
    };
    return { calls, options: { branch, expectedSha, sourceDir: tmpdir(),
        locales: ['de', 'ja', 'fr', 'it', 'pt'].map(id => ({ id, cardNames: { asset: `data/card-names.${id}.v1.json` } })), run } };
}

test('unchanged generation recovers PR creation/CI dispatch after an interrupted publication', async () => {
    for (const hasPr of [true, false]) {
        const { calls, options } = publicationFixture({ hasPr });
        await publishRefresh(options);
        assert.ok(calls.some(([program, args]) => program === 'gh' && args[0] === 'workflow'));
        assert.equal(calls.some(([program, args]) => program === 'gh' && args[1] === 'create'), !hasPr);
        assert.ok(!calls.some(([program, args]) => program === 'gh' && args[1] === 'merge'));
        assert.ok(!calls.some(([program, args]) => program === 'git' && ['push', 'commit'].includes(args[0])));
    }
    const { calls, options } = publicationFixture({ ahead: false, expectedSha: '' });
    await publishRefresh(options);
    assert.ok(!calls.some(([program]) => program === 'gh'));
});

function scheduledFixture({ base = 'main', changed = true, moved = false, retry = false, edited = false,
    prChanges = {}, tested = false, failDispatch = false } = {}) {
    const calls = [];
    const head = `codex/card-data-refresh-${base}-123`;
    const parent = 'b'.repeat(40);
    const pr = { number: 42, baseRefName: base, headRefName: head, headRefOid: sha, isCrossRepository: false,
        isDraft: false, author: { login: 'app/github-actions' }, ...prChanges };
    let remote = retry ? sha : '';
    const locales = [{ id: 'de', cardNames: { asset: 'data/card-names.de.v1.json' } }];
    let staged = false;
    const run = (program, args) => {
        calls.push([program, ...args]);
        if (program === 'git') {
            if (args[0] === 'add') staged = changed;
            if (args[0] === 'diff' && args.includes('--name-only') && staged) return `${dataRoot}/card-catalog.v1.json`;
            if (args[0] === 'rev-parse') return args[1] === 'HEAD' ? sha : parent;
            if (args[0] === 'show' && args.includes('--format=%P')) return moved ? 'other parent' : parent;
            if (args[0] === 'show') return edited && args.at(-1) === sha ? 'reviewer changed tree' : 'same commit';
            if (args[0] === 'ls-remote') return remote;
            if (args[0] === 'push') remote = sha;
        }
        if (program === 'gh') {
            if (args[1] === 'list') return JSON.stringify(retry ? [pr] : []);
            if (args[1] === 'create') return 'https://example.invalid/pull/42';
            if (args[1] === 'view') return JSON.stringify(pr);
            if (args[0] === 'api') return JSON.stringify({ workflow_runs: tested
                ? [{ head_sha: sha, head_branch: head, event: 'workflow_dispatch' }] : [] });
            if (args[0] === 'workflow' && failDispatch) throw new Error('Dispatch failed');
        }
        return '';
    };
    return { calls, head, options: { base, runId: '123', sourceDir: tmpdir(), locales, run } };
}

test('scheduled refresh publishes each base independently and requests its protected merge after CI dispatch', () => {
    for (const [base, method] of [['main', '--merge'], ['dev', '--rebase']]) {
        const { calls, head, options } = scheduledFixture({ base });
        publishScheduledRefresh(options);
        assert.ok(calls.some(call => call[1] === 'rev-parse' && call[2] === `origin/${base}`));
        assert.deepEqual(calls.filter(call => call[1] === 'push'), [
            ['git', 'push', `--force-with-lease=refs/heads/${head}:`, 'origin', `HEAD:refs/heads/${head}`]
        ]);
        assert.deepEqual(calls.find(call => call[2] === 'create').slice(3, 7), ['--head', head, '--base', base]);
        assert.deepEqual(calls.slice(-2), [
            ['gh', 'workflow', 'run', 'tests.yml', '--ref', head],
            ['gh', 'pr', 'merge', '42', '--auto', method, '--match-head-commit', sha]
        ]);
    }
});

test('scheduled no-op does nothing and retries resume only missing work for the reproduced head', () => {
    const noop = scheduledFixture({ changed: false });
    publishScheduledRefresh(noop.options);
    assert.ok(!noop.calls.some(call => call[0] === 'gh' || ['commit', 'push'].includes(call[1])));
    for (const pending of [false, true]) {
        const { options, calls } = scheduledFixture({ retry: true, tested: true,
            prChanges: { autoMergeRequest: pending ? { mergeMethod: 'MERGE' } : null } });
        publishScheduledRefresh(options);
        assert.ok(!calls.some(call => call[1] === 'push' || call[1] === 'workflow' || call[2] === 'create'));
        assert.equal(calls.some(call => call[2] === 'merge'), !pending);
    }
});

test('a stale base, modified retry, unexpected PR or failed CI dispatch cannot request a merge', () => {
    for (const settings of [{ base: 'release' }, { moved: true }, { retry: true, edited: true }, { failDispatch: true },
        ...[{ isCrossRepository: true }, { isDraft: true }, { author: { login: 'reviewer' } },
            { headRefOid: 'other' }, { headRefName: branch }, { baseRefName: 'dev' }].map(prChanges => ({ prChanges }))]) {
        const { options, calls } = scheduledFixture(settings);
        assert.throws(() => publishScheduledRefresh(options), /Invalid scheduled|base changed|differs|Unexpected scheduled|Dispatch failed/);
        assert.ok(!calls.some(call => call[2] === 'merge'));
        if (settings.moved || settings.edited) assert.ok(!calls.some(call => call[1] === 'push' || call[0] === 'gh'));
    }
});

test('rebased no-op publishes with an exact lease, while changed base/remote/lease stop before CI', async () => {
    const expectedSha = 'b'.repeat(40);
    const fixture = publicationFixture({ expectedSha });
    await publishRefresh(fixture.options);
    assert.ok(fixture.calls.some(([program, args]) => program === 'git' && args[0] === 'push'
        && args.includes(`--force-with-lease=refs/heads/${branch}:${expectedSha}`)));
    for (const settings of [
        { fail: (program, args) => program === 'git' && args[0] === 'merge-base' },
        { expectedSha, fail: (program, args) => program === 'git' && args[0] === 'push' },
        { remoteSha: expectedSha }
    ]) {
        const { calls, options } = publicationFixture(settings);
        await assert.rejects(publishRefresh(options), /Publication stopped|head changed/);
        assert.ok(!calls.some(([program]) => program === 'gh'));
    }
});
