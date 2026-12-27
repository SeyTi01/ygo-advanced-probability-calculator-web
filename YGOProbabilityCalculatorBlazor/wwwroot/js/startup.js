(async () => {
    function keepRouteMetadata() {
        const head = document.head;
        const path = location.pathname;
        const canonical = head.querySelector('link[rel=canonical]');
        if (!canonical || new URL(canonical.href).pathname !== path) return;

        // The prerenderer clears its head region three seconds after runtime startup,
        // even if the first render stalls or fails. Keep the existing tags outside it.
        const title = head.querySelector('title');
        const initial = [...head.querySelectorAll(
            'title, link[rel=canonical], meta[name=description], meta[property^="og:"], meta[name^="twitter:"]')];
        head.append(...initial);
        const replaced = selector => [...head.querySelectorAll(selector)].some(tag => !initial.includes(tag));
        const observer = new MutationObserver(() => {
            if (location.pathname === path) {
                // HeadOutlet reads and removes the static title before rendering PageTitle.
                if (title && !head.querySelector('title')) head.append(title);
                if (!replaced('title') || !replaced('link[rel=canonical]')) return;
            }
            observer.disconnect();
            for (const tag of initial) tag.remove();
        });
        observer.observe(head, { childList: true });
    }

    // Blazor replaces the prerendered DOM. Keep any Help topics the reader opened meanwhile.
    const error = document.getElementById('blazor-error-ui');
    let topics = document.querySelectorAll('details.help-topic');
    const topicId = element => element?.closest('details.help-topic > summary')?.parentElement.id;
    let focusedTopic = topicId(document.activeElement);
    const rememberFocus = event => {
        if (topics[0]?.isConnected) focusedTopic = topicId(event.target);
    };
    if (topics.length) document.addEventListener('focusin', rememberFocus);

    function finish() {
        errors.disconnect();
        document.removeEventListener('focusin', rememberFocus);
        document.documentElement.classList.remove('app-loading', 'locale-pending');
    }

    // A failed runtime download can show Blazor's error UI without rejecting start().
    const errors = new MutationObserver(() => {
        if (error.style.display !== 'block') return;
        finish();
        error.querySelector('.error-message').textContent = 'The calculator could not start.';
        error.querySelector('.reload').href = location.href;
    });
    errors.observe(error, { attributes: true, attributeFilter: ['style'] });

    window.showInteractiveApp = () => {
        document.documentElement.lang = ygoLocale.getStartup().locale;
        finish();
        for (const topic of topics) {
            const replacement = document.getElementById(topic.id);
            if (!replacement) continue;
            if (topic.open) replacement.open = true;
            if (topic.id === focusedTopic) replacement.querySelector('summary').focus({ preventScroll: true });
        }
        topics = [];
    };

    try {
        const applicationCulture = await ygoLocale.ready;
        keepRouteMetadata();
        await Blazor.start({ applicationCulture });
    } catch {
        error.style.display = 'block';
    }
})();
