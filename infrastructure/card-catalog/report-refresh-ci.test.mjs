import test from 'node:test';
import assert from 'node:assert/strict';
import { reportRefreshCi } from './report-refresh-ci.mjs';

const run = {
    id: 123, head_branch: 'codex/card-data-refresh-main-100', head_sha: 'a'.repeat(40),
    path: '.github/workflows/tests.yml', actor: { login: 'github-actions[bot]' },
    event: 'workflow_dispatch', status: 'completed', conclusion: 'success'
};
const contexts = ['.NET and JavaScript tests', 'Published site verification', 'Full test suite'];
const jobs = contexts.map((name, i) => ({
    name, run_id: run.id, head_sha: run.head_sha, status: 'completed', conclusion: 'success',
    html_url: `https://example.invalid/job/${i}`
}));

function report(event, results) {
    const statuses = [];
    reportRefreshCi(event, (endpoint, body) => {
        if (!body) {
            assert.equal(endpoint, 'actions/runs/123/jobs?filter=latest&per_page=100');
            return { jobs: results };
        }
        assert.equal(endpoint, `statuses/${run.head_sha}`);
        statuses.push(body);
    });
    return statuses;
}

test('dispatched tests report all three required results on the tested commit with individual job links', () => {
    for (const head_branch of [run.head_branch, 'codex/card-data-refresh-dev-100', 'codex/card-data-refresh']) {
        const statuses = report({ ...run, head_branch }, [...jobs].reverse());
        assert.deepEqual(statuses.map(s => s.context), contexts);
        assert.deepEqual(statuses.map(s => s.target_url), jobs.map(job => job.html_url));
        assert.ok(statuses.every(s => s.state === 'success'));
    }
});

test('failed, skipped and cancelled checks never produce a successful suite status', () => {
    for (const conclusion of ['failure', 'skipped', 'cancelled', 'timed_out']) {
        const statuses = report(run, [{ ...jobs[0], conclusion }, ...jobs.slice(1)]);
        assert.deepEqual(statuses.map(s => s.state), ['failure', 'success', 'failure']);
    }
    assert.equal(report({ ...run, conclusion: 'failure' }, jobs).at(-1).state, 'failure');
});

test('unrelated runs or incomplete, duplicate and mismatched job evidence cannot publish statuses', () => {
    for (const change of [{ event: 'push' }, { actor: { login: 'other' } }, { head_branch: 'other' },
        { path: '.github/workflows/other.yml' }, { status: 'in_progress' }]) {
        assert.throws(() => reportRefreshCi({ ...run, ...change }, () => assert.fail('Unexpected API request')), /Unexpected refresh/);
    }
    for (const results of [jobs.slice(0, 2), [...jobs, jobs[0]],
        ...[{ run_id: 456 }, { head_sha: 'b'.repeat(40) }, { status: 'queued' }].map(change => [...jobs.slice(0, 2), { ...jobs[2], ...change }])]) {
        assert.throws(() => reportRefreshCi(run, (_, body) => {
            assert.equal(body, undefined);
            return { jobs: results };
        }), /test evidence/);
    }
});
