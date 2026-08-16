const STORAGE_KEY = 'vikiniciativa';
const HEROES_STORAGE_KEY = 'vikiniciativa_heroes';

const HERO_CLASSES = [
    { id: 'beast_tyrant', name: 'Tirano de Bestias (Beast Tyrant)' },
    { id: 'berserker', name: 'Berserker (Berserker)' },
    { id: 'brute', name: 'Bruto (Brute)' },
    { id: 'cragheart', name: 'Corazón de Roca (Cragheart)' },
    { id: 'doomstalker', name: 'Acechador de Perdición (Doomstalker)' },
    { id: 'demolitionist', name: 'Demoledor (Demolitionist)' },
    { id: 'elementalist', name: 'Elementalista (Elementalist)' },
    { id: 'mindthief', name: 'Ladrón Mental (Mindthief)' },
    { id: 'nightshroud', name: 'Velo Nocturno (Nightshroud)' },
    { id: 'plagueherald', name: 'Heraldo de la Peste (Plagueherald)' },
    { id: 'quartermaster', name: 'Intendente (Quartermaster)' },
    { id: 'scoundrel', name: 'Bribón (Scoundrel)' },
    { id: 'soothsinger', name: 'Vaticinadora (Soothsinger)' },
    { id: 'spellweaver', name: 'Tejedora de Hechizos (Spellweaver)' },
    { id: 'sunkeeper', name: 'Guardián del Sol (Sunkeeper)' },
    { id: 'tinkerer', name: 'Inventor (Tinkerer)' },
    { id: 'trance', name: 'Trance (Trance)' },
    { id: 'voidwarden', name: 'Guardián del Vacío (Voidwarden)' }
];

const state = {
    characters: [], // { id, name, initiative, side: 'pj' | 'monster' }
    round: 1,
    activeId: null,
    roundHistory: [] // { round, entries: [{ id, name, side, classId, initiative }] }
};

const heroState = {
    heroes: [] // { id, name, classId }
};

let editingHeroId = null;
let addMode = null;
let lastRemoved = null;
let undoTimer = null;
let wakeLock = null;
let viewingRound = 1;

function heroClassById(classId) {
    return HERO_CLASSES.find(c => c.id === classId) || HERO_CLASSES[0];
}

function heroIconUrl(classId) {
    return 'iconos/' + heroClassById(classId).id + '.svg';
}

function saveHeroes() {
    localStorage.setItem(HEROES_STORAGE_KEY, JSON.stringify(heroState));
}

function loadHeroes() {
    try {
        const saved = JSON.parse(localStorage.getItem(HEROES_STORAGE_KEY) || 'null');
        if (saved && Array.isArray(saved.heroes)) {
            heroState.heroes = saved.heroes
                .filter(h => h && h.name)
                .map(h => ({
                    id: h.id || generateId(),
                    name: h.name,
                    classId: heroClassById(h.classId).id
                }));
        }
    } catch {
        // localStorage corrupto o inaccesible: seguimos con estado vacío
    }
}

function populateHeroClassSelect() {
    const select = document.getElementById('heroClassInput');
    select.innerHTML = HERO_CLASSES
        .map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
        .join('');
}

function renderHeroList() {
    const list = document.getElementById('heroList');
    list.innerHTML = '';

    heroState.heroes.forEach(hero => {
        const div = document.createElement('div');
        div.className = 'hero-entry';
        div.dataset.id = hero.id;

        div.innerHTML = `
            <div class="hero-icon">
                <img src="${heroIconUrl(hero.classId)}" alt="${escapeHtml(heroClassById(hero.classId).name)}">
            </div>
            <div class="hero-info">
                <div class="hero-name">${escapeHtml(hero.name)}</div>
                <div class="hero-class">${escapeHtml(heroClassById(hero.classId).name)}</div>
            </div>
            <div class="hero-actions">
                <button type="button" class="hero-edit" data-action="edit-hero" aria-label="Editar ${escapeHtml(hero.name)}"><i class="fa-solid fa-pen"></i></button>
                <button type="button" class="hero-delete" data-action="delete-hero" aria-label="Eliminar ${escapeHtml(hero.name)}"><i class="fa-solid fa-trash"></i></button>
            </div>
        `;

        list.appendChild(div);
    });

    document.getElementById('heroEmptyState').hidden = heroState.heroes.length > 0;
}

function openHeroesView() {
    toggleMenu(false);
    document.getElementById('viewCombatants').hidden = true;
    document.getElementById('viewOrder').hidden = true;
    document.getElementById('viewHeroes').hidden = false;
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('tab-btn--active');
        btn.setAttribute('aria-selected', 'false');
    });
}

function openHeroModal(heroId) {
    editingHeroId = heroId || null;
    const hero = heroId ? heroState.heroes.find(h => h.id === heroId) : null;

    document.getElementById('heroModalTitle').textContent = hero ? 'Editar héroe' : 'Nuevo héroe';
    document.getElementById('heroNameInput').value = hero ? hero.name : '';
    document.getElementById('heroClassInput').value = hero ? hero.classId : HERO_CLASSES[0].id;

    document.getElementById('heroModalBackdrop').hidden = false;
    document.getElementById('heroNameInput').focus();
}

function closeHeroModal() {
    document.getElementById('heroModalBackdrop').hidden = true;
    editingHeroId = null;
}

function saveHeroFromModal() {
    const name = document.getElementById('heroNameInput').value.trim();
    const classId = document.getElementById('heroClassInput').value;

    if (!name) return;

    if (editingHeroId) {
        const hero = heroState.heroes.find(h => h.id === editingHeroId);
        if (hero) {
            hero.name = name;
            hero.classId = classId;
        }
    } else {
        heroState.heroes.push({ id: generateId(), name, classId });
    }

    saveHeroes();
    renderHeroList();
    renderHeroPicker();
    closeHeroModal();
}

function deleteHero(heroId) {
    const hero = heroState.heroes.find(h => h.id === heroId);
    if (!hero) return;
    if (!confirm(`¿Eliminar a ${hero.name}?`)) return;

    heroState.heroes = heroState.heroes.filter(h => h.id !== heroId);
    saveHeroes();
    renderHeroList();
    renderHeroPicker();
}

function generateId() {
    if (window.crypto && window.crypto.randomUUID) {
        try { return crypto.randomUUID(); } catch { /* sigue al respaldo */ }
    }
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function load() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (saved && Array.isArray(saved.characters)) {
            state.characters = saved.characters.map(c => ({
                id: c.id || generateId(),
                name: c.name,
                initiative: c.initiative ?? '',
                side: c.side === 'pj' ? 'pj' : 'monster',
                ...(c.classId ? { classId: c.classId } : {})
            }));
            state.round = Number.isFinite(saved.round) ? saved.round : 1;
            state.activeId = saved.activeId || null;
            state.roundHistory = Array.isArray(saved.roundHistory)
                ? saved.roundHistory
                    .filter(r => Number.isFinite(r.round) && Array.isArray(r.entries))
                    .map(r => ({
                        round: r.round,
                        entries: r.entries.map(c => ({
                            id: c.id,
                            name: c.name,
                            side: c.side === 'pj' ? 'pj' : 'monster',
                            initiative: c.initiative,
                            ...(c.classId ? { classId: c.classId } : {})
                        }))
                    }))
                : [];
        }
    } catch {
        // localStorage corrupto o inaccesible: seguimos con estado vacío
    }

    viewingRound = state.round;
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        save();
    } else {
        requestWakeLock();
    }
});

async function requestWakeLock() {
    if (!('wakeLock' in navigator)) return;
    try {
        wakeLock = await navigator.wakeLock.request('screen');
    } catch {
        // permiso denegado o pestaña no visible: sin pantalla siempre encendida
    }
}

function switchView(view) {
    const isCombatants = view === 'combatants';

    document.getElementById('viewCombatants').hidden = !isCombatants;
    document.getElementById('viewOrder').hidden = isCombatants;
    document.getElementById('viewHeroes').hidden = true;

    document.querySelectorAll('.tab-btn').forEach(btn => {
        const active = btn.dataset.view === view;
        btn.classList.toggle('tab-btn--active', active);
        btn.setAttribute('aria-selected', String(active));
    });
}

function toggleAddMode(mode) {
    addMode = addMode === mode ? null : mode;

    document.querySelectorAll('.mode-btn').forEach(btn => {
        const active = btn.dataset.mode === addMode;
        btn.classList.toggle('mode-btn--active', active);
        btn.setAttribute('aria-pressed', String(active));
    });

    document.getElementById('addForm').hidden = addMode !== 'monster';

    if (addMode === 'hero') {
        document.getElementById('newName').value = '';
        renderHeroPicker();
    } else {
        document.getElementById('heroPicker').hidden = true;
        document.getElementById('heroPickerEmpty').hidden = true;
    }

    if (addMode === 'monster') {
        document.getElementById('newName').focus();
    }
}

function renderHeroPicker() {
    const picker = document.getElementById('heroPicker');
    const empty = document.getElementById('heroPickerEmpty');

    picker.innerHTML = heroState.heroes.map(h => `
        <button type="button" class="hero-picker-card" data-hero-id="${h.id}">
            <img class="hero-picker-icon" src="${heroIconUrl(h.classId)}" alt="">
            <span class="hero-picker-name">${escapeHtml(h.name)}</span>
        </button>
    `).join('');

    const hasHeroes = heroState.heroes.length > 0;
    picker.hidden = addMode !== 'hero' || !hasHeroes;
    empty.hidden = addMode !== 'hero' || hasHeroes;
}

function addHeroToCombat(heroId) {
    const hero = heroState.heroes.find(h => h.id === heroId);
    if (!hero) return;

    state.characters.push({
        id: generateId(),
        name: hero.name,
        initiative: '',
        side: 'pj',
        classId: hero.classId
    });

    renderEntries();
    updateTurnOrder();
    save();
}

function addMonsterCharacter() {
    const nameInput = document.getElementById('newName');
    const name = nameInput.value.trim();

    if (!name) return;

    state.characters.push({
        id: generateId(),
        name,
        initiative: '',
        side: 'monster'
    });

    nameInput.value = '';
    nameInput.focus();

    renderEntries();
    updateTurnOrder();
    save();
}

function findCharacter(id) {
    return state.characters.find(c => c.id === id);
}

function renderEntries() {
    const entriesDiv = document.getElementById('entries');

    entriesDiv.innerHTML = '';

    state.characters.forEach(char => {
        const div = document.createElement('div');
        div.className = 'entry entry--' + char.side;
        div.dataset.id = char.id;

        div.innerHTML = `
            <div class="entry-top">
                <span class="entry-drag-handle" aria-hidden="true">⠿</span>

                <div class="entry-main">
                    <div class="entry-name">${escapeHtml(char.name)}</div>

                    <button
                        type="button"
                        class="entry-side-badge"
                        data-action="toggle-side"
                        data-side="${char.side}"
                        aria-label="Bando de ${escapeHtml(char.name)}: ${char.side === 'pj' ? 'Héroe' : 'Monstruo'}. Tocar para cambiar"
                    >
                        ${char.classId
                            ? `<img class="entry-side-icon" src="${heroIconUrl(char.classId)}" alt="">`
                            : `<i class="fa-solid ${char.side === 'pj' ? 'fa-crown' : 'fa-dragon'}"></i>`}
                        <span>${char.side === 'pj' ? 'Héroe' : 'Monstruo'}</span>
                    </button>
                </div>

                <input
                    type="number"
                    inputmode="numeric"
                    class="entry-init"
                    placeholder="--"
                    value="${char.initiative}"
                    data-action="initiative"
                >

                <button type="button" class="entry-remove" data-action="remove" aria-label="Eliminar ${escapeHtml(char.name)}">✕</button>
            </div>
        `;

        entriesDiv.appendChild(div);
    });

    document.getElementById('charCount').textContent = state.characters.length;
}

function handleEntriesChange(e) {
    const target = e.target;
    if (target.dataset.action !== 'initiative') return;

    const entryEl = target.closest('[data-id]');
    const char = entryEl && findCharacter(entryEl.dataset.id);
    if (!char) return;

    char.initiative = target.value;
    updateTurnOrder();
    save();
}

function handleEntriesInput(e) {
    const target = e.target;
    if (target.dataset.action !== 'initiative') return;
    if (target.value.length < 2) return;

    const inputs = [...document.querySelectorAll('#entries .entry-init')];
    const next = inputs[inputs.indexOf(target) + 1];

    if (next) {
        next.focus();
        next.select();
    } else {
        target.blur();
    }
}

function handleEntriesClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const entryEl = btn.closest('[data-id]');
    const char = entryEl && findCharacter(entryEl.dataset.id);
    if (!char) return;

    const action = btn.dataset.action;

    if (action === 'remove') {
        removeCharacter(char.id);
    } else if (action === 'toggle-side') {
        char.side = char.side === 'pj' ? 'monster' : 'pj';
        if (char.side === 'monster') delete char.classId;

        renderEntries();
        updateTurnOrder();
        save();
    }
}

let dragState = null;

function onEntryPointerDown(e) {
    const handle = e.target.closest('.entry-drag-handle');
    if (!handle) return;

    const entryEl = handle.closest('.entry');
    if (!entryEl) return;

    e.preventDefault();
    try { handle.setPointerCapture(e.pointerId); } catch { /* sin soporte de captura de puntero */ }

    const entriesDiv = document.getElementById('entries');
    const rect = entryEl.getBoundingClientRect();
    const containerRect = entriesDiv.getBoundingClientRect();

    const placeholder = document.createElement('div');
    placeholder.className = 'entry-placeholder';
    placeholder.style.height = rect.height + 'px';
    entryEl.after(placeholder);

    dragState = {
        pointerId: e.pointerId,
        entryEl,
        placeholder,
        handle,
        startClientY: e.clientY,
        startTop: rect.top - containerRect.top
    };

    entryEl.classList.add('entry--dragging');
    entryEl.style.top = dragState.startTop + 'px';

    handle.addEventListener('pointermove', onEntryPointerMove);
    handle.addEventListener('pointerup', onEntryPointerEnd);
    handle.addEventListener('pointercancel', onEntryPointerEnd);
}

function onEntryPointerMove(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;

    const deltaY = e.clientY - dragState.startClientY;
    dragState.entryEl.style.top = (dragState.startTop + deltaY) + 'px';

    const entriesDiv = document.getElementById('entries');
    const others = [...entriesDiv.querySelectorAll('.entry')].filter(el => el !== dragState.entryEl);

    let placed = false;
    for (const other of others) {
        const rect = other.getBoundingClientRect();
        const midpoint = rect.top + rect.height / 2;
        if (e.clientY < midpoint) {
            entriesDiv.insertBefore(dragState.placeholder, other);
            placed = true;
            break;
        }
    }
    if (!placed) {
        entriesDiv.appendChild(dragState.placeholder);
    }
}

function onEntryPointerEnd(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;

    const { entryEl, placeholder, handle } = dragState;
    const entriesDiv = document.getElementById('entries');

    entriesDiv.insertBefore(entryEl, placeholder);
    placeholder.remove();

    entryEl.classList.remove('entry--dragging');
    entryEl.style.top = '';

    handle.removeEventListener('pointermove', onEntryPointerMove);
    handle.removeEventListener('pointerup', onEntryPointerEnd);
    handle.removeEventListener('pointercancel', onEntryPointerEnd);
    try { handle.releasePointerCapture(dragState.pointerId); } catch { /* sin soporte de captura de puntero */ }

    const newOrder = [...entriesDiv.querySelectorAll('.entry')].map(el => el.dataset.id);
    state.characters.sort((a, b) => newOrder.indexOf(a.id) - newOrder.indexOf(b.id));

    dragState = null;
    save();
}

function removeCharacter(id) {
    const index = state.characters.findIndex(c => c.id === id);
    if (index === -1) return;

    lastRemoved = { item: state.characters[index], index };
    state.characters.splice(index, 1);

    if (state.activeId === id) state.activeId = null;

    renderEntries();
    updateTurnOrder();
    save();
    showUndoToast();
}

function showUndoToast() {
    clearTimeout(undoTimer);

    const toast = document.getElementById('toast');
    toast.querySelector('.toast-text').textContent = `${lastRemoved.item.name} eliminado`;
    toast.classList.add('visible');

    undoTimer = setTimeout(hideToast, 5000);
}

function hideToast() {
    document.getElementById('toast').classList.remove('visible');
    lastRemoved = null;
}

function undoRemove() {
    if (!lastRemoved) return;

    const { item, index } = lastRemoved;
    state.characters.splice(index, 0, item);

    renderEntries();
    updateTurnOrder();
    save();
    hideToast();
}

function getValidTurnOrder() {
    return state.characters
        .filter(c => c.initiative !== '')
        .sort((a, b) => Number(a.initiative) - Number(b.initiative));
}

function getRoundEntries(round) {
    if (round === state.round) return getValidTurnOrder();
    const snapshot = state.roundHistory.find(r => r.round === round);
    return snapshot ? snapshot.entries : [];
}

function updateTurnOrder() {
    const isLive = viewingRound === state.round;
    const entries = getRoundEntries(viewingRound);

    const list = document.getElementById('turnOrder');
    list.innerHTML = '';

    entries.forEach(char => {
        const li = document.createElement('li');
        li.dataset.id = char.id;
        li.className = 'turn-entry entry--' + char.side;
        if (isLive && char.id === state.activeId) li.classList.add('turn-entry--active');
        if (!isLive) li.classList.add('turn-entry--readonly');

        const icon = char.classId
            ? `<img class="turn-entry-icon" src="${heroIconUrl(char.classId)}" alt="">`
            : `<i class="fa-solid ${char.side === 'pj' ? 'fa-user' : 'fa-dragon'}"></i>`;

        li.innerHTML = `
            <span class="turn-entry-name">${icon}${escapeHtml(char.name)}</span>
            <strong>${String(char.initiative).padStart(2, '0')}</strong>
        `;

        list.appendChild(li);
    });

    const hasOrder = entries.length > 0;
    document.getElementById('turnNav').hidden = !hasOrder || !isLive;
    list.hidden = !hasOrder;
    document.getElementById('orderEmptyState').hidden = hasOrder;
}

function setActive(id) {
    state.activeId = id;
    save();
    refreshActiveHighlight();
}

function refreshActiveHighlight() {
    document.querySelectorAll('#turnOrder .turn-entry').forEach(li => {
        li.classList.toggle('turn-entry--active', li.dataset.id === state.activeId);
    });
}

function nextTurn() {
    const order = getValidTurnOrder();
    if (order.length === 0) return;

    const currentIndex = order.findIndex(c => c.id === state.activeId);

    if (currentIndex === -1) {
        state.activeId = order[0].id;
        save();
        refreshActiveHighlight();
        return;
    }

    if (currentIndex + 1 >= order.length) {
        startNewRound();
        return;
    }

    state.activeId = order[currentIndex + 1].id;
    save();
    refreshActiveHighlight();
}

function prevTurn() {
    const order = getValidTurnOrder();
    if (order.length === 0) return;

    const currentIndex = order.findIndex(c => c.id === state.activeId);
    const prevIndex = currentIndex <= 0 ? order.length - 1 : currentIndex - 1;

    state.activeId = order[prevIndex].id;
    save();
    refreshActiveHighlight();
}

function startNewRound() {
    const finishedOrder = getValidTurnOrder();
    if (finishedOrder.length > 0) {
        state.roundHistory.push({
            round: state.round,
            entries: finishedOrder.map(c => ({
                id: c.id,
                name: c.name,
                side: c.side,
                initiative: c.initiative,
                ...(c.classId ? { classId: c.classId } : {})
            }))
        });
    }

    state.characters.forEach(c => { c.initiative = ''; });
    state.round += 1;
    state.activeId = null;
    viewingRound = state.round;

    renderEntries();
    updateTurnOrder();
    updateRoundDisplay();
    save();
}

function viewRound(delta) {
    const target = viewingRound + delta;
    if (target < 1 || target > state.round) return;

    viewingRound = target;
    updateRoundDisplay();
    updateTurnOrder();
}

function updateRoundDisplay() {
    const isLive = viewingRound === state.round;

    document.getElementById('roundNumber').textContent = viewingRound;
    document.getElementById('roundPrevBtn').disabled = viewingRound <= 1;
    document.getElementById('roundNextBtn').disabled = isLive;
    document.getElementById('roundHistoryNote').hidden = isLive;
    document.getElementById('roundNewBtn').hidden = !isLive;
}

function toggleMenu(forceOpen) {
    const menu = document.getElementById('mainMenu');
    const backdrop = document.getElementById('menuBackdrop');
    const btn = document.getElementById('menuBtn');

    const shouldOpen = forceOpen !== undefined ? forceOpen : menu.hidden;

    menu.hidden = !shouldOpen;
    backdrop.hidden = !shouldOpen;
    btn.setAttribute('aria-expanded', String(shouldOpen));
}

function startNewSession() {
    toggleMenu(false);

    const hasData = state.characters.length > 0 || state.round > 1;
    if (hasData && !confirm('¿Empezar una nueva sesión? Se borrarán todos los combatientes y la ronda actual.')) {
        return;
    }

    state.characters = [];
    state.round = 1;
    state.activeId = null;
    state.roundHistory = [];
    viewingRound = 1;

    hideToast();
    renderEntries();
    updateTurnOrder();
    updateRoundDisplay();
    save();
    switchView('combatants');
}

document.getElementById('addForm').addEventListener('submit', e => {
    e.preventDefault();
    addMonsterCharacter();
});

document.querySelector('.add-mode-toggle').addEventListener('click', e => {
    const btn = e.target.closest('.mode-btn');
    if (!btn) return;
    toggleAddMode(btn.dataset.mode);
});

document.getElementById('heroPicker').addEventListener('click', e => {
    const card = e.target.closest('.hero-picker-card');
    if (!card) return;
    addHeroToCombat(card.dataset.heroId);
});

document.getElementById('entries').addEventListener('change', handleEntriesChange);
document.getElementById('entries').addEventListener('input', handleEntriesInput);
document.getElementById('entries').addEventListener('click', handleEntriesClick);
document.getElementById('entries').addEventListener('pointerdown', onEntryPointerDown);
document.getElementById('turnOrder').addEventListener('click', e => {
    if (viewingRound !== state.round) return;
    const li = e.target.closest('[data-id]');
    if (!li) return;
    setActive(li.dataset.id);
});

document.getElementById('roundPrevBtn').addEventListener('click', () => viewRound(-1));
document.getElementById('roundNextBtn').addEventListener('click', () => viewRound(1));

document.querySelector('.tab-bar').addEventListener('click', e => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    switchView(btn.dataset.view);
});

document.getElementById('menuBtn').addEventListener('click', () => toggleMenu());
document.getElementById('menuBackdrop').addEventListener('click', () => toggleMenu(false));

document.getElementById('heroForm').addEventListener('submit', e => {
    e.preventDefault();
    saveHeroFromModal();
});

document.getElementById('heroModalBackdrop').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeHeroModal();
});

document.getElementById('heroList').addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;

    const heroEl = btn.closest('[data-id]');
    if (!heroEl) return;

    if (btn.dataset.action === 'edit-hero') {
        openHeroModal(heroEl.dataset.id);
    } else if (btn.dataset.action === 'delete-hero') {
        deleteHero(heroEl.dataset.id);
    }
});

load();
loadHeroes();
renderEntries();
updateRoundDisplay();
updateTurnOrder();
populateHeroClassSelect();
renderHeroList();
renderHeroPicker();
requestWakeLock();
