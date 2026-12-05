/**
 * Persistent chat session store.
 *
 * The live conversation keeps using the legacy `kali_chat_history` key in
 * localStorage. This module keeps a list of saved sessions alongside it so the
 * History view can browse, search, restore, and delete past conversations.
 */

const SESSIONS_KEY = 'kali_chat_sessions';
const ACTIVE_KEY = 'kali_chat_active_session';
const MAX_SESSIONS = 30;
const MAX_MESSAGES_PER_SESSION = 100;
const MAX_SOURCES = 8;
const MAX_IMAGES = 8;
const MAX_SOURCE_TEXT = 300;
const MAX_SOURCE_URL = 2000;

function readSessions() {
    try {
        const parsed = JSON.parse(localStorage.getItem(SESSIONS_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function normalizeSources(sources) {
    if (!Array.isArray(sources)) return [];

    return sources
        .filter((source) => source && typeof source === 'object')
        .map((source) => ({
            title: typeof source.title === 'string' ? source.title.slice(0, MAX_SOURCE_TEXT) : '',
            link: typeof source.link === 'string' ? source.link.slice(0, MAX_SOURCE_URL) : '',
            snippet: typeof source.snippet === 'string' ? source.snippet.slice(0, MAX_SOURCE_TEXT) : '',
        }))
        .filter((source) => source.link)
        .slice(0, MAX_SOURCES);
}

function normalizeImages(images) {
    if (!Array.isArray(images)) return [];

    return images
        .filter((image) => image && typeof image === 'object')
        .map((image) => ({
            title: typeof image.title === 'string' ? image.title.slice(0, MAX_SOURCE_TEXT) : '',
            link: typeof image.link === 'string' ? image.link.slice(0, MAX_SOURCE_URL) : '',
            image: typeof image.image === 'string' ? image.image.slice(0, MAX_SOURCE_URL) : '',
            source: typeof image.source === 'string' ? image.source.slice(0, MAX_SOURCE_TEXT) : '',
        }))
        .filter((image) => image.image)
        .slice(0, MAX_IMAGES);
}

export function normalizeMessages(messages) {
    if (!Array.isArray(messages)) return [];

    return messages
        .filter((message) => (
            message &&
            ['user', 'ai'].includes(message.role) &&
            typeof message.text === 'string'
        ))
        .map((message) => ({
            role: message.role,
            text: message.text,
            rawText: typeof message.rawText === 'string' ? message.rawText : message.text,
            contextText: typeof message.contextText === 'string' ? message.contextText : message.text,
            sources: normalizeSources(message.sources),
            images: normalizeImages(message.images),
            imageSearchError: typeof message.imageSearchError === 'string'
                ? message.imageSearchError.slice(0, MAX_SOURCE_TEXT)
                : '',
            webSearch: Boolean(message.webSearch),
        }))
        .slice(-MAX_MESSAGES_PER_SESSION);
}

function normalizeSession(session) {
    if (!session || typeof session !== 'object' || typeof session.id !== 'string') return null;

    const messages = normalizeMessages(session.messages);
    if (!messages.length) return null;

    const createdAt = Number(session.createdAt) || Date.now();
    const updatedAt = Number(session.updatedAt) || createdAt;

    return {
        id: session.id,
        title: typeof session.title === 'string' && session.title.trim()
            ? session.title.trim()
            : deriveTitle(messages),
        messages,
        createdAt,
        updatedAt,
    };
}

function saveSessions(sessions) {
    const trimmed = [...sessions]
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, MAX_SESSIONS);

    try {
        localStorage.setItem(SESSIONS_KEY, JSON.stringify(trimmed));
    } catch {
        const smaller = trimmed.slice(0, Math.max(1, Math.ceil(trimmed.length / 2)));
        try {
            localStorage.setItem(SESSIONS_KEY, JSON.stringify(smaller));
        } catch (error) {
            console.error('[Kali Agent] Failed to save chat sessions:', error);
        }
    }
}

export function deriveTitle(messages) {
    const firstUser = messages.find((message) => message.role === 'user');
    const raw = (firstUser?.rawText || firstUser?.text || '').replace(/\s+/g, ' ').trim();

    if (!raw) return 'Untitled chat';
    return raw.length > 70 ? `${raw.slice(0, 67).trimEnd()}…` : raw;
}

export function createSessionId() {
    return `chat_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getActiveSessionId() {
    try {
        return localStorage.getItem(ACTIVE_KEY) || null;
    } catch {
        return null;
    }
}

export function setActiveSessionId(id) {
    try {
        if (id) {
            localStorage.setItem(ACTIVE_KEY, id);
        } else {
            localStorage.removeItem(ACTIVE_KEY);
        }
    } catch {
        // Best effort only.
    }
}

export function getSessions() {
    return readSessions()
        .map(normalizeSession)
        .filter(Boolean)
        .sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getSession(id) {
    return getSessions().find((session) => session.id === id) || null;
}

/**
 * Saves the current conversation into the active session, creating one on the
 * first message. Returns the session id, or null when there is nothing to save.
 */
export function upsertActiveSession(messages) {
    const normalized = normalizeMessages(messages);
    if (!normalized.length) return null;

    const sessions = getSessions();
    const activeId = getActiveSessionId();
    const now = Date.now();
    const existing = activeId ? sessions.find((session) => session.id === activeId) : null;
    let id = activeId;

    if (existing) {
        if (JSON.stringify(existing.messages) !== JSON.stringify(normalized)) {
            existing.messages = normalized;
            existing.updatedAt = now;
        }
    } else {
        id = id || createSessionId();
        sessions.unshift({
            id,
            title: deriveTitle(normalized),
            messages: normalized,
            createdAt: now,
            updatedAt: now,
        });
    }

    saveSessions(sessions);
    setActiveSessionId(id);
    return id;
}

export function removeSession(id) {
    saveSessions(getSessions().filter((session) => session.id !== id));

    if (getActiveSessionId() === id) {
        setActiveSessionId(null);
    }
}

export function clearAllSessions() {
    try {
        localStorage.removeItem(SESSIONS_KEY);
        localStorage.removeItem(ACTIVE_KEY);
    } catch (error) {
        console.error('[Kali Agent] Failed to clear chat sessions:', error);
    }
}
