// node scripts/seo/browser-smoke.cjs <published-wwwroot>
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serve, launchOptions, usable } = require('../background-calculation/browser-support.cjs');

const site = 'https://ygo-calculator.pages.dev';
const title = 'Yu-Gi-Oh! Advanced Probability Calculator';
const paths = ['/', '/help'];
const runtime = '**/_framework/dotnet.native.*.wasm';

async function metadata(page) {
    return page.evaluate(() => {
        const values = (selector, property) => [...document.head.querySelectorAll(selector)].map(tag => tag[property]);
        return {
            titles: values('title', 'textContent'),
            canonicals: values('link[rel=canonical]', 'href'),
            descriptions: values('meta[name=description]', 'content'),
            social: [...document.head.querySelectorAll('meta[property^="og:"], meta[name^="twitter:"]')]
                .map(tag => [tag.name || tag.getAttribute('property'), tag.content]).sort()
        };
    });
}

async function readable(page, path) {
    assert(await page.locator('h1').isVisible());
    await usable(page, page.locator('.header-navigation'));
    assert(await page.locator('#language-preference').isDisabled());
    assert(await page.locator('#theme-preference').isDisabled());
    if (path === '/') {
        const input = page.locator('#quickCardName');
        assert(await input.isVisible());
        await input.focus();
        assert.equal(await input.evaluate(el => el === document.activeElement), false, 'cannot edit the static workspace');
    } else {
        assert(await page.locator('.help-introduction > p:not(.startup-overview)').isVisible());
        assert(await page.locator('.example-session-action button').isDisabled());
        await page.locator('#requirements > summary').press('Enter');
        assert(await page.locator('#requirements .help-topic-body').isVisible(), 'native Help opens before Blazor');
    }
}

async function withoutScripts(browser, url) {
    const page = await browser.newPage({ javaScriptEnabled: false });
    const initial = {};
    for (const path of paths) {
        const response = await page.goto(url + path);
        assert.equal(response.status(), 200);
        assert.equal(response.request().redirectedFrom(), null);
        const head = await metadata(page);
        assert.deepEqual(head.canonicals, [site + path]);
        assert.deepEqual(head.titles, [path === '/' ? title : 'Help | ' + title]);
        assert.equal(head.descriptions.length, 1);
        assert(head.descriptions[0].trim());
        initial[path] = head;
        assert.equal(await page.getByRole('progressbar').count(), 0);
        await readable(page, path);
    }
    assert.notEqual(initial['/'].descriptions[0], initial['/help'].descriptions[0]);
    await page.close();
    return initial;
}

// Start at the first parsed canonical. The prerenderer may briefly overlap identical
// tags, but even a short gap or a conflicting replacement must fail this check.
function observeStartup(expected) {
    const trace = window.startupTrace = { errors: [] };
    const observer = new MutationObserver(() => {
        if (!document.head) return;
        const links = [...document.head.querySelectorAll('link[rel=canonical]')];
        trace.original ??= links[0];
        if (trace.original && (!links.length || links.some(link => link.href !== expected))) {
            trace.errors.push(links.map(link => link.href));
            observer.disconnect();
        }
    });
    observer.observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: ['href', 'rel'] });
    function checkFrame() {
        if (trace.original && document.readyState !== 'loading'
            && (!document.title || !document.head.querySelector('meta[name=description]')?.content)) {
            trace.errors.push('Missing title or description during startup');
            return;
        }
        if (!trace.finished) requestAnimationFrame(checkFrame);
    }
    requestAnimationFrame(checkFrame);
    trace.stop = () => {
        observer.disconnect();
        trace.finished = true;
    };
}

// Hold Program.Main after the runtime starts, before RunAsync can render HeadOutlet.
function pauseFirstRender() {
    const read = window.ygoLocale.getStartup;
    window.ygoLocale.getStartup = () => new Promise(resolve => {
        window.ygoLocale.getStartup = read;
        window.startupTrace.resume = () => resolve(read());
    });
}

async function startup(browser, url, path, initial, german) {
    const page = await browser.newPage(german
        ? { locale: 'de-DE', viewport: { width: 390, height: 844 }, colorScheme: 'dark' }
        : { locale: 'en-US' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(observeStartup, site + path);
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    await page.route(runtime, async route => { await gate; await route.continue(); });
    try {
        await Promise.all([page.waitForRequest(runtime), page.goto(url + path, { waitUntil: 'domcontentloaded' })]);
        assert.deepEqual(await metadata(page), initial[path]);
        const bar = await page.getByRole('progressbar').boundingBox();
        assert(bar && bar.height > 0 && bar.height < 20, 'progress leaves the page visible');
        if (german) {
            assert(await page.locator('.startup-overview[lang=de]').isVisible());
            assert.equal(await page.locator('.header-navigation').isVisible(), false, 'no flash of English labels');
        } else {
            await readable(page, path);
            await page.evaluate(pauseFirstRender);
        }
    } finally {
        release();
    }

    if (!german) {
        // Wait for the prerenderer's actual fallback cleanup, even on a slow runner.
        await page.waitForFunction(() => window.startupTrace.resume && ![...document.head.childNodes]
            .some(node => node.nodeType === Node.COMMENT_NODE && node.data.includes('PRERENDERING-HEADOUTLET')));
        assert.deepEqual(await metadata(page), initial[path], 'the static head survives a stalled first render');
        await page.evaluate(() => window.startupTrace.resume());
    }

    await page.waitForFunction(() => !document.documentElement.classList.contains('app-loading')
        && document.querySelector('#language-preference')?.disabled === false
        && window.startupTrace.original?.isConnected === false);
    assert.deepEqual(await page.evaluate(() => {
        window.startupTrace.stop();
        return window.startupTrace.errors;
    }), [], 'continuous canonical, title and description during startup');
    assert.equal(await page.locator('html').getAttribute('lang'), german ? 'de' : 'en');
    assert.equal(await page.getByRole('progressbar').count(), 0);
    if (!german && path === '/help') {
        assert(await page.locator('#requirements .help-topic-body').isVisible(), 'an open topic survives handover');
        assert(await page.locator('#requirements > summary').evaluate(el => el === document.activeElement),
            'the focused Help summary retains keyboard focus');
    }
    const expected = route => german && route === '/help'
        ? { ...initial[route], titles: ['Hilfe | ' + title] } : initial[route];
    assert.deepEqual(await metadata(page), expected(path));
    await usable(page, page.locator(path === '/' ? '#quickCardName' : '.example-session-action button'));

    const other = path === '/' ? '/help' : '/';
    await page.locator('.header-navigation').click();
    await page.waitForURL(url + other);
    await page.locator(`head link[rel=canonical][href="${site + other}"]`).waitFor({ state: 'attached' });
    assert(await page.evaluate(() => window.startupTrace.finished), 'client navigation kept the document');
    assert.deepEqual(await metadata(page), expected(other));
    assert.deepEqual(errors, []);
    await page.close();
}

async function blockedRuntime(browser, url, initial) {
    const page = await browser.newPage({ locale: 'de-DE' });
    await page.route(runtime, route => route.abort());
    await page.goto(url + '/help');
    await page.locator('#blazor-error-ui').waitFor();
    assert.equal(await page.getByRole('progressbar').count(), 0);
    assert.deepEqual(await metadata(page), initial['/help']);
    await readable(page, '/help');
    await page.close();
}

async function main() {
    const browser = await chromium.launch(launchOptions());
    let local;
    try {
        if (!process.env.YGO_SEO_BASE_URL) local = await serve(process.argv[2]);
        const url = local?.url ?? new URL(process.env.YGO_SEO_BASE_URL).origin;
        const initial = await withoutScripts(browser, url);
        for (const path of paths) {
            await startup(browser, url, path, initial, false);
            await startup(browser, url, path, initial, true);
        }
        await blockedRuntime(browser, url, initial);
        console.log('Published SEO passed on / and /help with JavaScript off, paused and blocked WASM, delayed first render, localized startup and client navigation.');
    } finally {
        await browser.close();
        local?.server.close();
    }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
