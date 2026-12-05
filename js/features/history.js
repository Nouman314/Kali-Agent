import { dom } from '../dom.js';
import {
    getSessions,
    getSession,
    removeSession,
    getActiveSessionId,
} from '../services/chatStore.js';
import { loadConversation, clearConversation } from './messages.js';
import { startNewChat } from './composer.js';
import { activateNavItem } from './navigation.js';
import { state } from '../state.js';

const DELETE_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-1 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" x2="10" y1="11" y2="17"></line><line x1="14" x2="14" y1="11" y2="17"></line></svg>';
const CHAT_ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 0 1 9 9a9 9 0 0 1-9 9a9 9 0 0 1-2.5-.35L4 21l1.35-5.5A9 9 0 0 1 12 3z"></path></svg>';

let historyBound = false;
let pendingDelete = null;
let deleteTrigger = null;
let searchQuery = '';

function relativeTime(timestamp) {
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

function plainPreview(text) {
    const cleaned = String(text || '')
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/[#>*_`~|-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleaned) return 'No messages yet';
    return cleaned.length > 110 ? `${cleaned.slice(0, 107).trimEnd()}…` : cleaned;
}

function sessionPreview(session) {
    const last = session.messages[session.messages.length - 1];
    return plainPreview(last?.rawText || last?.text || '');
}

function matchesQuery(session, query) {
    if (!query) return true;

    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const haystack = [
        session.title,
        ...session.messages.map((message) => message.rawText || message.text || ''),
    ]
        .join(' ')
        .toLowerCase();

    return terms.every((term) => haystack.includes(term));
}

function updateSearchClear() {
    if (dom.historySearchClear) dom.historySearchClear.hidden = !searchQuery;
}

function setEmptyState(hasSessions, filtered) {
    if (!dom.historyEmpty) return;

    const show = filtered.length === 0;
    dom.historyEmpty.hidden = !show;
    if (!show) return;

    if (!hasSessions) {
        if (dom.historyEmptyTitle) dom.historyEmptyTitle.textContent = 'No conversations yet';
        if (dom.historyEmptyText) {
            dom.historyEmptyText.textContent = 'Chats you start will show up here so you can pick up where you left off.';
        }
    } else {
        if (dom.historyEmptyTitle) dom.historyEmptyTitle.textContent = 'No matches';
        if (dom.historyEmptyText) {
            dom.historyEmptyText.textContent = 'Try a different search term or clear the search.';
        }
    }
}

function buildSessionItem(session, activeId) {
    const item = document.createElement('div');
    item.className = 'history-item';
    item.setAttribute('role', 'button');
    item.tabIndex = 0;
    item.dataset.sessionId = session.id;

    if (session.id === activeId) {
        item.classList.add('is-active');
    }

    const icon = document.createElement('div');
    icon.className = 'history-item-icon';
    icon.innerHTML = CHAT_ICON;

    const main = document.createElement('div');
    main.className = 'history-item-main';

    const titleRow = document.createElement('div');
    titleRow.className = 'history-item-title-row';

    const title = document.createElement('span');
    title.className = 'history-item-title';
    title.textContent = session.title;

    titleRow.appendChild(title);

    if (session.id === activeId) {
        const badge = document.createElement('span');
        badge.className = 'history-item-badge';
        badge.textContent = 'Current';
        titleRow.appendChild(badge);
    }

    const preview = document.createElement('span');
    preview.className = 'history-item-preview';
    preview.textContent = sessionPreview(session);

    const meta = document.createElement('span');
    meta.className = 'history-item-meta';
    const count = session.messages.length;
    meta.textContent = `${count} message${count === 1 ? '' : 's'} · ${relativeTime(session.updatedAt)}`;

    main.appendChild(titleRow);
    main.appendChild(preview);
    main.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'history-item-actions';

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'history-item-delete';
    deleteBtn.setAttribute('aria-label', `Delete ${session.title}`);
    deleteBtn.setAttribute('title', 'Delete');
    deleteBtn.innerHTML = DELETE_ICON;
    deleteBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        openDeleteConfirm(session, deleteBtn);
    });

    actions.appendChild(deleteBtn);

    item.appendChild(icon);
    item.appendChild(main);
    item.appendChild(actions);

    item.addEventListener('click', () => openSession(session.id));
    item.addEventListener('keydown', (event) => {
        if (event.target !== item) return;
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            openSession(session.id);
        }
    });

    return item;
}

export function renderHistory() {
    if (!dom.historyList) return;

    const sessions = getSessions();
    const query = searchQuery.trim().toLowerCase();
    const filtered = sessions.filter((session) => matchesQuery(session, query));
    const activeId = getActiveSessionId();

    dom.historyList.innerHTML = '';

    filtered.forEach((session) => {
        dom.historyList.appendChild(buildSessionItem(session, activeId));
    });

    updateSearchClear();
    setEmptyState(sessions.length > 0, filtered);
}

function stopActiveResponse() {
    if (!state.isAiResponding) return;

    try {
        state.abortController?.abort();
    } catch {
        // Best effort: the fetch will settle on its own.
    }
}

function openSession(id) {
    const session = getSession(id);
    if (!session) {
        renderHistory();
        return;
    }

    stopActiveResponse();
    loadConversation(session.messages, { id: session.id, title: session.title });
    activateNavItem('chat');
    dom.inputBox?.focus();
}

function openDeleteConfirm(session, trigger = null) {
    pendingDelete = session;
    deleteTrigger = trigger;

    if (dom.historyConfirmText) {
        dom.historyConfirmText.textContent = `“${session.title}” will be permanently deleted. This can't be undone.`;
    }
    if (dom.historyConfirm) dom.historyConfirm.hidden = false;
    dom.historyConfirmCancel?.focus();
}

function closeDeleteConfirm(returnFocus = true) {
    const trigger = deleteTrigger;

    pendingDelete = null;
    deleteTrigger = null;
    if (dom.historyConfirm) dom.historyConfirm.hidden = true;

    if (returnFocus && trigger?.isConnected) {
        trigger.focus();
    }
}

function confirmDelete() {
    if (!pendingDelete) return;

    const session = pendingDelete;
    const wasActive = getActiveSessionId() === session.id;

    removeSession(session.id);
    closeDeleteConfirm(false);

    if (wasActive) {
        stopActiveResponse();
        clearConversation();
    }

    renderHistory();
}

function handleSearchInput() {
    searchQuery = dom.historySearchInput?.value || '';
    renderHistory();
}

function clearSearch() {
    searchQuery = '';
    if (dom.historySearchInput) {
        dom.historySearchInput.value = '';
        dom.historySearchInput.focus();
    }
    renderHistory();
}

function handleNewChat() {
    if (state.isAiResponding) return;

    startNewChat();
    activateNavItem('chat');
}

function handleViewChanged(event) {
    if (event.detail?.view !== 'history') return;

    renderHistory();
    dom.historySearchInput?.focus();
}

function handleConfirmKeydown(event) {
    if (dom.historyConfirm?.hidden !== false) return;

    if (event.key === 'Escape') {
        event.preventDefault();
        closeDeleteConfirm();
        return;
    }

    if (event.key !== 'Tab') return;

    const buttons = [dom.historyConfirmCancel, dom.historyConfirmDelete].filter(Boolean);
    if (!buttons.length) return;

    const currentIndex = buttons.indexOf(document.activeElement);
    if (event.shiftKey && currentIndex <= 0) {
        event.preventDefault();
        buttons[buttons.length - 1].focus();
    } else if (!event.shiftKey && currentIndex === buttons.length - 1) {
        event.preventDefault();
        buttons[0].focus();
    }
}

export function bindHistory() {
    if (historyBound) return;
    historyBound = true;

    dom.historyNewBtn?.addEventListener('click', handleNewChat);
    dom.historySearchInput?.addEventListener('input', handleSearchInput);
    dom.historySearchClear?.addEventListener('click', clearSearch);
    dom.historyConfirmCancel?.addEventListener('click', () => closeDeleteConfirm());
    dom.historyConfirmDelete?.addEventListener('click', confirmDelete);
    dom.historyConfirm?.addEventListener('click', (event) => {
        if (event.target === dom.historyConfirm) closeDeleteConfirm();
    });
    document.addEventListener('keydown', handleConfirmKeydown);
    document.addEventListener('kali:view-changed', handleViewChanged);

    // Keep the list fresh if another part of the UI saves a conversation.
    window.addEventListener('storage', (event) => {
        if (event.key === 'kali_chat_sessions' || event.key === 'kali_chat_active_session') {
            if (!dom.historyView?.hidden) renderHistory();
        }
    });

    renderHistory();
}
