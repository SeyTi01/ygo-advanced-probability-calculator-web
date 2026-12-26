import assert from 'node:assert/strict';
import test from 'node:test';
import { candidateAudit } from './refresh-card-data.mjs';
import { trackArchetypes } from './track-archetypes.mjs';

const bot = { login: 'github-actions[bot]' };
const context = {
    baseline: '2026-12-05T09:24:15.985000+00:00', retrievedAt: '2027-01-03T05:00:00Z',
    repository: 'owner/repository', runId: '37'
};

function refresh(issues, provider, series = {}, overrides = {}) {
    // All provider names have already appeared on a previous run.
    const candidates = candidateAudit(provider.map(archetype_name => ({ archetype_name })), series, provider);
    return trackArchetypes({ ...context, candidates, ...overrides }, (path, method, data) => {
        if (!method) {
            assert.match(path, /^issues\?state=all&creator=github-actions%5Bbot%5D/);
            return issues;
        }
        return { path, method, ...data };
    });
}

test('one bot tracker follows outstanding candidates, including retries, resolution and later discoveries', () => {
    assert.equal(refresh([], ['D/D/D', 'Black', 'roid']), undefined);
    const created = refresh([], ['New Family', 'Both', 'HERO'], { 'Only YAML': {}, Both: {} });
    assert.equal(created.method, 'POST');
    assert.equal(created.path, 'issues');
    assert.match(created.body, /"New Family"  \(YGOPRODeck\)/);
    assert.match(created.body, /"Both"  \(YGOPRODeck, YAML Yugi\)/);
    assert.match(created.body, /"Only YAML"  \(YAML Yugi\)/);
    assert.doesNotMatch(created.body, /HERO/);
    assert.match(created.body, /owner\/repository\/actions\/runs\/37/);

    const issue = { number: 41, state: 'open', user: bot, body: `Before\n${created.body}\nAfter` };
    assert.equal(refresh([issue], ['Both', 'New Family'], { Both: {}, 'Only YAML': {} }, { runId: '38' }), undefined);

    const updated = refresh([issue], ['New Family', 'Other']);
    assert.equal(updated.method, 'PATCH');
    assert.equal(updated.path, 'issues/41');
    assert.equal(updated.state, 'open');
    assert.match(updated.body, /^Before\n[\s\S]*"Other"[\s\S]*\nAfter$/);
    assert.doesNotMatch(updated.body, /Only YAML|Both/);

    const resolved = refresh([issue], ['D/D/D']);
    assert.equal(resolved.state, 'closed');
    assert.doesNotMatch(resolved.body, /New Family/);
    const closed = { ...issue, ...resolved };
    assert.equal(refresh([closed], []), undefined);
    const reopened = refresh([closed], ['Another family']);
    assert.equal(reopened.path, 'issues/41');
    assert.equal(reopened.state, 'open');
});

test('manual replays cannot roll back a newer issue or a newer dev baseline', () => {
    const { body } = refresh([], ['New Family']);
    const issue = { number: 5, state: 'open', user: bot, body };
    assert.equal(refresh([issue], [], {}, { retrievedAt: '2026-12-31T23:59:59Z' }), undefined);
    const newer = refresh([issue], ['New Family'], {}, { runId: '44', retrievedAt: '2027-01-20T05:00:00Z' });
    assert.match(newer.body, /actions\/runs\/44/);
    assert.equal(refresh([{ ...issue, ...newer }], [], {}, { retrievedAt: '2027-01-10T05:00:00Z' }), undefined);
    assert.equal(refresh([], ['Old Label'], {}, { retrievedAt: '2026-12-01T00:00:00Z' }), undefined);
    assert.throws(() => refresh([issue], [], {}, { retrievedAt: 'invalid' }), /Invalid/);
});

test('tracker ownership requires a bot issue with one intact managed region', () => {
    const { title, body } = refresh([], ['New Family']);
    const issue = { number: 7, state: 'open', user: bot, title, body };
    const others = [
        { ...issue, user: { login: 'contributor' } }, { ...issue, pull_request: {} },
        { ...issue, body: 'Unrelated issue' }
    ];
    assert.equal(refresh(others, ['Other']).method, 'POST');
    assert.throws(() => refresh([issue, { ...issue, number: 8 }], ['Other']), /Multiple/);
    assert.throws(() => refresh([{ ...issue, body: body.slice(0, -4) }], ['Other']), /markers/);
    assert.throws(() => refresh([{ ...issue, body: body.slice(4) }], ['Other']), /markers/);
});

test('provider content stays in an indented code block and large lists remain bounded', () => {
    const name = '<!-- /ygo-archetype-review --> @someone [link](https://example.org)';
    const labels = Array.from({ length: 180 }, (_, i) => `${'x'.repeat(500)}${i}`);
    const { body } = refresh([], [name, ...labels]);
    assert.match(body, /\n    "\\u003c!-- \/ygo-archetype-review --> @someone/);
    assert.ok(body.length < 65536);
    assert.match(body, /truncated/);
    const issue = { number: 7, state: 'open', user: bot, body };
    assert.equal(refresh([issue], [name, ...labels]), undefined);
    assert.equal(refresh([issue], [name, ...labels, 'zzz']).method, 'PATCH');
});
