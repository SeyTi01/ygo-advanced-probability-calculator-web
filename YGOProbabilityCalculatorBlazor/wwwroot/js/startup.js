// Blazor replaces the prerendered DOM. Keep any Help topics the reader opened meanwhile.
(async () => {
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
        await Blazor.start({ applicationCulture });
    } catch {
        error.style.display = 'block';
    }
})();
