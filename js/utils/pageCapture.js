/**
 * Reads the active Chrome tab from the side panel.
 * Returns the page title, URL, selected text and visible text.
 */
export async function captureActivePage() {
    if (!globalThis.chrome?.tabs || !globalThis.chrome?.scripting) {
        throw new Error('Page actions only work from the extension side panel.');
    }

    const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    if (!tab?.id || !tab.url) {
        throw new Error('Could not find the active tab. Open the side panel from the page you want to read.');
    }

    let pageUrl;
    try {
        pageUrl = new URL(tab.url);
    } catch {
        throw new Error('This browser page does not allow extension access.');
    }

    if (!['http:', 'https:'].includes(pageUrl.protocol)) {
        throw new Error('This browser page does not allow extension access.');
    }

    const originPattern = `${pageUrl.origin}/*`;
    const hasHostPermission = await chrome.permissions.contains({ origins: [originPattern] });
    if (!hasHostPermission) {
        const granted = await chrome.permissions.request({ origins: [originPattern] });
        if (!granted) {
            throw new Error(`Permission to read ${pageUrl.host} was not granted.`);
        }
    }

    const [capture] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
            const selection = window.getSelection?.()?.toString().trim() || '';
            const text = (document.body?.innerText || '')
                .replace(/[ \t]+\n/g, '\n')
                .replace(/\n{3,}/g, '\n\n')
                .trim();

            return {
                title: document.title || '',
                url: window.location.href,
                selection,
                text,
            };
        },
    });

    const page = capture?.result;
    if (!page) {
        throw new Error('Could not read this page.');
    }

    return page;
}

export function truncateText(text, limit) {
    if (!text) return '';
    if (text.length <= limit) return text;
    return `${text.slice(0, limit).trimEnd()}\n\n[Content shortened for length]`;
}
