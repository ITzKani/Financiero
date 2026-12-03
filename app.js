/* Tafi - Tablero personal de finanzas. HTML, CSS y JavaScript puros.
   Guardado local: localStorage con un objeto JSON (sin backend). */

(function () {
  'use strict';

  const STORAGE_KEY = 'miTableroFinanciero:v2';
  const DAY_MS = 86400000;
  const LABELS = { weekly: 'Semanal', biweekly: 'Quincenal', monthly: 'Mensual', once: 'Una vez' };

  const PIN_SVG = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 4h6l-1 5 3 3v2H7v-2l3-3-1-5ZM12 14v6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const EDIT_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20h4l10.5-10.5a1.5 1.5 0 0 0 0-2.1l-1.9-1.9a1.5 1.5 0 0 0-2.1 0L4 16v4Z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const DELETE_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 7h14M10 11v5M14 11v5M7 7l1 11a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-11M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  const $ = (id) => document.getElementById(id);

  const els = {
    onboarding: $('onboarding'),
    stepName: $('stepName'),
    stepSalary: $('stepSalary'),
    stepDot1: $('stepDot1'),
    stepDot2: $('stepDot2'),
    nameInput: $('nameInput'),
    nameError: $('nameError'),
    salaryInput: $('salaryInput'),
    salaryDateInput: $('salaryDateInput'),
    salaryError: $('salaryError'),
    backToName: $('backToName'),

    app: $('app'),
    greeting: $('greeting'),
    subGreeting: $('subGreeting'),
    board: $('board'),
    boardWorld: $('boardWorld'),
    connections: $('connections'),
    zoomControls: $('zoomControls'),
    zoomLabel: $('zoomLabel'),
    addItemBtn: $('addItemBtn'),
    resetBtn: $('resetBtn'),

    salaryWindow: $('salaryWindow'),
    salaryWindowTitle: $('salaryWindowTitle'),
    salaryFrequencyBadge: $('salaryFrequencyBadge'),
    gaugeFill: $('gaugeFill'),
    remainingAmount: $('remainingAmount'),
    remainingPercent: $('remainingPercent'),
    salaryAmountStat: $('salaryAmountStat'),
    expensesAmountStat: $('expensesAmountStat'),
    savingsAmountStat: $('savingsAmountStat'),
    nextPayStat: $('nextPayStat'),
    nextPayWindow: $('nextPayWindow'),
    nextPayBadge: $('nextPayBadge'),
    nextPayAmount: $('nextPayAmount'),
    nextPayDate: $('nextPayDate'),
    nextPayFrequency: $('nextPayFrequency'),
    nextPayPending: $('nextPayPending'),

    expenseWindows: $('expenseWindows'),
    savingsWindows: $('savingsWindows'),
    savingsWindow: $('savingsWindow'),
    savingsList: $('savingsList'),
    savingsEmpty: $('savingsEmpty'),
    savingsCountBadge: $('savingsCountBadge'),

    contextMenu: $('contextMenu'),
    itemModal: $('itemModal'),
    itemModalEyebrow: $('itemModalEyebrow'),
    itemModalTitle: $('itemModalTitle'),
    closeItemModal: $('closeItemModal'),
    itemForm: $('itemForm'),
    itemType: $('itemType'),
    itemId: $('itemId'),
    itemNameInput: $('itemNameInput'),
    itemNameLabel: $('itemNameLabel'),
    itemAmountInput: $('itemAmountInput'),
    itemAmountLabel: $('itemAmountLabel'),
    itemDateInput: $('itemDateInput'),
    itemDateLabel: $('itemDateLabel'),
    itemFrequencyInput: $('itemFrequencyInput'),
    itemFrequencyLabel: $('itemFrequencyLabel'),
    expenseOnlyFields: $('expenseOnlyFields'),
    savingSourceField: $('savingSourceField'),
    savingSourceSelect: $('savingSourceSelect'),
    savingOnlyFields: $('savingOnlyFields'),
    savingCurrentInput: $('savingCurrentInput'),
    itemError: $('itemError'),
    cancelItemModal: $('cancelItemModal'),
    saveItemBtn: $('saveItemBtn'),
    savingCardTemplate: $('savingCardTemplate'),

    confirmModal: $('confirmModal'),
    confirmTitle: $('confirmTitle'),
    confirmMessage: $('confirmMessage'),
    confirmCancel: $('confirmCancel'),
    confirmAccept: $('confirmAccept')
  };

  let state = loadState();
  let editing = null;
  let longPressTimer = null;
  let longPressStart = null;
  let suppressContextMenu = false;
  let connecting = null;
  let viewSaveTimer = null;
  let lastWasMobile = null;
  let confirmAction = null;
  let highlightTimer = null;

  /* ---------- Estado ---------- */

  function parseAmount(value) {
    if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
    const cleaned = String(value ?? '').replace(/[^0-9.-]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : 0;
  }

  function defaultState() {
    return {
      profile: null,
      expenses: [],
      savings: [],
      windows: {
        salaryWindow: { x: 24, y: 24, pinned: false, custom: false },
        nextPayWindow: { x: 700, y: 360, pinned: false, custom: false },
        savingsWindow: { x: 700, y: 24, pinned: false, custom: false }
      },
      view: { x: 0, y: 0, zoom: 1, initialized: false }
    };
  }

  function normalizeView(view) {
    const source = view && typeof view === 'object' ? view : {};
    const zoom = Math.min(2, Math.max(0.3, Number(source.zoom) || 1));
    return {
      x: Number.isFinite(Number(source.x)) ? Number(source.x) : 0,
      y: Number.isFinite(Number(source.y)) ? Number(source.y) : 0,
      zoom,
      initialized: Boolean(source.initialized)
    };
  }

  function loadState() {
    const base = defaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // Migrar guardado de la versión anterior si existe
        const legacy = localStorage.getItem('miTableroFinanciero:v1');
        if (!legacy) return base;
        const old = JSON.parse(legacy);
        const oldProfile = old.profile;
        const validOldProfile = oldProfile && oldProfile.name && parseAmount(oldProfile.salary) > 0 && oldProfile.salaryFrequency && oldProfile.salaryDate
          ? { ...oldProfile, salary: parseAmount(oldProfile.salary) }
          : null;
        return {
          ...base,
          profile: validOldProfile,
          expenses: Array.isArray(old.expenses) ? old.expenses : [],
          savings: Array.isArray(old.savings) ? old.savings : [],
          windows: { ...base.windows, ...(old.windows || {}) },
          view: normalizeView(old.view)
        };
      }
      const parsed = JSON.parse(raw);
      const profile = parsed.profile;
      const parsedSalary = profile ? parseAmount(profile.salary) : 0;
      const validProfile = profile && profile.name && parsedSalary > 0 && profile.salaryFrequency && profile.salaryDate
        ? { ...profile, salary: parsedSalary }
        : null;
      return {
        ...base,
        ...parsed,
        profile: validProfile,
        expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
        savings: Array.isArray(parsed.savings) ? parsed.savings : [],
        windows: { ...base.windows, ...(parsed.windows || {}) },
        view: normalizeView(parsed.view)
      };
    } catch (error) {
      console.warn('No se pudo leer el guardado local:', error);
      return base;
    }
  }

  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (error) { console.warn('No se pudo guardar:', error); }
  }

  /* ---------- Vista infinita: pan y zoom ---------- */

  function clampZoom(value) {
    return Math.min(2, Math.max(0.3, Number(value) || 1));
  }

  function applyView() {
    if (!state.view) state.view = normalizeView();
    const view = state.view;
    view.zoom = clampZoom(view.zoom);
    if (!Number.isFinite(view.x)) view.x = 0;
    if (!Number.isFinite(view.y)) view.y = 0;
    if (els.boardWorld) {
      els.boardWorld.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`;
    }
    if (els.board) {
      els.board.style.setProperty('--pan-x', `${view.x}px`);
      els.board.style.setProperty('--pan-y', `${view.y}px`);
      els.board.style.setProperty('--zoom', view.zoom);
    }
    if (els.zoomLabel) els.zoomLabel.textContent = `${Math.round(view.zoom * 100)}%`;
  }

  function persistViewSoon() {
    if (viewSaveTimer) window.clearTimeout(viewSaveTimer);
    viewSaveTimer = window.setTimeout(() => { viewSaveTimer = null; saveState(); }, 220);
  }

  function setZoomAt(nextZoom, clientX, clientY) {
    const view = state.view;
    const oldZoom = view.zoom;
    const zoom = clampZoom(nextZoom);
    if (Math.abs(zoom - oldZoom) < 0.001) return;
    const rect = els.boardWorld.getBoundingClientRect();
    const baseLeft = rect.left - view.x;
    const baseTop = rect.top - view.y;
    const worldX = (clientX - rect.left) / oldZoom;
    const worldY = (clientY - rect.top) / oldZoom;
    view.x = clientX - baseLeft - worldX * zoom;
    view.y = clientY - baseTop - worldY * zoom;
    view.zoom = zoom;
    applyView();
    persistViewSoon();
  }

  function zoomAtCenter(nextZoom) {
    const rect = els.board.getBoundingClientRect();
    setZoomAt(nextZoom, rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  function fitView() {
    if (!state.view) state.view = normalizeView();
    const view = state.view;
    if (isMobile()) {
      view.x = 0; view.y = 0; view.zoom = 1; view.initialized = true;
      applyView();
      saveState();
      return;
    }
    const windows = [...document.querySelectorAll('.float-window')];
    if (!windows.length) { view.initialized = true; applyView(); saveState(); return; }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    windows.forEach((el) => {
      minX = Math.min(minX, el.offsetLeft);
      minY = Math.min(minY, el.offsetTop);
      maxX = Math.max(maxX, el.offsetLeft + el.offsetWidth);
      maxY = Math.max(maxY, el.offsetTop + el.offsetHeight);
    });
    const pad = 34;
    const boxW = Math.max(1, maxX - minX);
    const boxH = Math.max(1, maxY - minY);
    const boardW = els.board.clientWidth;
    const boardH = els.board.clientHeight;
    const fitZoom = Math.min(1, (boardW - pad * 2) / boxW, (boardH - pad * 2) / boxH);
    view.zoom = clampZoom(fitZoom);
    view.x = (boardW - boxW * view.zoom) / 2 - minX * view.zoom;
    view.y = (boardH - boxH * view.zoom) / 2 - minY * view.zoom;
    view.initialized = true;
    applyView();
    saveState();
  }

  function revealWindow(id) {
    const el = $(id);
    if (!el || isMobile()) return;
    const view = state.view;
    const left = el.offsetLeft * view.zoom + view.x;
    const top = el.offsetTop * view.zoom + view.y;
    const width = el.offsetWidth * view.zoom;
    const height = el.offsetHeight * view.zoom;
    const boardW = els.board.clientWidth;
    const boardH = els.board.clientHeight;
    const pad = 26;
    if (left >= pad && top >= pad && left + width <= boardW - pad && top + height <= boardH - pad) return;
    view.x = (boardW - width) / 2 - el.offsetLeft * view.zoom;
    view.y = (boardH - height) / 2 - el.offsetTop * view.zoom;
    applyView();
    saveState();
  }

  function pulseWindow(el) {
    if (!el) return;
    el.classList.remove('window-highlight');
    void el.offsetWidth;
    el.classList.add('window-highlight');
    if (highlightTimer) window.clearTimeout(highlightTimer);
    highlightTimer = window.setTimeout(() => {
      el.classList.remove('window-highlight');
      highlightTimer = null;
    }, 2300);
  }

  function focusWindow(id) {
    const el = $(id);
    if (!el) return;
    if (isMobile()) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      pulseWindow(el);
      return;
    }
    const view = state.view;
    const targetZoom = view.zoom < 0.85 ? 0.95 : Math.min(view.zoom, 1.2);
    const boardW = els.board.clientWidth;
    const boardH = els.board.clientHeight;
    view.zoom = targetZoom;
    view.x = (boardW - el.offsetWidth * targetZoom) / 2 - el.offsetLeft * targetZoom;
    view.y = (boardH - el.offsetHeight * targetZoom) / 2 - el.offsetTop * targetZoom;
    els.boardWorld.classList.add('view-animating');
    applyView();
    saveState();
    window.setTimeout(() => els.boardWorld.classList.remove('view-animating'), 520);
    pulseWindow(el);
  }

  /* ---------- Utilidades ---------- */

  function money(value) {
    const n = parseAmount(value);
    return n.toLocaleString('es-MX', {
      style: 'currency', currency: 'MXN',
      minimumFractionDigits: n % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2
    });
  }

  function todayISO() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }

  function toISO(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  function parseDate(iso) {
    if (!iso) return null;
    const p = String(iso).split('-').map(Number);
    if (p.length !== 3 || p.some(isNaN)) return null;
    const d = new Date(p[0], p[1] - 1, p[2]);
    return isNaN(d.getTime()) ? null : d;
  }

  function formatDate(iso) {
    const d = parseDate(iso);
    return d ? d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short' }) : null;
  }

  function formatDateLong(iso) {
    const d = parseDate(iso);
    return d ? d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  }

  function addDays(date, days) { const d = new Date(date.getTime()); d.setDate(d.getDate() + days); return d; }
  function addMonths(date, months) {
    const d = new Date(date.getTime());
    const day = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + months);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return d;
  }

  function nextOccurrence(iso, frequency) {
    const start = parseDate(iso);
    if (!start) return null;
    const today = parseDate(todayISO());
    if (start >= today) return start;
    if (frequency === 'once') return start;
    if (frequency === 'weekly' || frequency === 'biweekly') {
      const step = frequency === 'weekly' ? 7 : 14;
      const diff = Math.max(0, Math.floor((today - start) / DAY_MS));
      return addDays(start, Math.ceil(diff / step) * step);
    }
    if (frequency === 'monthly') {
      let d = new Date(start.getTime()); let i = 0;
      while (d < today && i < 1200) { d = addMonths(d, 1); i += 1; }
      return d;
    }
    return start;
  }

  function daysUntil(value) {
    const target = value instanceof Date ? value : parseDate(value);
    if (!target) return null;
    const today = parseDate(todayISO());
    const a = new Date(target.getFullYear(), target.getMonth(), target.getDate());
    const b = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    return Math.round((a - b) / DAY_MS);
  }

  function relativeDayLabel(days) {
    if (days === null) return 'Sin fecha';
    if (days < 0) return `Hace ${Math.abs(days)} d`;
    if (days === 0) return 'Hoy';
    if (days === 1) return 'Mañana';
    return `En ${days} días`;
  }

  function dueInfoFor(next) {
    if (!next) return null;
    const days = daysUntil(next);
    if (days === null) return null;
    if (days > 7) return null;
    if (days < 0) return { days, urgent: true, label: 'Vencido' };
    if (days === 0) return { days, urgent: true, label: 'Vence hoy' };
    if (days === 1) return { days, urgent: true, label: 'Vence mañana' };
    return { days, urgent: false, label: `Vence en ${days} días` };
  }

  function occurrencesWithinCycle(startISO, frequency, from, to) {
    const start = parseDate(startISO);
    if (!start || !from || !to || to <= from) return 0;
    if (frequency === 'once') return start >= from && start < to ? 1 : 0;
    if (frequency === 'weekly' || frequency === 'biweekly') {
      const step = frequency === 'weekly' ? 7 : 14;
      const first = Math.max(0, Math.ceil((from - start) / DAY_MS / step));
      let d = addDays(start, first * step), count = 0, i = 0;
      while (d < to && i < 500) { if (d >= from) count += 1; d = addDays(d, step); i += 1; }
      return count;
    }
    if (frequency === 'monthly') {
      let d = new Date(start.getTime()), i = 0;
      while (d < from && i < 1200) { d = addMonths(d, 1); i += 1; }
      let count = 0; i = 0;
      while (d < to && i < 1200) { if (d >= from) count += 1; d = addMonths(d, 1); i += 1; }
      return count;
    }
    return 0;
  }

  function uid() { return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7); }

  function escapeHTML(text) {
    return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function isMobile() { return window.matchMedia('(max-width: 760px)').matches; }

  /* ---------- Onboarding ---------- */

  function showStep(step) {
    const isName = step === 'name';
    els.stepName.classList.toggle('active', isName);
    els.stepSalary.classList.toggle('active', !isName);
    els.stepDot1.classList.toggle('active', isName);
    els.stepDot2.classList.toggle('active', !isName);
    els.nameError.textContent = '';
    els.salaryError.textContent = '';
    if (isName) els.nameInput.focus();
  }

  function initOnboarding() {
    els.salaryDateInput.value = todayISO();

    els.stepName.addEventListener('submit', (event) => {
      event.preventDefault();
      const name = els.nameInput.value.trim();
      if (!name) {
        els.nameError.textContent = 'Escribe tu nombre para continuar.';
        els.nameInput.focus();
        return;
      }
      showStep('salary');
    });

    els.backToName.addEventListener('click', () => showStep('name'));

    document.querySelectorAll('input[name="salaryFrequency"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        $('salaryDateLabel').textContent = radio.value === 'weekly' ? '¿Cuándo recibes el pago semanal?'
          : radio.value === 'biweekly' ? 'Fecha de tu próximo pago quincenal'
            : 'Fecha de tu próximo pago mensual';
      });
    });

    els.stepSalary.addEventListener('submit', (event) => {
      event.preventDefault();
      const salary = parseAmount(els.salaryInput.value);
      const frequency = document.querySelector('input[name="salaryFrequency"]:checked').value;
      const date = els.salaryDateInput.value;
      if (!Number.isFinite(salary) || salary <= 0) {
        els.salaryError.textContent = 'Ingresa un sueldo mayor a 0.'; els.salaryInput.focus(); return;
      }
      if (!parseDate(date)) {
        els.salaryError.textContent = 'Selecciona la fecha en que recibes tu sueldo.'; els.salaryDateInput.focus(); return;
      }
      state.profile = { name: els.nameInput.value.trim(), salary, salaryFrequency: frequency, salaryDate: date };
      saveState();
      startApp();
    });
  }

  /* ---------- Cálculos ---------- */

  function getStats() {
    const p = state.profile;
    const salary = parseAmount(p.salary);
    const cycleStart = parseDate(p.salaryDate) || parseDate(todayISO());
    const cycleEnd = p.salaryFrequency === 'weekly' ? addDays(cycleStart, 7)
      : p.salaryFrequency === 'biweekly' ? addDays(cycleStart, 14)
        : p.salaryFrequency === 'monthly' ? addMonths(cycleStart, 1) : addDays(cycleStart, 30);

    let salaryExpenses = 0, savingsDeposits = 0;
    const savingsUsed = {};

    state.expenses.forEach((e) => {
      const count = occurrencesWithinCycle(e.date, e.frequency || 'once', cycleStart, cycleEnd);
      if (!count) return;
      const amount = parseAmount(e.amount) * count;
      if (e.source === 'savings' && e.savingId) savingsUsed[e.savingId] = (savingsUsed[e.savingId] || 0) + amount;
      else salaryExpenses += amount;
    });
    state.savings.forEach((s) => {
      savingsDeposits += parseAmount(s.amount) * occurrencesWithinCycle(s.date, s.frequency || 'monthly', cycleStart, cycleEnd);
    });

    const remaining = Math.max(0, salary - salaryExpenses - savingsDeposits);
    return {
      salary, salaryExpenses, savingsDeposits, savingsUsed,
      remaining, percent: salary > 0 ? Math.min(100, (remaining / salary) * 100) : 0,
      nextPay: nextOccurrence(p.salaryDate, p.salaryFrequency)
    };
  }

  function sourceName(item) {
    if (item.source === 'savings' && item.savingId) {
      return state.savings.find((s) => s.id === item.savingId)?.name || 'Ahorro';
    }
    return 'Sueldo';
  }

  function metaLine(item, stats) {
    const bits = [];
    const next = nextOccurrence(item.date, item.frequency || 'once');
    if (next) bits.push(`Próximo: ${formatDate(toISO(next))}`);
    if (item.frequency && item.frequency !== 'once') bits.push(LABELS[item.frequency]);
    if (item.type === 'expense') bits.push(`De: ${sourceName(item)}`);
    else {
      const current = parseAmount(item.current);
      const used = stats.savingsUsed[item.id] || 0;
      if (current > 0) bits.push(`Ahorrado: ${money(current)}`);
      if (used > 0) bits.push(`Gastado de aquí: ${money(used)}`);
    }
    return bits.join(' · ');
  }

  /* ---------- Render ---------- */

  function ensurePosition(id, fallback) {
    if (!state.windows[id]) state.windows[id] = { ...fallback, pinned: false, custom: false };
    if (!Number.isFinite(state.windows[id].x)) state.windows[id].x = fallback.x;
    if (!Number.isFinite(state.windows[id].y)) state.windows[id].y = fallback.y;
    if (typeof state.windows[id].custom !== 'boolean') state.windows[id].custom = false;
    return state.windows[id];
  }

  function renderGauge(stats) {
    const ratio = Math.max(0, Math.min(1, stats.percent / 100));
    if (els.gaugeFill) els.gaugeFill.style.width = `${(ratio * 100).toFixed(2)}%`;
    if (els.remainingAmount) els.remainingAmount.textContent = money(stats.remaining);
    if (els.remainingPercent) els.remainingPercent.textContent = `${Math.round(stats.percent)}% del sueldo`;
  }

  function renderSalaryWindow(stats) {
    const name = state.profile.name.split(/\s+/)[0];
    if (els.greeting) els.greeting.textContent = `Hola, ${name}`;
    if (els.subGreeting) {
      els.subGreeting.textContent = isMobile()
        ? 'Desliza para recorrer tus ventanas y toca el conector de un gasto para cambiar su origen.'
        : 'Arrastra el fondo para recorrer el tablero infinito y haz zoom con Ctrl + rueda o con los controles. Toca el conector de un gasto para cambiar su origen.';
    }
    if (els.salaryWindowTitle) els.salaryWindowTitle.textContent = `Dinero de ${name}`;
    if (els.salaryFrequencyBadge) els.salaryFrequencyBadge.textContent = LABELS[state.profile.salaryFrequency];
    if (els.salaryAmountStat) els.salaryAmountStat.textContent = money(stats.salary);
    if (els.expensesAmountStat) els.expensesAmountStat.textContent = money(stats.salaryExpenses);
    if (els.savingsAmountStat) els.savingsAmountStat.textContent = money(stats.savingsDeposits);
    if (els.nextPayStat) els.nextPayStat.textContent = stats.nextPay ? formatDate(toISO(stats.nextPay)) : '-';
    renderGauge(stats);
  }

  function renderNextPayWindow(stats) {
    const pay = stats.nextPay;
    const salaryFrequency = state.profile.salaryFrequency;
    if (els.nextPayAmount) els.nextPayAmount.textContent = money(stats.salary);
    if (els.nextPayFrequency) els.nextPayFrequency.textContent = LABELS[salaryFrequency] || LABELS.monthly;
    if (!pay) {
      if (els.nextPayDate) els.nextPayDate.textContent = '-';
      if (els.nextPayBadge) {
        els.nextPayBadge.textContent = 'Sin fecha';
        els.nextPayBadge.classList.remove('badge-urgent');
      }
      if (els.nextPayPending) els.nextPayPending.textContent = 'Agrega una fecha de pago para ver el recordatorio.';
      return;
    }
    const days = daysUntil(pay);
    if (els.nextPayDate) els.nextPayDate.textContent = formatDateLong(toISO(pay));
    if (els.nextPayBadge) {
      els.nextPayBadge.textContent = relativeDayLabel(days);
      els.nextPayBadge.classList.toggle('badge-urgent', days !== null && days <= 2);
    }
    let count = 0;
    let total = 0;
    state.expenses.forEach((expense) => {
      const next = nextOccurrence(expense.date, expense.frequency || 'once');
      if (next && next <= pay) {
        count += 1;
        total += parseAmount(expense.amount);
      }
    });
    if (els.nextPayPending) {
      els.nextPayPending.textContent = count
        ? `${count} ${count === 1 ? 'gasto' : 'gastos'} antes de tu pago · ${money(total)}`
        : 'Sin gastos antes de tu pago.';
    }
  }

  function createExpenseWindow(item, stats, index) {
    const id = `expense-${item.id}`;
    const pos = ensurePosition(id, { x: 24 + (index % 2) * 300, y: 300 + Math.floor(index / 2) * 150 });
    const fromSavings = item.source === 'savings' && item.savingId;
    const frequency = item.frequency || 'once';
    const next = nextOccurrence(item.date, frequency);
    const dueText = next ? formatDateLong(toISO(next)) : 'Sin fecha';
    const due = dueInfoFor(next);
    const section = document.createElement('section');
    section.id = id;
    section.className = `float-window expense-window ${fromSavings ? 'from-savings' : 'from-salary'}${due ? ' due-soon' : ''}${due?.urgent ? ' due-urgent' : ''}`;
    section.dataset.expenseId = item.id;
    section.setAttribute('aria-label', `Gasto: ${item.name}`);
    section.style.setProperty('--x', `${pos.x}px`);
    section.style.setProperty('--y', `${pos.y}px`);
    section.innerHTML = `
      <div class="window-header" data-drag-handle="${id}">
        <div class="window-title">
          <span class="window-dot expense-dot"></span>
          <div><p class="window-kicker">Gasto</p><h2>${escapeHTML(item.name)}</h2></div>
        </div>
        <div class="window-tools">
          <button type="button" class="source-chip ${fromSavings ? 'from-savings' : 'from-salary'}" data-connect="${id}" title="Toca o arrastra para cambiar de dónde sale el dinero" aria-label="Origen del gasto: ${escapeHTML(sourceName(item))}. Toca para cambiar.">
            <span class="plug" aria-hidden="true"></span><span class="source-label">${escapeHTML(sourceName(item))}</span>
          </button>
          <button type="button" class="pin-btn${pos.pinned ? ' pinned' : ''}" data-pin="${id}" aria-label="Fijar ventana" title="Fijar / desfijar">${PIN_SVG}</button>
        </div>
      </div>
      <div class="window-body expense-body">
        <div class="expense-hero">
          <div class="expense-hero-head">
            <span class="expense-hero-label">Se va a gastar</span>
            ${due ? `<span class="due-badge${due.urgent ? ' urgent' : ''}">${escapeHTML(due.label)}</span>` : ''}
          </div>
          <strong class="expense-amount">${escapeHTML(money(item.amount))}</strong>
        </div>
        <div class="expense-facts">
          <div class="expense-fact fact-date">
            <span class="expense-fact-label">Vence</span>
            <span class="expense-fact-value">${escapeHTML(dueText)}</span>
          </div>
          <div class="expense-fact fact-frequency">
            <span class="expense-fact-label">Cada cuánto</span>
            <span class="expense-fact-value">${escapeHTML(LABELS[frequency] || LABELS.once)}</span>
          </div>
        </div>
        <div class="expense-footer">
          <button type="button" class="icon-btn item-edit" aria-label="Editar">${EDIT_SVG}</button>
          <button type="button" class="icon-btn item-delete danger" aria-label="Eliminar">${DELETE_SVG}</button>
        </div>
      </div>`;
    section.querySelector('.item-edit').addEventListener('click', () => openItemModal('expense', item.id));
    section.querySelector('.item-delete').addEventListener('click', () => deleteItem('expense', item.id));
    section.querySelector('.source-chip').addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (cycleExpenseSource(item)) render();
    });
    return section;
  }

  function createSavingWindow(item, stats, index) {
    const id = `saving-${item.id}`;
    const pos = ensurePosition(id, { x: 430 + (index % 2) * 300, y: 200 + Math.floor(index / 2) * 150 });
    const frequency = item.frequency || 'monthly';
    const next = nextOccurrence(item.date, frequency);
    const nextText = next ? formatDateLong(toISO(next)) : 'Sin fecha';
    const current = parseAmount(item.current);
    const used = stats.savingsUsed[item.id] || 0;
    const section = document.createElement('section');
    section.id = id;
    section.className = 'float-window saving-window';
    section.dataset.connectTarget = `saving:${item.id}`;
    section.setAttribute('aria-label', `Caja de ahorro: ${item.name}`);
    section.style.setProperty('--x', `${pos.x}px`);
    section.style.setProperty('--y', `${pos.y}px`);
    section.innerHTML = `
      <div class="window-header" data-drag-handle="${id}">
        <div class="window-title">
          <span class="window-dot savings-dot"></span>
          <div><p class="window-kicker">Caja de ahorro</p><h2>${escapeHTML(item.name)}</h2></div>
        </div>
        <div class="window-tools">
          <button type="button" class="pin-btn${pos.pinned ? ' pinned' : ''}" data-pin="${id}" aria-label="Fijar ventana" title="Fijar / desfijar">${PIN_SVG}</button>
        </div>
      </div>
      <div class="window-body saving-body">
        <div class="expense-hero">
          <span class="expense-hero-label">Apartas cada vez</span>
          <strong class="expense-amount saving-amount">${escapeHTML(money(item.amount))}</strong>
        </div>
        <div class="expense-facts">
          <div class="expense-fact fact-date">
            <span class="expense-fact-label">Próximo</span>
            <span class="expense-fact-value">${escapeHTML(nextText)}</span>
          </div>
          <div class="expense-fact fact-frequency">
            <span class="expense-fact-label">Cada cuánto</span>
            <span class="expense-fact-value">${escapeHTML(LABELS[frequency] || LABELS.monthly)}</span>
          </div>
        </div>
        <div class="saving-footer">
          <span class="saving-current">Ahorrado: <strong>${escapeHTML(money(current))}</strong>${used > 0 ? ` · Usado: <strong>${escapeHTML(money(used))}</strong>` : ''}</span>
          <div class="expense-actions">
            <button type="button" class="icon-btn item-edit" aria-label="Editar">${EDIT_SVG}</button>
            <button type="button" class="icon-btn item-delete danger" aria-label="Eliminar">${DELETE_SVG}</button>
          </div>
        </div>
      </div>`;
    section.querySelector('.item-edit').addEventListener('click', () => openItemModal('saving', item.id));
    section.querySelector('.item-delete').addEventListener('click', () => deleteItem('saving', item.id));
    return section;
  }

  function renderSavingsHub(stats) {
    els.savingsList.innerHTML = '';
    state.savings.forEach((s) => {
      const frag = els.savingCardTemplate.content.cloneNode(true);
      frag.querySelector('.item-name').textContent = s.name;
      frag.querySelector('.item-amount').textContent = money(s.amount);
      frag.querySelector('.item-meta').textContent = metaLine(s, stats);
      frag.querySelector('.item-edit').addEventListener('click', () => openItemModal('saving', s.id));
      frag.querySelector('.item-delete').addEventListener('click', () => deleteItem('saving', s.id));
      els.savingsList.appendChild(frag);
    });
    els.savingsEmpty.classList.toggle('hidden', state.savings.length > 0);
    els.savingsCountBadge.textContent = String(state.savings.length);
  }

  function renderPins() {
    document.querySelectorAll('[data-pin]').forEach((button) => {
      button.classList.toggle('pinned', Boolean(state.windows[button.dataset.pin]?.pinned));
    });
  }

  function layoutWindows() {
    if (isMobile()) return;
    const boardWidth = els.board.clientWidth;
    const salary = els.salaryWindow;
    const hub = els.savingsWindow;

    const salaryPos = state.windows.salaryWindow;
    if (!salaryPos.custom && !salaryPos.pinned) { salaryPos.x = 24; salaryPos.y = 24; }
    salary.style.setProperty('--x', `${salaryPos.x}px`);
    salary.style.setProperty('--y', `${salaryPos.y}px`);
    const salaryBottom = salary.offsetTop + salary.offsetHeight;

    const wide = boardWidth >= 1180;
    const hubPos = state.windows.savingsWindow;
    if (!hubPos.custom && !hubPos.pinned) {
      if (wide) { hubPos.x = Math.min(700, boardWidth - hub.offsetWidth - 24); hubPos.y = 24; }
      else { hubPos.x = 24; hubPos.y = salaryBottom + 24; }
    }
    hub.style.setProperty('--x', `${hubPos.x}px`);
    hub.style.setProperty('--y', `${hubPos.y}px`);
    const hubBottom = hub.offsetTop + hub.offsetHeight;

    const nextPayEl = els.nextPayWindow;
    const nextPayPos = ensurePosition('nextPayWindow', { x: 700, y: 360 });
    if (nextPayEl) {
      if (!nextPayPos.custom && !nextPayPos.pinned) {
        nextPayPos.x = wide ? Math.min(700, boardWidth - nextPayEl.offsetWidth - 24) : 24;
        nextPayPos.y = hubBottom + 24;
      }
      nextPayEl.style.setProperty('--x', `${nextPayPos.x}px`);
      nextPayEl.style.setProperty('--y', `${nextPayPos.y}px`);
    }
    const nextPayBottom = nextPayEl ? nextPayEl.offsetTop + nextPayEl.offsetHeight : hubBottom;

    let expenseY = wide ? salaryBottom + 24 : nextPayBottom + 24;
    state.expenses.forEach((expense) => {
      const id = `expense-${expense.id}`;
      const el = $(id);
      const pos = state.windows[id];
      if (!el || !pos || pos.custom || pos.pinned) return;
      pos.x = 24;
      pos.y = expenseY;
      expenseY += el.offsetHeight + 16;
    });

    const savingsY = wide ? nextPayBottom + 24 : expenseY + 24;
    let nextSavingsY = savingsY;
    state.savings.forEach((saving) => {
      const id = `saving-${saving.id}`;
      const el = $(id);
      const pos = state.windows[id];
      if (!el || !pos || pos.custom || pos.pinned) return;
      pos.x = wide ? hubPos.x : 24;
      pos.y = nextSavingsY;
      nextSavingsY += el.offsetHeight + 16;
    });
  }

  function renderWindowPositions() {
    if (isMobile()) return;
    document.querySelectorAll('.float-window').forEach((el) => {
      const pos = state.windows[el.id];
      if (!pos) return;
      pos.x = Math.min(10000 - el.offsetWidth, Math.max(0, Number(pos.x) || 0));
      pos.y = Math.min(10000 - el.offsetHeight, Math.max(0, Number(pos.y) || 0));
      el.style.setProperty('--x', `${pos.x}px`);
      el.style.setProperty('--y', `${pos.y}px`);
      el.classList.toggle('pinned', Boolean(pos.pinned));
    });
  }

  function boardPoint(clientX, clientY) {
    const r = els.connections.getBoundingClientRect();
    const zoom = state.view.zoom || 1;
    return { x: (clientX - r.left) / zoom, y: (clientY - r.top) / zoom };
  }

  function svgNode(name, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', name);
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
    return el;
  }

  function curvePath(x1, y1, x2, y2) {
    const dx = Math.max(50, Math.abs(x2 - x1) * 0.45);
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + dx).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - dx).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }

  function connectorPoint(expenseEl) {
    const chip = expenseEl.querySelector('.source-chip');
    if (!chip) return null;
    const r = chip.getBoundingClientRect();
    return boardPoint(r.left + r.width / 2, r.top + r.height / 2);
  }

  function parentPoint(parentEl, expenseEl) {
    const pr = parentEl.getBoundingClientRect();
    const er = expenseEl.getBoundingClientRect();
    const x = er.left >= pr.right ? pr.right - 14 : er.right <= pr.left ? pr.left + 14 : pr.left + pr.width / 2;
    const y = er.top >= pr.bottom ? pr.bottom - 14 : er.bottom <= pr.top ? pr.top + 14 : pr.top + pr.height / 2;
    return boardPoint(x, y);
  }

  function renderConnections() {
    els.connections.innerHTML = '';
    if (isMobile()) return;
    els.connections.setAttribute('viewBox', `0 0 ${els.connections.clientWidth} ${els.connections.clientHeight}`);
    els.connections.setAttribute('preserveAspectRatio', 'none');

    state.expenses.forEach((expense) => {
      const child = $(`expense-${expense.id}`);
      if (!child) return;
      const parentId = expense.source === 'savings' && expense.savingId ? `saving-${expense.savingId}` : 'salaryWindow';
      const parent = $(parentId);
      if (!parent) return;
      const a = connectorPoint(child);
      const b = parentPoint(parent, child);
      if (!a || !b) return;
      const d = curvePath(a.x, a.y, b.x, b.y);
      const kind = expense.source === 'savings' ? 'savings' : 'salary';
      const vector = { 'vector-effect': 'non-scaling-stroke' };
      els.connections.appendChild(svgNode('path', { d, class: `connection-glow ${kind}`, ...vector }));
      els.connections.appendChild(svgNode('path', { d, class: `connection-line ${kind}`, ...vector }));
      els.connections.appendChild(svgNode('circle', { cx: b.x, cy: b.y, r: 4.5, class: `connection-dot ${kind}`, ...vector }));
    });
  }

  function render() {
    if (!state.profile) return;
    const stats = getStats();
    renderSalaryWindow(stats);
    renderNextPayWindow(stats);
    els.expenseWindows.innerHTML = '';
    state.expenses.forEach((item, i) => els.expenseWindows.appendChild(createExpenseWindow(item, stats, i)));
    els.savingsWindows.innerHTML = '';
    state.savings.forEach((item, i) => els.savingsWindows.appendChild(createSavingWindow(item, stats, i)));
    renderSavingsHub(stats);
    renderPins();
    layoutWindows();
    renderWindowPositions();
    applyView();
    requestAnimationFrame(renderConnections);
  }

  /* ---------- Arrastrar ventanas / fijar ---------- */

  function initWindowDragging() {
    document.addEventListener('pointerdown', (event) => {
      const pin = event.target.closest('[data-pin]');
      if (pin) {
        event.preventDefault();
        event.stopPropagation();
        const id = pin.dataset.pin;
        const position = state.windows[id];
        if (!position) return;
        position.pinned = !position.pinned;
        position.custom = true;
        pin.classList.toggle('pinned', position.pinned);
        saveState();
        return;
      }

      const handle = event.target.closest('[data-drag-handle]');
      if (!handle || isMobile()) return;
      if (event.button !== undefined && event.button !== 0) return;
      if (event.target.closest('button')) return;

      const windowEl = $(handle.dataset.dragHandle);
      if (!windowEl || state.windows[windowEl.id]?.pinned) return;

      const worldRect = els.boardWorld.getBoundingClientRect();
      const zoom = state.view.zoom || 1;
      const pointerWorldX = (event.clientX - worldRect.left) / zoom;
      const pointerWorldY = (event.clientY - worldRect.top) / zoom;
      const originX = Number(state.windows[windowEl.id]?.x) || 0;
      const originY = Number(state.windows[windowEl.id]?.y) || 0;
      const offsetX = pointerWorldX - originX;
      const offsetY = pointerWorldY - originY;

      try { handle.setPointerCapture(event.pointerId); } catch (error) { /* puntero sintético */ }
      windowEl.classList.add('dragging');
      windowEl.style.zIndex = '30';

      const onMove = (e) => {
        const liveWorld = els.boardWorld.getBoundingClientRect();
        const maxX = 10000 - windowEl.offsetWidth;
        const maxY = 10000 - windowEl.offsetHeight;
        const x = Math.min(maxX, Math.max(0, Math.round((e.clientX - liveWorld.left) / zoom - offsetX)));
        const y = Math.min(maxY, Math.max(0, Math.round((e.clientY - liveWorld.top) / zoom - offsetY)));
        windowEl.style.setProperty('--x', `${x}px`);
        windowEl.style.setProperty('--y', `${y}px`);
        state.windows[windowEl.id] = { ...state.windows[windowEl.id], x, y, pinned: false, custom: true };
        renderConnections();
      };
      const onUp = () => {
        handle.removeEventListener('pointermove', onMove);
        handle.removeEventListener('pointerup', onUp);
        handle.removeEventListener('pointercancel', onUp);
        windowEl.classList.remove('dragging');
        windowEl.style.zIndex = '';
        saveState();
      };
      handle.addEventListener('pointermove', onMove);
      handle.addEventListener('pointerup', onUp);
      handle.addEventListener('pointercancel', onUp);
    });
  }

  /* ---------- Conectar gasto a su origen arrastrando ---------- */

  function cycleExpenseSource(expense) {
    const options = ['salary', ...state.savings.map((s) => s.id)];
    if (options.length < 2) return false;
    const current = expense.source === 'savings' && expense.savingId ? expense.savingId : 'salary';
    const next = options[(Math.max(0, options.indexOf(current)) + 1) % options.length];
    if (next === 'salary') { expense.source = 'salary'; delete expense.savingId; }
    else { expense.source = 'savings'; expense.savingId = next; }
    saveState();
    return true;
  }

  function initConnectorDragging() {
    document.addEventListener('pointerdown', (event) => {
      const chip = event.target.closest('.source-chip');
      if (!chip) return;
      event.preventDefault();
      event.stopPropagation();
      const expenseWindow = chip.closest('.expense-window');
      if (!expenseWindow) return;
      const from = connectorPoint(expenseWindow);
      if (!from) return;

      connecting = {
        expenseId: expenseWindow.dataset.expenseId,
        chip, from, path: null,
        startX: event.clientX, startY: event.clientY, moved: false
      };
      connecting.path = svgNode('path', { d: curvePath(from.x, from.y, from.x, from.y), class: 'connection-temp' });
      els.connections.appendChild(connecting.path);
      document.body.classList.add('connecting');
      chip.classList.add('connecting');
      try { chip.setPointerCapture(event.pointerId); } catch (error) { /* puntero sintético */ }

      const onMove = (e) => {
        if (!connecting) return;
        if (Math.hypot(e.clientX - connecting.startX, e.clientY - connecting.startY) > 8) connecting.moved = true;
        const to = boardPoint(e.clientX, e.clientY);
        connecting.path.setAttribute('d', curvePath(connecting.from.x, connecting.from.y, to.x, to.y));
        document.querySelectorAll('.connect-target-hover').forEach((el) => el.classList.remove('connect-target-hover'));
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-connect-target]');
        if (target) target.classList.add('connect-target-hover');
      };

      const onUp = (e) => {
        chip.removeEventListener('pointermove', onMove);
        chip.removeEventListener('pointerup', onUp);
        chip.removeEventListener('pointercancel', onUp);
        document.body.classList.remove('connecting');
        chip.classList.remove('connecting');
        if (connecting?.path) connecting.path.remove();
        document.querySelectorAll('.connect-target-hover').forEach((el) => el.classList.remove('connect-target-hover'));

        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-connect-target]');
        const expense = connecting ? state.expenses.find((x) => x.id === connecting.expenseId) : null;

        if (expense && target) {
          const value = target.dataset.connectTarget;
          if (value === 'salary') {
            expense.source = 'salary'; delete expense.savingId;
          } else if (value.startsWith('saving:')) {
            const savingId = value.slice(7);
            if (state.savings.some((s) => s.id === savingId)) {
              expense.source = 'savings'; expense.savingId = savingId;
            }
          }
          saveState();
        } else if (expense && connecting && !connecting.moved) {
          // Tocar el conector (sin arrastrar) cambia al siguiente origen: ideal en móvil.
          cycleExpenseSource(expense);
        }
        connecting = null;
        render();
      };

      chip.addEventListener('pointermove', onMove);
      chip.addEventListener('pointerup', onUp);
      chip.addEventListener('pointercancel', onUp);
    });
  }

  /* ---------- Atajos entre ventanas ---------- */

  function initWindowShortcuts() {
    document.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-focus-window]');
      if (!trigger) return;
      event.preventDefault();
      focusWindow(trigger.dataset.focusWindow);
    });
  }

  /* ---------- Tablero infinito: mover y zoom ---------- */

  function initBoardPanZoom() {
    if (!els.board || !els.boardWorld) return;

    els.board.addEventListener('pointerdown', (event) => {
      if (isMobile() || !state.profile) return;
      if (event.button !== 0 && event.button !== 1) return;
      if (event.target.closest('.float-window, .zoom-controls, button, input, select, a')) return;
      event.preventDefault();
      cancelLongPressTimer();
      closeContextMenu();
      els.boardWorld.classList.remove('view-animating');

      const startX = event.clientX;
      const startY = event.clientY;
      const startView = { x: state.view.x, y: state.view.y };
      els.board.classList.add('panning');
      document.body.classList.add('panning');
      try { els.board.setPointerCapture(event.pointerId); } catch (error) { /* puntero sintético */ }

      const onMove = (e) => {
        state.view.x = startView.x + (e.clientX - startX);
        state.view.y = startView.y + (e.clientY - startY);
        applyView();
      };
      const onUp = () => {
        els.board.removeEventListener('pointermove', onMove);
        els.board.removeEventListener('pointerup', onUp);
        els.board.removeEventListener('pointercancel', onUp);
        els.board.classList.remove('panning');
        document.body.classList.remove('panning');
        saveState();
      };
      els.board.addEventListener('pointermove', onMove);
      els.board.addEventListener('pointerup', onUp);
      els.board.addEventListener('pointercancel', onUp);
    });

    els.board.addEventListener('wheel', (event) => {
      if (isMobile() || !state.profile) return;
      if (event.target.closest('.zoom-controls')) return;
      event.preventDefault();
      els.boardWorld.classList.remove('view-animating');
      const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? 400 : 1;
      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-event.deltaY * unit * 0.0016);
        setZoomAt(state.view.zoom * factor, event.clientX, event.clientY);
      } else {
        let dx = event.deltaX * unit;
        let dy = event.deltaY * unit;
        if (event.shiftKey && !dx) { dx = dy; dy = 0; }
        state.view.x -= dx;
        state.view.y -= dy;
        applyView();
        persistViewSoon();
      }
    }, { passive: false });

    els.board.addEventListener('dblclick', (event) => {
      if (isMobile() || !state.profile) return;
      if (event.target.closest('.float-window, .zoom-controls')) return;
      setZoomAt(state.view.zoom * 1.25, event.clientX, event.clientY);
    });

    els.zoomControls.addEventListener('click', (event) => {
      const button = event.target.closest('[data-zoom]');
      if (!button) return;
      const action = button.dataset.zoom;
      if (action === 'in') zoomAtCenter(state.view.zoom * 1.2);
      else if (action === 'out') zoomAtCenter(state.view.zoom / 1.2);
      else if (action === 'fit') fitView();
      else zoomAtCenter(1);
    });
  }

  /* ---------- Menú contextual / press largo ---------- */

  function cancelLongPressTimer() {
    if (longPressTimer) window.clearTimeout(longPressTimer);
    longPressTimer = null;
    longPressStart = null;
  }

  function openContextMenu(x, y) {
    const menu = els.contextMenu;
    menu.classList.remove('hidden');
    menu.style.left = `${Math.min(x, window.innerWidth - menu.offsetWidth - 10)}px`;
    menu.style.top = `${Math.min(y, window.innerHeight - menu.offsetHeight - 10)}px`;
  }
  function closeContextMenu() { els.contextMenu.classList.add('hidden'); }

  function initBoardInteractions() {
    els.board.addEventListener('contextmenu', (e) => {
      if (!state.profile) return;
      e.preventDefault();
      cancelLongPressTimer();
      if (suppressContextMenu) { suppressContextMenu = false; return; }
      closeContextMenu();
      openContextMenu(e.clientX, e.clientY);
    });

    els.board.addEventListener('pointerdown', (e) => {
      if (!state.profile) return;
      if (e.pointerType === 'mouse') return;
      if (e.target.closest('button')) return;
      longPressStart = { x: e.clientX, y: e.clientY };
      longPressTimer = window.setTimeout(() => {
        longPressTimer = null;
        if (!longPressStart) return;
        suppressContextMenu = true;
        openContextMenu(longPressStart.x, longPressStart.y);
        window.setTimeout(() => { suppressContextMenu = false; }, 1400);
        if (navigator.vibrate) navigator.vibrate(25);
      }, 550);
    });

    ['pointermove', 'pointerup', 'pointercancel', 'pointerleave', 'scroll'].forEach((type) => {
      els.board.addEventListener(type, (e) => {
        if (type === 'pointermove' && longPressStart) {
          if (Math.hypot(e.clientX - longPressStart.x, e.clientY - longPressStart.y) > 12) cancelLongPressTimer();
          return;
        }
        cancelLongPressTimer();
      }, { passive: true });
    });

    document.addEventListener('pointerdown', (e) => {
      if (!els.contextMenu.contains(e.target) && !els.board.contains(e.target)) closeContextMenu();
    });
    els.contextMenu.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      closeContextMenu();
      openItemModal(btn.dataset.action === 'add-saving' ? 'saving' : 'expense');
    });
    window.addEventListener('resize', () => {
      closeContextMenu();
      layoutWindows();
      renderWindowPositions();
      renderConnections();
      const mobileNow = isMobile();
      if (lastWasMobile === null) lastWasMobile = mobileNow;
      else if (lastWasMobile !== mobileNow) {
        lastWasMobile = mobileNow;
        if (mobileNow) {
          state.view.x = 0; state.view.y = 0; state.view.zoom = 1;
          applyView();
        } else {
          fitView();
          requestAnimationFrame(renderConnections);
        }
      } else if (!mobileNow) {
        applyView();
      }
    });
  }

  /* ---------- Modal ---------- */

  function updateItemForm(type) {
    const isExpense = type === 'expense';
    els.itemType.value = type;
    els.itemModalEyebrow.textContent = isExpense ? 'Gasto' : 'Ahorro';
    els.itemModalTitle.textContent = isExpense ? 'Agregar gasto' : 'Agregar caja de ahorro';
    els.itemNameLabel.textContent = isExpense ? 'Nombre del gasto' : 'Nombre de la caja';
    els.itemAmountLabel.textContent = isExpense ? '¿Cuánto cuesta?' : '¿Cuánto quieres meter?';
    els.itemDateLabel.textContent = isExpense ? 'Fecha de pago' : 'Fecha del primer depósito';
    els.itemFrequencyLabel.textContent = isExpense ? 'Cada cuánto se paga' : 'Cada cuánto ahorras';
    els.saveItemBtn.textContent = isExpense ? 'Guardar gasto' : 'Guardar ahorro';
    els.expenseOnlyFields.classList.toggle('hidden', !isExpense);
    els.savingOnlyFields.classList.toggle('hidden', isExpense);
    els.itemError.textContent = '';
    if (isExpense) {
      const radios = document.querySelectorAll('input[name="expenseSource"]');
      if (!state.savings.length && radios[1].checked) radios[0].checked = true;
      radios[1].disabled = !state.savings.length;
      els.savingSourceSelect.innerHTML = state.savings
        .map((s) => `<option value="${escapeHTML(s.id)}">${escapeHTML(s.name)}</option>`).join('');
      updateSourceField();
    }
  }

  function updateSourceField() {
    els.savingSourceField.classList.toggle('hidden', document.querySelector('input[name="expenseSource"]:checked').value !== 'savings');
  }

  function closeConfirm() {
    els.confirmModal.classList.add('hidden');
    confirmAction = null;
  }

  function openConfirm({ title, message, label, onConfirm }) {
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.confirmAccept.textContent = label || 'Sí, eliminar';
    confirmAction = onConfirm || null;
    els.confirmModal.classList.remove('hidden');
    window.setTimeout(() => els.confirmCancel.focus(), 60);
  }

  function initConfirmModal() {
    els.confirmCancel.addEventListener('click', closeConfirm);
    els.confirmAccept.addEventListener('click', () => {
      const action = confirmAction;
      closeConfirm();
      if (action) action();
    });
    els.confirmModal.addEventListener('click', (event) => {
      if (event.target === els.confirmModal) closeConfirm();
    });
  }

  function openItemModal(type, id) {
    editing = id || null;
    updateItemForm(type);
    els.itemForm.reset();
    updateItemForm(type);
    if (editing) {
      const item = (type === 'expense' ? state.expenses : state.savings).find((x) => x.id === editing);
      if (!item) return;
      els.itemId.value = item.id;
      els.itemNameInput.value = item.name;
      els.itemAmountInput.value = item.amount;
      els.itemDateInput.value = item.date || '';
      els.itemFrequencyInput.value = item.frequency || (type === 'saving' ? 'monthly' : 'once');
      els.itemModalTitle.textContent = type === 'expense' ? 'Editar gasto' : 'Editar caja de ahorro';
      els.saveItemBtn.textContent = 'Guardar cambios';
      if (type === 'expense') {
        document.querySelector(`input[name="expenseSource"][value="${item.source || 'salary'}"]`).checked = true;
        if (item.savingId) els.savingSourceSelect.value = item.savingId;
        updateSourceField();
      } else els.savingCurrentInput.value = item.current || '';
    } else {
      els.itemId.value = '';
      els.itemDateInput.value = todayISO();
      els.itemFrequencyInput.value = type === 'saving' ? 'monthly' : 'once';
    }
    els.itemModal.classList.remove('hidden');
    window.setTimeout(() => els.itemNameInput.focus(), 60);
  }

  function closeItemModal() { els.itemModal.classList.add('hidden'); editing = null; }

  function deleteItem(type, id) {
    const list = type === 'expense' ? state.expenses : state.savings;
    const item = list.find((x) => x.id === id);
    if (!item) return;
    const isSaving = type === 'saving';
    openConfirm({
      title: `¿Eliminar "${item.name}"?`,
      message: isSaving
        ? 'Se quitará esta caja de ahorro y su ventana del tablero. Los gastos conectados volverán a salir del sueldo.'
        : 'Se quitará esta ventana de gasto del tablero. Esta acción no se puede deshacer.',
      label: 'Sí, eliminar',
      onConfirm: () => {
        const index = list.findIndex((x) => x.id === id);
        if (index < 0) return;
        list.splice(index, 1);
        if (isSaving) {
          state.expenses.forEach((e) => { if (e.savingId === id) { e.source = 'salary'; delete e.savingId; } });
          delete state.windows[`saving-${id}`];
        } else delete state.windows[`expense-${id}`];
        saveState();
        render();
      }
    });
  }

  function initItemModal() {
    document.querySelectorAll('input[name="expenseSource"]').forEach((r) => r.addEventListener('change', updateSourceField));
    els.itemForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const type = els.itemType.value;
      const name = els.itemNameInput.value.trim();
      const amount = parseAmount(els.itemAmountInput.value);
      const date = els.itemDateInput.value;
      const frequency = els.itemFrequencyInput.value;
      if (!name) { els.itemError.textContent = 'Escribe un nombre.'; els.itemNameInput.focus(); return; }
      if (!Number.isFinite(amount) || amount <= 0) { els.itemError.textContent = 'Ingresa un monto mayor a 0.'; els.itemAmountInput.focus(); return; }
      if (!parseDate(date)) { els.itemError.textContent = 'Selecciona una fecha válida.'; els.itemDateInput.focus(); return; }

      const item = { id: els.itemId.value || uid(), type, name, amount, date, frequency };
      if (type === 'expense') {
        item.source = document.querySelector('input[name="expenseSource"]:checked').value;
        if (item.source === 'savings') {
          if (!state.savings.length) { els.itemError.textContent = 'Primero agrega una caja de ahorro.'; return; }
          item.savingId = els.savingSourceSelect.value;
        }
      } else item.current = parseAmount(els.savingCurrentInput.value);

      const list = type === 'expense' ? state.expenses : state.savings;
      const index = list.findIndex((x) => x.id === item.id);
      const isNew = index < 0;
      if (index >= 0) list[index] = item; else list.push(item);
      saveState(); closeItemModal(); render();
      if (isNew) requestAnimationFrame(() => revealWindow(`${type}-${item.id}`));
    });
    els.closeItemModal.addEventListener('click', closeItemModal);
    els.cancelItemModal.addEventListener('click', closeItemModal);
    els.itemModal.addEventListener('click', (e) => { if (e.target === els.itemModal) closeItemModal(); });
    els.addItemBtn.addEventListener('click', () => openItemModal('expense'));
  }

  function initReset() {
    els.resetBtn.addEventListener('click', () => {
      openConfirm({
        title: '¿Empezar de cero?',
        message: 'Se borrarán tu nombre, sueldo, gastos y ahorros guardados en este navegador. Esta acción no se puede deshacer.',
        label: 'Sí, borrar todo',
        onConfirm: () => {
          try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem('miTableroFinanciero:v1'); } catch (e) { console.warn(e); }
          state = defaultState();
          applyView();
          els.app.classList.add('hidden');
          els.onboarding.classList.remove('hidden');
          els.nameInput.value = '';
          els.salaryInput.value = '';
          els.salaryDateInput.value = todayISO();
          document.querySelector('input[name="salaryFrequency"][value="biweekly"]').checked = true;
          showStep('name');
        }
      });
    });
  }

  function initEscapeKeys() {
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!els.confirmModal.classList.contains('hidden')) closeConfirm();
      else if (!els.itemModal.classList.contains('hidden')) closeItemModal();
      else closeContextMenu();
    });
  }

  function startApp() {
    els.onboarding.classList.add('hidden');
    els.app.classList.remove('hidden');
    render();
    if (!state.view.initialized) {
      requestAnimationFrame(fitView);
    } else {
      applyView();
    }
  }

  function init() {
    lastWasMobile = isMobile();
    initOnboarding();
    initWindowDragging();
    initConnectorDragging();
    initWindowShortcuts();
    initBoardPanZoom();
    initBoardInteractions();
    initItemModal();
    initConfirmModal();
    initReset();
    initEscapeKeys();
    if (state.profile) startApp();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
