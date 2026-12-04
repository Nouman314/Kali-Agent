import { dom } from '../dom.js';
import { state } from '../state.js';
import { sendPageAssistantRequest } from '../services/chatApi.js';
import { captureActivePage, truncateText } from '../utils/pageCapture.js';
import { enhanceCodeBlocks } from '../utils/codeBlocks.js';

const PAGE_TEXT_LIMIT = 20000;
const MODE_TITLES = {
    summary: 'Summary',
    keypoints: 'Key points',
    explain: 'Explanation',
    question: 'Answer',
};

let pageAssistantBound = false;
let currentPage = null;
let lastReply = '';
let isBusy = false;
let requestToken = 0;

function renderMarkdown(text) {
    if (typeof marked !== 'undefined') return marked.parse(text);

    const container = document.createElement('div');
    container.textContent = text;
    return container.innerHTML.replace(/\n/g, '<br>');
}

function hostLabel(url) {
    try {
        return new URL(url).hostname.replace(/^www\./, '');
    } catch {
        return url || 'this page';
    }
}

function setStatus(message, isError = false) {
    if (!dom.pageStatus) return;

    dom.pageStatus.textContent = message || '';
    dom.pageStatus.hidden = !message;
    dom.pageStatus.classList.toggle('is-error', Boolean(message) && isError);
}

function updateControls() {
    const hasPage = Boolean(currentPage);

    if (dom.pageTitle) dom.pageTitle.textContent = hasPage ? (currentPage.title || hostLabel(currentPage.url)) : 'No page loaded';
    if (dom.pageUrl) dom.pageUrl.textContent = hasPage ? currentPage.url : 'Open a page, then let Kali read it.';
    if (dom.pageReadBtn) {
        dom.pageReadBtn.disabled = isBusy;
        dom.pageReadBtn.textContent = hasPage ? 'Re-read' : 'Read page';
    }
    if (dom.pageRefreshBtn) dom.pageRefreshBtn.disabled = isBusy;
    if (dom.pageChips) dom.pageChips.hidden = !hasPage;
    if (dom.pageEmpty) dom.pageEmpty.hidden = hasPage;
    if (dom.pageAskInput) dom.pageAskInput.disabled = isBusy || !hasPage;
    if (dom.pageAskBtn) dom.pageAskBtn.disabled = isBusy || !hasPage;
    if (dom.pageCopyBtn) dom.pageCopyBtn.disabled = !lastReply;

    dom.pageChips?.querySelectorAll('.page-chip').forEach((chip) => {
        chip.disabled = isBusy || !hasPage;
    });
}

function setBusy(busy) {
    isBusy = busy;
    updateControls();
}

function showThinking(mode) {
    if (!dom.pageAnswer || !dom.pageAnswerBody || !dom.pageAnswerTitle) return;

    dom.pageAnswer.hidden = false;
    dom.pageAnswerTitle.textContent = MODE_TITLES[mode] || 'Answer';
    dom.pageAnswerBody.classList.add('is-thinking');
    dom.pageAnswerBody.innerHTML = '<span class="page-thinking-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>Reading this page…</span>';
}

async function runMode(mode, question = '') {
    if (!currentPage || isBusy) return;

    const token = ++requestToken;
    lastReply = '';
    setStatus('');
    showThinking(mode);
    setBusy(true);

    dom.pageChips?.querySelectorAll('.page-chip').forEach((chip) => {
        chip.classList.toggle('is-active', mode !== 'question' && chip.dataset.pageMode === mode);
    });

    try {
        const { data, ok } = await sendPageAssistantRequest({
            text: currentPage.text,
            title: currentPage.title,
            url: currentPage.url,
            mode,
            question,
            model: state.currentModel,
        });

        if (token !== requestToken) return;

        if (!ok) {
            throw new Error(data.error || 'The assistant could not answer. Please try again.');
        }

        lastReply = (data.reply || '').trim();
        dom.pageAnswerBody.classList.remove('is-thinking');

        if (!lastReply) {
            dom.pageAnswer.hidden = true;
            throw new Error('The assistant returned an empty answer. Try again.');
        }

        dom.pageAnswerBody.innerHTML = renderMarkdown(lastReply);
        enhanceCodeBlocks(dom.pageAnswerBody);
        dom.pageScroll?.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
        if (token !== requestToken) return;

        dom.pageAnswerBody?.classList.remove('is-thinking');
        if (dom.pageAnswer) dom.pageAnswer.hidden = true;
        setStatus(
            error?.name === 'TypeError'
                ? 'Could not reach the backend. Is server.py running?'
                : (error?.message || 'Something went wrong. Please try again.'),
            true
        );
    } finally {
        if (token === requestToken) setBusy(false);
    }
}

async function readPage({ autoSummary = true, force = false } = {}) {
    if (isBusy) return false;

    setBusy(true);
    setStatus('Reading the page…');

    try {
        const captured = await captureActivePage();
        const text = truncateText(captured.text, PAGE_TEXT_LIMIT);

        if (!text.trim()) {
            throw new Error('No readable text was found on this page. Select some text and try again.');
        }

        const changed = !currentPage || currentPage.url !== captured.url;
        currentPage = {
            title: captured.title || hostLabel(captured.url),
            url: captured.url,
            text,
        };

        if (changed) {
            lastReply = '';
            if (dom.pageAnswer) dom.pageAnswer.hidden = true;
            dom.pageChips?.querySelectorAll('.page-chip').forEach((chip) => chip.classList.remove('is-active'));
        }

        updateControls();
        setStatus(`Loaded ${text.length.toLocaleString()} characters from ${hostLabel(captured.url)}.`);
        setBusy(false);

        if (autoSummary && (changed || force)) {
            await runMode('summary');
        }

        return true;
    } catch (error) {
        const message = error?.message || '';
        setStatus(
            /user gesture/i.test(message)
                ? 'Chrome blocked automatic access. Click Read page to try again.'
                : (message || 'Could not read this page. Open the side panel from the page you want and try again.'),
            true
        );
        setBusy(false);
        return false;
    }
}

function handleChipClick(event) {
    const chip = event.target.closest('.page-chip');
    if (!chip || !currentPage) return;

    runMode(chip.dataset.pageMode || 'summary');
}

function autoGrowInput() {
    if (!dom.pageAskInput) return;

    dom.pageAskInput.style.height = 'auto';
    dom.pageAskInput.style.height = `${Math.min(110, dom.pageAskInput.scrollHeight)}px`;
}

function handleAskSubmit(event) {
    event.preventDefault();

    const question = (dom.pageAskInput?.value || '').trim();
    if (!question) return;

    if (!currentPage) {
        setStatus('Read a page first, then ask a question about it.', true);
        return;
    }

    if (dom.pageAskInput) {
        dom.pageAskInput.value = '';
        autoGrowInput();
    }

    runMode('question', question);
}

function handleAskKeydown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        dom.pageAskForm?.requestSubmit();
    }
}

async function handleCopy() {
    if (!lastReply || !dom.pageCopyBtn) return;

    try {
        await navigator.clipboard.writeText(lastReply);
        dom.pageCopyBtn.classList.add('is-copied');
        dom.pageCopyBtn.setAttribute('data-tooltip', 'Copied!');
        window.setTimeout(() => {
            dom.pageCopyBtn?.classList.remove('is-copied');
            dom.pageCopyBtn?.setAttribute('data-tooltip', 'Copy');
        }, 1500);
    } catch {
        setStatus('Could not copy the answer to your clipboard.', true);
    }
}

function handleViewChanged(event) {
    if (event.detail?.view !== 'page') return;

    updateControls();

    if (!currentPage && !isBusy) {
        readPage({ autoSummary: true });
    }
}

export function bindPageAssistant() {
    if (pageAssistantBound) return;
    pageAssistantBound = true;

    dom.pageReadBtn?.addEventListener('click', () => readPage({ autoSummary: true, force: true }));
    dom.pageRefreshBtn?.addEventListener('click', () => readPage({ autoSummary: true, force: true }));
    dom.pageChips?.addEventListener('click', handleChipClick);
    dom.pageCopyBtn?.addEventListener('click', handleCopy);
    dom.pageAskForm?.addEventListener('submit', handleAskSubmit);
    dom.pageAskInput?.addEventListener('keydown', handleAskKeydown);
    dom.pageAskInput?.addEventListener('input', autoGrowInput);
    document.addEventListener('kali:view-changed', handleViewChanged);

    updateControls();
}
