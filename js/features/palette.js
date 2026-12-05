import { dom } from '../dom.js';
import { state } from '../state.js';
import { activateNavItem, openView, toggleSidebar } from './navigation.js';
import { setWebSearchMode, startNewChat } from './composer.js';
import { openGrammarWithText } from './grammar.js';
import { sendMessage, loadConversation } from './messages.js';
import { getSessions, getActiveSessionId } from '../services/chatStore.js';
import { captureActivePage, truncateText } from '../utils/pageCapture.js';

const PAGE_TEXT_LIMIT = 8000;
const SELECTION_LIMIT = 4000;

const ICONS = {
    chat: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 0 1 9 9a9 9 0 0 1-9 9a9 9 0 0 1-2.5-.35L4 21l1.35-5.5A9 9 0 0 1 12 3z"/></svg>',
    history: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></svg>',
    grammar: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 2H20v15H6.5A2.5 2.5 0 0 0 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20"/><path d="M9 13.5 12 7.5 15 13.5"/><path d="M10 11.5h4"/></svg>',
    notes: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h8"/></svg>',
    workspace: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 8h20M10 4v4M6 12h4M6 16h6"/></svg>',
    code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m14 4-4 16"/></svg>',
    page: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 15 1.2-2.8L13 11l-2.8-1.2L9 7l-1.2 2.8L5 11l2.8 1.2L9 15z"/></svg>',
    sparkle: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-2-5.8L4 11l6-2.2L12 3z"/><path d="m19 14 1.1 2.9L23 18l-2.9 1.1L19 22l-1.1-2.9L15 18l2.9-1.1L19 14z"/></svg>',
    quote: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 7H5a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h3v2a3 3 0 0 1-3 3"/><path d="M20 7h-4a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h3v2a3 3 0 0 1-3 3"/></svg>',
    wand: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 21 9-9"/><path d="m14 4 1 2.5L17.5 8 15 9.5 14 12l-1-2.5L10.5 8 13 6.5 14 4z"/><path d="m19 12 .7 1.8 1.8.7-1.8.7L19 17l-.7-1.8-1.8-.7 1.8-.7L19 12z"/></svg>',
    plus: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
    globe: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14.5 14.5 0 0 1 0 18a14.5 14.5 0 0 1 0-18z"/></svg>',
    sidebar: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/><path d="m14 10-2 2 2 2"/></svg>',
    cursor: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m5 3 14 7-6 1.5L10 18 5 3z"/></svg>',
};

let paletteBound = false;
let activeIndex = 0;
let filteredActions = [];
let lastFocused = null;

function relativeShort(timestamp) {
    const value = Number(timestamp) || Date.now();
    const diff = Math.max(0, Date.now() - value);
    const minute = 60 * 1000;
    const hour = 60 * minute;
    const day = 24 * hour;

    if (diff < minute) return 'Just now';
    if (diff < hour) return `${Math.floor(diff / minute)}m ago`;
    if (diff < day) return `${Math.floor(diff / hour)}h ago`;
    if (diff < 7 * day) return `${Math.floor(diff / day)}d ago`;

    return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function getHistoryActions() {
    const activeId = getActiveSessionId();
    const actions = [
        {
            id: 'nav-history',
            group: 'History',
            label: 'Open Chat History',
            description: 'See, resume, or delete past conversations',
            icon: ICONS.history,
            keywords: 'history past chats sessions resume saved delete',
            run: () => openView('history'),
        },
    ];

    getSessions().slice(0, 4).forEach((session) => {
        const count = session.messages.length;
        const isCurrent = session.id === activeId;

        actions.push({
            id: `history-${session.id}`,
            group: 'History',
            label: session.title,
            description: `${isCurrent ? 'Current conversation' : 'Resume'} · ${count} message${count === 1 ? '' : 's'} · ${relativeShort(session.updatedAt)}`,
            icon: ICONS.chat,
            keywords: `history resume conversation chat ${session.title}`,
            run: () => {
                if (state.isAiResponding) {
                    try {
                        state.abortController?.abort();
                    } catch {
                        // Best effort: let the fetch settle on its own.
                    }
                }

                loadConversation(session.messages, { id: session.id, title: session.title });
                activateNavItem('chat');
                dom.inputBox?.focus();
            },
        });
    });

    return actions;
}

function getActions() {
    return [
        ...getHistoryActions(),
        {
            id: 'nav-chat',
            group: 'Navigate',
            label: 'Open Chat',
            description: 'Go to the main conversation',
            icon: ICONS.chat,
            keywords: 'message talk assistant',
            run: () => activateNavItem('chat'),
        },
        {
            id: 'nav-grammar',
            group: 'Navigate',
            label: 'Open Grammar',
            description: 'Check and fix writing',
            icon: ICONS.grammar,
            keywords: 'spelling spelling writing proofread',
            run: () => {
                activateNavItem('grammar');
                dom.grammarInput?.focus();
            },
        },
        {
            id: 'nav-notes',
            group: 'Navigate',
            label: 'Open Notes',
            description: 'Browse your notes library',
            icon: ICONS.notes,
            keywords: 'library write editor',
            run: () => activateNavItem('notes'),
        },
        {
            id: 'nav-workspace',
            group: 'Navigate',
            label: 'Open Workspace',
            description: 'Ask questions about a document',
            icon: ICONS.workspace,
            keywords: 'pdf docx pptx xlsx file document',
            run: () => activateNavItem('workspace'),
        },
        {
            id: 'nav-code',
            group: 'Navigate',
            label: 'Open Code',
            description: 'Review, explain or change code',
            icon: ICONS.code,
            keywords: 'coding developer programming',
            run: () => activateNavItem('coding'),
        },
        {
            id: 'nav-page',
            group: 'Navigate',
            label: 'Open Page Assistant',
            description: 'Summarize or ask about the current tab',
            icon: ICONS.page,
            keywords: 'page assistant summarize tab article ask',
            run: () => activateNavItem('page'),
        },
        {
            id: 'page-summarize',
            group: 'Page Assistant',
            label: 'Summarize this page',
            description: 'TL;DR and key points from the active tab',
            icon: ICONS.sparkle,
            keywords: 'summary tldr article read page',
            pageAction: true,
            run: async () => {
                const page = await captureActivePage();
                const text = truncateText(page.text, PAGE_TEXT_LIMIT);
                if (!text) throw new Error('No readable text was found on this page.');

                await askInChat(
                    `Summarize this page and give me the key points.\n\nTitle: ${page.title || 'Untitled'}\nURL: ${page.url}\n\n${text}`
                );
            },
        },
        {
            id: 'page-explain',
            group: 'Page Assistant',
            label: 'Explain selected text',
            description: 'Select text on the page first',
            icon: ICONS.quote,
            keywords: 'selected selection highlight explain simplify page',
            pageAction: true,
            run: async () => {
                const page = await captureActivePage();
                const selection = page.selection.trim();
                if (!selection) throw new Error('Select some text on the page first, then try again.');

                await askInChat(`Explain this selected text in simple terms:\n\n"${truncateText(selection, SELECTION_LIMIT)}"`);
            },
        },
        {
            id: 'page-grammar',
            group: 'Page Assistant',
            label: 'Fix grammar of selection',
            description: 'Select text on the page first',
            icon: ICONS.wand,
            keywords: 'selected selection correct spelling proofread page',
            pageAction: true,
            run: async () => {
                const page = await captureActivePage();
                const selection = page.selection.trim();
                if (!selection) throw new Error('Select some text on the page first, then try again.');

                activateNavItem('grammar');
                openGrammarWithText(truncateText(selection, SELECTION_LIMIT), { autoRun: true });
            },
        },
        {
            id: 'action-new-chat',
            group: 'Actions',
            label: 'New chat',
            description: 'Clear the conversation and start fresh',
            icon: ICONS.plus,
            keywords: 'reset clear start fresh conversation',
            run: () => {
                activateNavItem('chat');
                startNewChat();
            },
        },
        {
            id: 'action-web-search',
            group: 'Actions',
            label: state.webSearchEnabled ? 'Turn off web search' : 'Turn on web search',
            description: state.webSearchEnabled ? 'Answers come from the web right now' : 'Search the web before answering',
            icon: ICONS.globe,
            keywords: 'internet search google duckduckgo web',
            run: () => setWebSearchMode(!state.webSearchEnabled),
        },
        {
            id: 'action-sidebar',
            group: 'Actions',
            label: 'Toggle sidebar',
            description: 'Collapse or expand the navigation rail',
            icon: ICONS.sidebar,
            keywords: 'hide show collapse expand nav',
            run: () => toggleSidebar(),
        },
        {
            id: 'action-focus-input',
            group: 'Actions',
            label: 'Focus message box',
            description: 'Jump back to the chat input',
            icon: ICONS.cursor,
            keywords: 'type write input composer',
            run: () => {
                activateNavItem('chat');
                dom.inputBox?.focus();
            },
        },
    ].map((action) => ({
        ...action,
        search: `${action.label} ${action.description} ${action.keywords} ${action.group}`.toLowerCase(),
    }));
}

function setStatus(message, isError = false) {
    if (!dom.paletteStatus) return;

    dom.paletteStatus.textContent = message || '';
    dom.paletteStatus.hidden = !message;
    dom.paletteStatus.classList.toggle('is-error', Boolean(message) && isError);
}

function updateSelection() {
    const items = dom.paletteList?.querySelectorAll('.palette-item') || [];
    let activeId = '';

    items.forEach((item, index) => {
        const selected = index === activeIndex;
        item.setAttribute('aria-selected', String(selected));
        if (selected) {
            activeId = item.id;
            item.scrollIntoView({ block: 'nearest' });
        }
    });

    if (activeId) {
        dom.paletteInput?.setAttribute('aria-activedescendant', activeId);
    } else {
        dom.paletteInput?.removeAttribute('aria-activedescendant');
    }
}

function createItem(action, index) {
    const item = document.createElement('div');
    item.className = 'palette-item';
    item.id = `palette-item-${index}`;
    item.setAttribute('role', 'option');
    item.setAttribute('aria-selected', 'false');
    item.dataset.index = String(index);

    const icon = document.createElement('span');
    icon.className = 'palette-item-icon';
    icon.innerHTML = action.icon;

    const text = document.createElement('span');
    text.className = 'palette-item-text';

    const label = document.createElement('span');
    label.className = 'palette-item-label';
    label.textContent = action.label;

    const description = document.createElement('span');
    description.className = 'palette-item-desc';
    description.textContent = action.description;

    text.append(label, description);
    item.append(icon, text);
    return item;
}

function render() {
    if (!dom.paletteList) return;

    const query = (dom.paletteInput?.value || '').trim().toLowerCase();
    const actions = getActions();
    filteredActions = query ? actions.filter((action) => action.search.includes(query)) : actions;

    if (activeIndex >= filteredActions.length) {
        activeIndex = Math.max(0, filteredActions.length - 1);
    }

    dom.paletteList.replaceChildren();

    let currentGroup = '';
    filteredActions.forEach((action, index) => {
        if (action.group !== currentGroup) {
            currentGroup = action.group;
            const groupLabel = document.createElement('div');
            groupLabel.className = 'palette-group-label';
            groupLabel.textContent = action.group;
            dom.paletteList.appendChild(groupLabel);
        }

        dom.paletteList.appendChild(createItem(action, index));
    });

    if (dom.paletteEmpty) dom.paletteEmpty.hidden = filteredActions.length > 0;

    updateSelection();
}

async function askInChat(prompt) {
    if (state.isAiResponding) {
        throw new Error('Wait for the current response to finish, then try again.');
    }

    activateNavItem('chat');
    if (!dom.inputBox) return;

    dom.inputBox.value = prompt;
    dom.inputBox.dispatchEvent(new Event('input'));
    dom.inputBox.focus();
    sendMessage();
}

async function runAction(action) {
    if (!action) return;

    if (!action.pageAction) {
        closePalette();
        action.run();
        return;
    }

    setStatus('Reading the page…');
    try {
        await action.run();
        closePalette();
    } catch (error) {
        setStatus(error?.message || 'Something went wrong. Please try again.', true);
    }
}

export function openPalette() {
    if (!dom.paletteBackdrop || !dom.paletteInput) return;

    lastFocused = document.activeElement;
    activeIndex = 0;
    dom.paletteInput.value = '';
    setStatus('');
    dom.paletteBackdrop.hidden = false;
    render();
    dom.paletteInput.focus();
}

export function closePalette() {
    if (!dom.paletteBackdrop || dom.paletteBackdrop.hidden) return;

    dom.paletteBackdrop.hidden = true;
    setStatus('');

    if (lastFocused instanceof HTMLElement && document.contains(lastFocused)) {
        lastFocused.focus();
    }
    lastFocused = null;
}

export function togglePalette() {
    if (!dom.paletteBackdrop) return;

    if (dom.paletteBackdrop.hidden) {
        openPalette();
    } else {
        closePalette();
    }
}

function handleInputKeydown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (!filteredActions.length) return;

        const delta = event.key === 'ArrowDown' ? 1 : -1;
        activeIndex = (activeIndex + delta + filteredActions.length) % filteredActions.length;
        updateSelection();
        return;
    }

    if (event.key === 'Enter') {
        event.preventDefault();
        runAction(filteredActions[activeIndex]);
        return;
    }

    if (event.key === 'Escape') {
        event.preventDefault();
        closePalette();
    }
}

function handleListClick(event) {
    const item = event.target.closest('.palette-item');
    if (!item) return;

    activeIndex = Number(item.dataset.index) || 0;
    runAction(filteredActions[activeIndex]);
}

function handleListHover(event) {
    const item = event.target.closest('.palette-item');
    if (!item) return;

    activeIndex = Number(item.dataset.index) || 0;
    updateSelection();
}

function handleBackdropClick(event) {
    if (event.target === dom.paletteBackdrop) {
        closePalette();
    }
}

function handleGlobalKeydown(event) {
    const isCommandKey = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const isShortcut = (isCommandKey && (key === 'k' || key === '/'))
        || (event.altKey && !isCommandKey && key === 'k');

    if (isShortcut) {
        event.preventDefault();
        togglePalette();
        return;
    }

    if (event.key === 'Escape' && dom.paletteBackdrop && !dom.paletteBackdrop.hidden) {
        event.preventDefault();
        closePalette();
    }
}

export function bindPalette() {
    if (paletteBound) return;
    paletteBound = true;

    dom.paletteInput?.addEventListener('input', () => {
        activeIndex = 0;
        render();
    });
    dom.paletteInput?.addEventListener('keydown', handleInputKeydown);
    dom.paletteList?.addEventListener('click', handleListClick);
    dom.paletteList?.addEventListener('mousemove', handleListHover);
    dom.paletteBackdrop?.addEventListener('mousedown', handleBackdropClick);

    document.addEventListener('keydown', handleGlobalKeydown);
    document.addEventListener('kali:open-palette', openPalette);
}
