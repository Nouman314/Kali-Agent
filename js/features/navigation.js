import { dom } from '../dom.js';

let navigationBound = false;

const VIEW_MAP = {
    chat: dom.chatView,
    coding: dom.codingView,
    grammar: dom.grammarView,
    notes: dom.notesView,
    workspace: dom.workspaceView,
    page: dom.pageView,
    history: dom.historyView,
};

function showView(name) {
    Object.entries(VIEW_MAP).forEach(([key, el]) => {
        if (el) el.hidden = key !== name;
    });
}

function setActive(element) {
    if (!element) return;

    dom.rightNav?.querySelectorAll('.nav-item[data-nav-item]').forEach((item) => {
        item.classList.remove('active');
    });

    element.classList.add('active');

    const navKey = element.getAttribute('data-nav-item');
    if (VIEW_MAP[navKey]) {
        showView(navKey);
        document.dispatchEvent(new CustomEvent('kali:view-changed', { detail: { view: navKey } }));
    }
}

function activateItem(element) {
    if (!element) return;

    if (element.getAttribute('data-nav-item') === 'palette') {
        document.dispatchEvent(new CustomEvent('kali:open-palette'));
        return;
    }

    setActive(element);
}

function handleNavClick(event) {
    const item = event.target.closest('.nav-item[data-nav-item]');
    if (!item || !dom.rightNav?.contains(item)) return;

    activateItem(item);
}

function handleNavKeydown(event) {
    const item = event.target.closest('.nav-item[data-nav-item]');
    if (!item || !dom.rightNav?.contains(item)) return;

    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        activateItem(item);
    }
}

export function toggleSidebar() {
    if (!dom.sidebarShell || !dom.sidebarToggleBtn) return;

    const isCollapsed = dom.sidebarShell.classList.toggle('sidebar-collapsed');
    dom.sidebarToggleBtn.setAttribute('aria-pressed', String(isCollapsed));
    dom.sidebarToggleBtn.setAttribute('data-tooltip', isCollapsed ? 'Show sidebar' : 'Hide sidebar');

    const arrowPath = dom.sidebarToggleBtn.querySelector('svg path:last-child');
    if (arrowPath) {
        arrowPath.setAttribute('d', isCollapsed ? 'M13.5 10l2 2l-2 2' : 'M15.5 10l-2 2l2 2');
    }
}

function toggleUserMenu() {
    if (!dom.avatarBtn || !dom.userMenu) return;
    const isVisible = !dom.userMenu.hidden;
    dom.userMenu.hidden = isVisible;
    dom.sidebarShell?.classList.toggle('user-menu-open', !isVisible);
}

function closeUserMenu() {
    if (dom.userMenu) dom.userMenu.hidden = true;
    dom.sidebarShell?.classList.remove('user-menu-open');
}

export function activateNavItem(name) {
    const item = dom.rightNav?.querySelector(`[data-nav-item="${name}"]`);
    if (item) activateItem(item);
}

/**
 * Shows a view that has no navigation-rail item of its own, such as History.
 * Keeps all views mutually exclusive and clears the rail selection.
 */
export function openView(name) {
    if (!VIEW_MAP[name]) return;

    showView(name);
    dom.rightNav?.querySelectorAll('.nav-item[data-nav-item]').forEach((item) => {
        item.classList.remove('active');
    });

    document.dispatchEvent(new CustomEvent('kali:view-changed', { detail: { view: name } }));
}

export function goToChat() {
    activateNavItem('chat');
}

export function bindNavigation() {
    if (navigationBound) return;
    navigationBound = true;

    dom.rightNav?.addEventListener('click', handleNavClick);
    dom.rightNav?.addEventListener('keydown', handleNavKeydown);
    dom.sidebarToggleBtn?.addEventListener('click', toggleSidebar);
    if (dom.avatarBtn) {
        dom.avatarBtn.addEventListener('click', (event) => {
            event.stopPropagation();
            toggleUserMenu();
        });
    }

    document.addEventListener('click', (event) => {
        if (!dom.userMenu?.hidden) {
            closeUserMenu();
        }
    });
}