/**
 * Keeps external links out of the extension document.
 *
 * In a side panel, an ordinary anchor click can navigate the panel itself and
 * replace Kali's UI. Any http(s) link should instead open in a real browser tab.
 */

function resolveExternalUrl(anchor) {
    const rawHref = anchor.getAttribute('href');
    if (!rawHref || rawHref.startsWith('#')) return '';

    try {
        const url = new URL(rawHref, window.location.href);
        return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
    } catch {
        return '';
    }
}

function openInBrowserTab(url) {
    try {
        if (globalThis.chrome?.tabs?.create) {
            chrome.tabs.create({ url });
            return;
        }
    } catch {
        // Fall through to the standard browser call below.
    }

    window.open(url, '_blank', 'noopener,noreferrer');
}

function handleExternalLinkClick(event) {
    // Let modifiers, middle clicks, and secondary buttons keep native behaviour.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
    }

    const anchor = event.target?.closest?.('a[href]');
    if (!anchor) return;

    const url = resolveExternalUrl(anchor);
    if (!url) return;

    event.preventDefault();
    event.stopPropagation();
    openInBrowserTab(url);
}

export function bindExternalLinkHandling() {
    document.addEventListener('click', handleExternalLinkClick, true);
}
