import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { auditRoot, candidateAudit, readRefreshSources } from './refresh-card-data.mjs';

const title = 'Review new archetype candidates';
const marker = '<!-- ygo-archetype-review:';
const end = '<!-- /ygo-archetype-review -->';
const bot = 'github-actions[bot]';

function reviewText(pending) {
    if (!pending.length) return 'No archetype candidates currently need review.';
    let text = `**Pending archetype candidates (${pending.length})**\n\nCheck English card text for group references, aliases and exclusions. `
        + 'Update `infrastructure/card-catalog/archetype-policy.json`, add regression tests and replay the checkpoint.\n\n'
        + 'The refresh replaces this list. Keep review notes in comments or outside the marked section.\n';
    for (const { name, provider, yamlYugi } of pending) {
        const sources = [provider && 'YGOPRODeck', yamlYugi && 'YAML Yugi'].filter(Boolean).join(', ');
        // Indented code keeps upstream Markdown, mentions and links inert. Never allow a literal end marker.
        const row = `\n    ${JSON.stringify(name).replaceAll('<', '\\u003c')}  (${sources})`;
        if (text.length + row.length > 58000) return text + '\n\nList truncated. See the full vocabulary in the linked checkpoint.';
        text += row;
    }
    return text;
}

export function trackArchetypes({ candidates, retrievedAt, runId, repository, baseline }, api) {
    const timestamp = Date.parse(retrievedAt);
    if (!Number.isFinite(timestamp) || !Number.isFinite(Date.parse(baseline)) || !/^[1-9]\d*$/.test(runId)) {
        throw new Error('Invalid candidate review source');
    }
    if (timestamp < Date.parse(baseline)) return;
    const pending = new Set(candidates.reviewRequired);
    const entries = candidates.evidence.filter(item => pending.has(item.name));
    if (entries.length !== pending.size) throw new Error('Missing archetype candidate evidence');

    // The repository issues endpoint also returns PRs. Never edit a human's matching title.
    const issues = api(`issues?state=all&creator=${encodeURIComponent(bot)}&per_page=100`);
    const matches = issues.filter(issue => !issue.pull_request && issue.user?.login === bot
        && (issue.body?.includes(marker) || issue.body?.includes(end)));
    if (matches.length > 1) throw new Error('Multiple archetype review issues');
    const [issue] = matches;
    if (!issue && !pending.size) return;

    // Include even rows beyond the issue body limit, but ignore changes to run IDs on retries.
    const digest = createHash('sha256').update(JSON.stringify(entries)).digest('hex');
    const source = `[Refresh checkpoint](https://github.com/${repository}/actions/runs/${runId})`;
    const block = `${marker}${timestamp}:${digest} -->\n${reviewText(entries)}\n\n${source}\n${end}`;
    if (!issue) return api('issues', 'POST', { title, body: block });

    const { body, number } = issue;
    const start = body.indexOf(marker);
    const stop = body.indexOf(end);
    const previous = body.slice(start + marker.length).match(/^(\d+):([a-f0-9]{64}) -->/);
    if (start < 0 || !previous || stop < start || body.lastIndexOf(marker) !== start || body.lastIndexOf(end) !== stop) {
        throw new Error('Invalid archetype review markers');
    }
    const lastReported = Number(previous[1]);
    if (lastReported > timestamp) return;
    const state = pending.size ? 'open' : 'closed';
    // Keep the latest checkpoint while review is pending, even when the list is unchanged.
    if (issue.state === state && previous[2] === digest && (!pending.size || lastReported === timestamp)) return;

    return api(`issues/${number}`, 'PATCH', {
        state, body: body.slice(0, start) + block + body.slice(stop + end.length)
    });
}

function github(endpoint, method, data) {
    const args = ['api', `repos/{owner}/{repo}/${endpoint}`];
    if (method) args.push('--method', method, '--input', '-');
    else args.push('--paginate', '--slurp');
    const result = JSON.parse(execFileSync('gh', args, {
        encoding: 'utf8', input: JSON.stringify(data), maxBuffer: 16 * 1024 * 1024
    }));
    return method ? result : result.flat();
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const input = process.argv[2];
    const { retrievedAt } = await readRefreshSources(input);
    const current = JSON.parse(await readFile(resolve(auditRoot, 'audit.json'), 'utf8'));
    const read = async file => JSON.parse(await readFile(resolve(input, file), 'utf8'));
    const candidates = candidateAudit(await read('archetypes.json'), await read('series.json'));
    trackArchetypes({ candidates, retrievedAt, baseline: current.source.retrievedAt,
        runId: process.env.GITHUB_RUN_ID, repository: process.env.GITHUB_REPOSITORY }, github);
}
