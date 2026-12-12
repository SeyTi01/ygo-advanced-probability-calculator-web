import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const suite = 'Full test suite';
const required = ['.NET and JavaScript tests', 'Published site verification', suite];

export function reportRefreshCi(run, api) {
    if (!/^codex\/card-data-refresh(-(main|dev)-[1-9]\d*)?$/.test(run.head_branch)
        || !/^[0-9a-f]{40}$/.test(run.head_sha) || !Number.isSafeInteger(run.id)
        || run.status !== 'completed' || run.path !== '.github/workflows/tests.yml'
        || run.event !== 'workflow_dispatch' || run.actor?.login !== 'github-actions[bot]') {
        throw new Error('Unexpected refresh test run');
    }

    const { jobs } = api(`actions/runs/${run.id}/jobs?filter=latest&per_page=100`);
    const results = required.map(name => {
        const matches = jobs.filter(job => job.name === name);
        const [job] = matches;
        if (matches.length !== 1 || job.run_id !== run.id || job.head_sha !== run.head_sha || job.status !== 'completed') {
            throw new Error(`Missing or inconsistent test evidence for ${name}`);
        }
        return job;
    });
    const passed = run.conclusion === 'success' && results.every(job => job.conclusion === 'success');
    for (const job of results) {
        const success = job.name === suite ? passed : job.conclusion === 'success';
        api(`statuses/${run.head_sha}`, {
            context: job.name, state: success ? 'success' : 'failure', target_url: job.html_url,
            description: `Card refresh tests, run ${run.id}`
        });
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
    reportRefreshCi(event.workflow_run, (endpoint, body) => JSON.parse(execFileSync('gh',
        ['api', `repos/{owner}/{repo}/${endpoint}`, ...(body ? ['--method', 'POST', '--input', '-'] : [])],
        { encoding: 'utf8', input: JSON.stringify(body) })));
}
