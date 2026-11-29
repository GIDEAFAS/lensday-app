import {
  LANGS,
  LENSES,
  MAX_LIFESPAN_DAYS,
  REASONS,
  acknowledgeReminder,
  addDays,
  addReminder,
  changeGroups,
  createEntry,
  googleCalendarUrl,
  isISODate,
  isLifespan,
  isTime,
  lensStatus,
  localISODate,
  pruneReminders,
  reminderOverview,
  sanitizeState,
  sortHistory,
} from './logic.js';
import { STRINGS, resolveLang } from './i18n.js';

const STORAGE_KEY = 'lensday.v1';
const INSTALL_DISMISSED_KEY = 'lensday.installDismissed';
const SVG_NS = 'http://www.w3.org/2000/svg';
// Inside the Android app (android/app/src/main/java/app/lensday/MainActivity.java) the files are served from this host.
const IN_ANDROID_APP = location.hostname === 'appassets.androidplatform.net';
const ICONS = {
  check: ['M5 12.5l4.2 4.2L19 7'],
  zap: ['M13 2 4 14h7l-1 8 9-12h-7l1-8z'],
  calendar: ['M8 3v3M16 3v3M4 9h16', 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z'],
  trash: ['M4 7h16M10 11v6M14 11v6', 'M6 7l1 13h10l1-13M9 7V4h6v3'],
  close: ['M6 6l12 12M18 6 6 18'],
};

const app = document.getElementById('app');
const entryDialog = document.getElementById('entry-dialog');
const settingsDialog = document.getElementById('settings-dialog');
const toastElement = document.getElementById('toast');

let state = loadState();
let today = localISODate();
let t = STRINGS.en;
let installPrompt = null;
let entryView = null;
let historyOpen = false;
let persistRequested = false;
let toastTimer = null;
let closingFromHistory = false;

// ---------- storage ----------

function loadState() {
  try {
    return sanitizeState(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return sanitizeState(null);
  }
}

function saveState() {
  state.reminders = pruneReminders(state.reminders, localISODate());
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    return false;
  }
  if (!persistRequested) {
    persistRequested = true;
    navigator.storage?.persist?.().catch(() => {});
  }
  return true;
}

/** Applies a change on top of the latest stored data, so a second open window never overwrites newer data. */
function updateState(change) {
  state = loadState();
  change(state);
  if (saveState()) return true;
  state = loadState();
  return false;
}

function readFlag(key) {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key) {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // Not important enough to bother the user.
  }
}

// ---------- small helpers ----------

function h(tag, attributes = {}, ...children) {
  const node = document.createElement(tag);
  setAttributes(node, attributes);
  appendChildren(node, children);
  return node;
}

function svg(tag, attributes = {}, ...children) {
  const node = document.createElementNS(SVG_NS, tag);
  setAttributes(node, attributes);
  appendChildren(node, children);
  return node;
}

function setAttributes(node, attributes) {
  for (const [name, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) continue;
    node.setAttribute(name, value === true ? '' : String(value));
  }
}

function appendChildren(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : String(child));
  }
}

function icon(name) {
  return svg(
    'svg',
    {
      viewBox: '0 0 24 24',
      width: 20,
      height: 20,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true',
      class: 'icon',
    },
    ICONS[name].map((d) => svg('path', { d })),
  );
}

function formatDate(iso, withYear = false) {
  const [year, month, day] = iso.split('-').map(Number);
  const options = { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' };
  if (withYear) options.year = 'numeric';
  return new Intl.DateTimeFormat(t.locale, options).format(new Date(Date.UTC(year, month - 1, day)));
}

function isPastOrToday(value) {
  return isISODate(value) && value <= today;
}

function lensesFromValue(value) {
  if (value === 'LR') return [...LENSES];
  return LENSES.includes(value) ? [value] : [];
}

function newId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function appUrl() {
  return `${location.origin}${location.pathname.replace(/index\.html$/, '')}`;
}

function timeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

function currentStatuses() {
  return LENSES.map((lens) => lensStatus(state.history, lens, state.settings, today));
}

function currentOverview(statuses) {
  return reminderOverview(changeGroups(statuses), state.reminders, today);
}

function calendarLink(group) {
  const since = addDays(group.date, -state.settings.lifespanDays);
  return googleCalendarUrl({
    title: t.eventTitle(group.lenses),
    details: t.eventDetails(group.lenses, formatDate(since), IN_ANDROID_APP ? null : appUrl()),
    date: group.date,
    time: state.settings.reminderTime,
    timeZone: timeZone(),
  });
}

function showToast(message) {
  toastElement.textContent = message;
  toastElement.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastElement.classList.remove('show'), 2600);
}

function showFormError(form, message) {
  const error = form.querySelector('.form-error');
  error.textContent = message;
  error.hidden = false;
}

// ---------- rendering ----------

function applyLanguage() {
  const lang = resolveLang(state.settings.lang, navigator.languages ?? [navigator.language]);
  t = STRINGS[lang];
  document.documentElement.lang = lang;
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t[node.dataset.i18n];
  for (const node of document.querySelectorAll('[data-i18n-label]')) node.setAttribute('aria-label', t[node.dataset.i18nLabel]);
}

function render() {
  today = localISODate();
  applyLanguage();
  const statuses = currentStatuses();
  const previousWelcomeForm = document.getElementById('welcome-form');
  app.replaceChildren(...(statuses.every(Boolean) ? renderDashboard(statuses) : renderWelcome(statuses)));
  keepWelcomeInput(previousWelcomeForm, document.getElementById('welcome-form'));
  if (entryDialog.open && entryView?.step === 'saved') renderEntryDialog();
}

/** A re-render must not throw away the dates the user is still entering on the welcome screen. */
function keepWelcomeInput(previousForm, form) {
  if (!previousForm || !form) return;
  for (const field of previousForm.elements) {
    const target = field.name ? form.elements.namedItem(field.name) : null;
    if (!(target instanceof HTMLInputElement)) continue;
    if (target.type === 'checkbox') target.checked = field.checked;
    else target.value = field.value;
  }
  const separate = form.elements.namedItem('separate');
  if (separate) toggleSeparateDates(separate);
}

function refreshInstallCard() {
  const card = app.querySelector('.install-card');
  if (!card) return;
  const next = renderInstallCard();
  if (next) card.replaceWith(next);
  else card.remove();
}

function renderDashboard(statuses) {
  return [
    renderBanner(statuses),
    h('section', { class: 'lens-grid', 'aria-label': t.lensesLabel }, statuses.map(renderLensCard)),
    h(
      'div',
      { class: 'actions' },
      h('button', { type: 'button', class: 'btn btn-primary btn-block', 'data-action': 'open-entry', 'data-mode': 'replace' }, icon('check'), t.btnNewLenses),
      h('button', { type: 'button', class: 'btn btn-secondary btn-block', 'data-action': 'open-entry', 'data-mode': 'broken' }, icon('zap'), t.btnBroken),
    ),
    renderReminders(statuses),
    renderInstallCard(),
    renderHistory(),
    h('p', { class: 'footnote' }, t.privacyNote),
  ].filter(Boolean);
}

function renderBanner(statuses) {
  const urgent = statuses.filter((status) => status.daysLeft <= 0);
  let level;
  let text;
  if (urgent.length > 0) {
    const worst = Math.min(...urgent.map((status) => status.daysLeft));
    const lenses = urgent.map((status) => status.lens);
    level = worst < 0 ? 'overdue' : 'due';
    text = worst < 0 ? t.bannerOverdue(lenses, -worst) : t.bannerDue(lenses);
  } else {
    const next = Math.min(...statuses.map((status) => status.daysLeft));
    const nextStatuses = statuses.filter((status) => status.daysLeft === next);
    const lenses = nextStatuses.map((status) => status.lens);
    level = nextStatuses[0].level;
    text = next === 1 ? t.bannerTomorrow(lenses) : t.bannerNext(lenses, next, formatDate(nextStatuses[0].due));
  }
  return h('p', { class: `banner banner-${level}` }, text);
}

function renderRing(remaining) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  return svg(
    'svg',
    { viewBox: '0 0 120 120', class: 'ring', 'aria-hidden': 'true' },
    svg('circle', { cx: 60, cy: 60, r: radius, class: 'ring-track' }),
    remaining > 0
      ? svg('circle', {
          cx: 60,
          cy: 60,
          r: radius,
          class: 'ring-progress',
          'stroke-dasharray': circumference.toFixed(2),
          'stroke-dashoffset': (circumference * (1 - remaining)).toFixed(2),
          transform: 'rotate(-90 60 60)',
        })
      : null,
  );
}

function renderLensCard(status) {
  return h(
    'article',
    { class: `card lens-card level-${status.level}` },
    h('h2', { class: 'lens-title' }, h('span', { class: 'badge', 'aria-hidden': 'true' }, status.lens), t.lensName[status.lens]),
    h(
      'div',
      { class: 'ring-wrap' },
      renderRing(status.remaining),
      h(
        'div',
        { class: 'ring-center' },
        h('span', { class: 'ring-number' }, String(Math.abs(status.daysLeft))),
        h('span', { class: 'ring-label' }, t.ringLabel(status.daysLeft)),
      ),
    ),
    h('p', { class: 'lens-meta' }, `${t.changeOn} `, h('strong', {}, formatDate(status.due))),
    h('p', { class: 'lens-meta' }, `${t.inSince} ${formatDate(status.start)}`),
  );
}

function calendarAnchor(group, className, ...content) {
  return h(
    'a',
    {
      class: className,
      href: calendarLink(group),
      target: '_blank',
      rel: 'noopener',
      'data-action': 'add-reminder',
      'data-date': group.date,
      'data-lenses': group.lenses.join(''),
    },
    ...content,
  );
}

function renderReminderItem(group) {
  return h(
    'li',
    { class: 'reminder' },
    h(
      'div',
      { class: 'reminder-text' },
      h('span', { class: 'reminder-when' }, formatDate(group.date)),
      h('span', { class: 'reminder-what' }, t.lensGroupName(group.lenses)),
    ),
    group.added
      ? h('div', { class: 'reminder-done' }, h('span', { class: 'added' }, icon('check'), t.added), calendarAnchor(group, 'link-btn', t.addAgain))
      : calendarAnchor(group, 'btn btn-calendar', icon('calendar'), t.addToCalendar),
  );
}

function renderOutdatedNotice(reminder) {
  const date = formatDate(reminder.date);
  return h(
    'div',
    { class: 'notice' },
    h('p', {}, reminder.stillDue.length > 0 ? t.outdatedPartial(date, reminder.stillDue) : t.outdatedFull(date)),
    h(
      'button',
      { type: 'button', class: 'btn btn-small btn-secondary', 'data-action': 'ack-reminder', 'data-date': reminder.date, 'data-still': reminder.stillDue.join('') },
      t.ok,
    ),
  );
}

function renderReminders(statuses) {
  const { upcoming, outdated } = currentOverview(statuses);
  return h(
    'section',
    { class: 'card' },
    h('h2', { class: 'section-title' }, icon('calendar'), t.remindersTitle),
    h('p', { class: 'muted' }, upcoming.length > 0 ? t.remindersIntro : t.noUpcoming),
    upcoming.length > 0 ? h('ul', { class: 'reminder-list' }, upcoming.map(renderReminderItem)) : null,
    outdated.map(renderOutdatedNotice),
  );
}

function renderInstallCard() {
  if (IN_ANDROID_APP || isStandalone() || readFlag(INSTALL_DISMISSED_KEY)) return null;
  const onPhone = /Android|Mobi/i.test(navigator.userAgent);
  const text = installPrompt ? t.installPrompt : onPhone ? t.installManual : t.installDesktop;
  return h(
    'section',
    { class: 'card install-card' },
    h('div', { class: 'install-text' }, h('strong', {}, t.installTitle), h('p', {}, text)),
    installPrompt ? h('button', { type: 'button', class: 'btn btn-primary btn-small', 'data-action': 'install' }, t.installButton) : null,
    h('button', { type: 'button', class: 'icon-btn', 'data-action': 'dismiss-install', 'aria-label': t.close }, icon('close')),
  );
}

function renderHistory() {
  const entries = sortHistory(state.history);
  const details = h(
    'details',
    { class: 'card history', open: historyOpen },
    h('summary', {}, h('span', {}, t.historyTitle), h('span', { class: 'count' }, String(entries.length))),
    h(
      'ul',
      { class: 'history-list' },
      entries.map((entry) =>
        h(
          'li',
          { class: 'history-item' },
          h(
            'div',
            {},
            h('div', { class: 'history-date' }, formatDate(entry.date, true)),
            h('div', { class: 'history-meta' }, `${t.lensGroupName(entry.lenses)} · ${t.reasons[entry.reason]}`),
          ),
          h('button', { type: 'button', class: 'icon-btn', 'data-action': 'delete-entry', 'data-id': entry.id, 'aria-label': t.deleteEntry }, icon('trash')),
        ),
      ),
    ),
  );
  details.addEventListener('toggle', () => {
    historyOpen = details.open;
  });
  return details;
}

function dateField(name, label) {
  return h('label', { class: 'field' }, h('span', {}, label), h('input', { type: 'date', name, value: today, max: today, required: true }));
}

function renderWelcome(statuses) {
  const missing = LENSES.filter((lens, index) => !statuses[index]);
  const askBoth = missing.length === LENSES.length;
  const fields = askBoth
    ? [
        dateField('date', t.dateLabel),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'separate' }), h('span', {}, t.separateDates)),
        h('div', { class: 'separate-dates', hidden: true }, LENSES.map((lens) => dateField(`date-${lens}`, t.lensName[lens]))),
      ]
    : missing.map((lens) => dateField(`date-${lens}`, t.lensName[lens]));
  return [
    h(
      'section',
      { class: 'card welcome' },
      h('img', { class: 'welcome-logo', src: 'icons/icon.svg', alt: '', width: 72, height: 72 }),
      h('h2', {}, t.welcomeTitle),
      h('p', {}, askBoth ? t.welcomeText : t.welcomeMissing(missing[0])),
      h(
        'form',
        { id: 'welcome-form', class: 'stack', novalidate: true },
        fields,
        h('p', { class: 'hint' }, t.lifespanHint(state.settings.lifespanDays)),
        h('p', { class: 'form-error', role: 'alert', hidden: true }),
        h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, t.startButton),
      ),
    ),
    renderInstallCard(),
    h('p', { class: 'footnote' }, t.privacyNote),
  ].filter(Boolean);
}

function segmented(name, legend, options, checkedValue) {
  return h(
    'fieldset',
    { class: 'field' },
    h('legend', {}, legend),
    h(
      'div',
      { class: 'segmented' },
      options.map(([value, label]) => {
        const id = `${name}-${value}`;
        return [h('input', { type: 'radio', name, value, id, checked: value === checkedValue }), h('label', { for: id }, label)];
      }),
    ),
  );
}

function renderEntryForm(mode) {
  const broken = mode === 'broken';
  return h(
    'form',
    { id: 'entry-form', class: 'sheet-body', novalidate: true },
    h('h2', { id: 'entry-title' }, broken ? t.brokenTitle : t.replaceTitle),
    h('p', { class: 'muted' }, broken ? t.brokenIntro : t.replaceIntro),
    segmented('lens', t.whichLens, [['L', t.lensOption.L], ['R', t.lensOption.R], ['LR', t.lensOption.LR]], broken ? null : 'LR'),
    h(
      'label',
      { class: 'field' },
      h('span', {}, t.whenLabel),
      h('input', { type: 'date', name: 'date', value: today, max: today, required: true }),
      broken ? h('small', { class: 'hint' }, t.brokenDateHint) : null,
    ),
    broken
      ? segmented('reason', t.reasonLabel, [['broken', t.reasons.broken], ['lost', t.reasons.lost], ['other', t.reasons.other]], 'broken')
      : null,
    h('p', { class: 'form-error', role: 'alert', hidden: true }),
    h(
      'div',
      { class: 'sheet-actions' },
      h('button', { type: 'button', class: 'btn btn-secondary', 'data-action': 'close-dialog' }, t.cancel),
      h('button', { type: 'submit', class: 'btn btn-primary' }, t.save),
    ),
  );
}

function renderSavedStep(lenses) {
  const statuses = currentStatuses();
  const { upcoming, outdated } = currentOverview(statuses);
  return h(
    'div',
    { class: 'sheet-body saved' },
    h('div', { class: 'success-badge', 'aria-hidden': 'true' }, icon('check')),
    h('h2', { id: 'entry-title' }, t.savedTitle),
    h(
      'ul',
      { class: 'saved-list' },
      statuses
        .filter((status) => status && lenses.includes(status.lens))
        .map((status) => h('li', {}, h('strong', {}, t.lensName[status.lens]), `: ${t.nextChangeOn} ${formatDate(status.due)}`)),
    ),
    upcoming.length > 0
      ? h(
          'div',
          { class: 'stack' },
          h('p', { class: 'muted' }, upcoming.every((group) => group.added) ? t.allSet : t.savedCalendarHint),
          h('ul', { class: 'reminder-list' }, upcoming.map(renderReminderItem)),
        )
      : null,
    outdated.map(renderOutdatedNotice),
    h('button', { type: 'button', class: 'btn btn-primary btn-block', 'data-action': 'close-dialog' }, t.done),
  );
}

function renderEntryDialog() {
  entryDialog.replaceChildren(entryView.step === 'form' ? renderEntryForm(entryView.mode) : renderSavedStep(entryView.lenses));
}

function renderSettingsForm() {
  const { lifespanDays, reminderTime, lang } = state.settings;
  const languages = [
    ['auto', t.languageAuto],
    ['en', 'English'],
    ['nl', 'Nederlands'],
  ];
  return h(
    'form',
    { id: 'settings-form', class: 'sheet-body', novalidate: true },
    h('h2', { id: 'settings-title' }, t.settingsTitle),
    h(
      'label',
      { class: 'field' },
      h('span', {}, t.lifespanLabel),
      h('input', { type: 'number', name: 'lifespanDays', min: 1, max: MAX_LIFESPAN_DAYS, step: 1, inputmode: 'numeric', value: lifespanDays, required: true }),
      h('small', { class: 'hint' }, t.lifespanHelp),
    ),
    h('label', { class: 'field' }, h('span', {}, t.reminderTimeLabel), h('input', { type: 'time', name: 'reminderTime', value: reminderTime, required: true })),
    h(
      'label',
      { class: 'field' },
      h('span', {}, t.languageLabel),
      h('select', { name: 'lang' }, languages.map(([value, label]) => h('option', { value, selected: value === lang }, label))),
    ),
    h('p', { class: 'form-error', role: 'alert', hidden: true }),
    h(
      'div',
      { class: 'sheet-actions' },
      h('button', { type: 'button', class: 'btn btn-secondary', 'data-action': 'close-dialog' }, t.cancel),
      h('button', { type: 'submit', class: 'btn btn-primary' }, t.save),
    ),
    h('hr'),
    h('button', { type: 'button', class: 'btn btn-danger btn-block', 'data-action': 'reset-data' }, icon('trash'), t.resetData),
  );
}

// ---------- actions ----------

/** Opens a sheet with its own history entry, so the phone's Back button closes the sheet first. */
function showDialog(dialog) {
  if (dialog.open) return;
  dialog.showModal();
  history.pushState({ lensdayDialog: true }, '');
}

function openEntryDialog(mode) {
  entryView = { step: 'form', mode };
  renderEntryDialog();
  showDialog(entryDialog);
}

function showSavedStep(lenses) {
  entryView = { step: 'saved', lenses };
  renderEntryDialog();
  showDialog(entryDialog);
}

function submitEntry(form) {
  const data = new FormData(form);
  const lenses = lensesFromValue(data.get('lens'));
  const date = String(data.get('date') ?? '');
  if (lenses.length === 0) return showFormError(form, t.errorLens);
  if (!isPastOrToday(date)) return showFormError(form, t.errorDate);
  const chosenReason = String(data.get('reason') ?? '');
  const reason = entryView.mode === 'broken' ? (REASONS.includes(chosenReason) ? chosenReason : 'broken') : 'replaced';
  const entry = createEntry({ date, lenses, reason }, { id: newId(), createdAt: new Date().toISOString() });
  if (!updateState((current) => current.history.push(entry))) return showFormError(form, t.storageError);
  render();
  showSavedStep(lenses);
}

function submitWelcome(form) {
  const separate = form.elements.namedItem('separate')?.checked ?? false;
  const sameDateField = form.elements.namedItem('date');
  const entries = [];
  if (sameDateField && !separate) {
    entries.push({ date: sameDateField.value, lenses: [...LENSES] });
  } else {
    for (const lens of LENSES) {
      const field = form.elements.namedItem(`date-${lens}`);
      if (field) entries.push({ date: field.value, lenses: [lens] });
    }
  }
  if (entries.length === 0 || !entries.every((entry) => isPastOrToday(entry.date))) return showFormError(form, t.errorDate);
  const createdAt = new Date().toISOString();
  const newEntries = entries.map((entry) => createEntry({ ...entry, reason: 'start' }, { id: newId(), createdAt }));
  if (!updateState((current) => current.history.push(...newEntries))) return showFormError(form, t.storageError);
  render();
  showSavedStep(entries.flatMap((entry) => entry.lenses));
}

function toggleSeparateDates(checkbox) {
  const form = checkbox.form;
  form.querySelector('.separate-dates').hidden = !checkbox.checked;
  form.querySelector('input[name="date"]').closest('.field').hidden = checkbox.checked;
}

function submitSettings(form) {
  const data = new FormData(form);
  const lifespanDays = Number(data.get('lifespanDays'));
  const reminderTime = String(data.get('reminderTime') ?? '').slice(0, 5);
  const lang = String(data.get('lang') ?? 'auto');
  if (!isLifespan(lifespanDays)) return showFormError(form, t.errorLifespan);
  if (!isTime(reminderTime)) return showFormError(form, t.errorTime);
  const settings = { lifespanDays, reminderTime, lang: LANGS.includes(lang) ? lang : 'auto' };
  if (!updateState((current) => Object.assign(current, { settings }))) return showFormError(form, t.storageError);
  settingsDialog.close();
  render();
  showToast(t.settingsSaved);
}

function rememberReminder(date, lenses) {
  updateState((current) => Object.assign(current, { reminders: addReminder(current.reminders, date, lenses) }));
  // Re-render after the link has opened: removing the link during its own click cancels the navigation.
  setTimeout(render, 300);
}

function acknowledgeOutdated(date, stillDue) {
  updateState((current) => Object.assign(current, { reminders: acknowledgeReminder(current.reminders, date, stillDue) }));
  render();
}

function deleteEntry(id) {
  if (!window.confirm(t.confirmDelete)) return;
  const removed = updateState((current) => Object.assign(current, { history: current.history.filter((entry) => entry.id !== id) }));
  if (!removed) return showToast(t.storageError);
  render();
  showToast(t.deleted);
}

function resetData() {
  if (!window.confirm(t.confirmReset)) return;
  state = sanitizeState(null);
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Nothing stored, nothing to remove.
  }
  settingsDialog.close();
  render();
  showToast(t.resetDone);
}

async function promptInstall() {
  const prompt = installPrompt;
  if (!prompt) return;
  installPrompt = null;
  try {
    await prompt.prompt();
    await prompt.userChoice;
  } catch {
    // The browser decides whether installing is possible; nothing else to do here.
  }
  refreshInstallCard();
}

function dismissInstall() {
  writeFlag(INSTALL_DISMISSED_KEY);
  refreshInstallCard();
}

// ---------- events ----------

document.addEventListener('click', (event) => {
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const { action } = target.dataset;
  if (action === 'open-entry') openEntryDialog(target.dataset.mode);
  else if (action === 'open-settings') {
    settingsDialog.replaceChildren(renderSettingsForm());
    showDialog(settingsDialog);
  } else if (action === 'close-dialog') target.closest('dialog')?.close();
  else if (action === 'add-reminder') rememberReminder(target.dataset.date, target.dataset.lenses.split(''));
  else if (action === 'ack-reminder') acknowledgeOutdated(target.dataset.date, target.dataset.still.split('').filter(Boolean));
  else if (action === 'delete-entry') deleteEntry(target.dataset.id);
  else if (action === 'reset-data') resetData();
  else if (action === 'install') promptInstall();
  else if (action === 'dismiss-install') dismissInstall();
});

document.addEventListener('submit', (event) => {
  const form = event.target;
  event.preventDefault();
  if (form.id === 'entry-form') submitEntry(form);
  else if (form.id === 'welcome-form') submitWelcome(form);
  else if (form.id === 'settings-form') submitSettings(form);
});

document.addEventListener('change', (event) => {
  if (event.target.name === 'separate') toggleSeparateDates(event.target);
});

for (const dialog of [entryDialog, settingsDialog]) {
  // A tap on the dark backdrop lands on the dialog element itself.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  // Closed another way (Cancel, Done, backdrop, Escape): remove the sheet's history entry again.
  dialog.addEventListener('close', () => {
    if (closingFromHistory) closingFromHistory = false;
    else if (history.state?.lensdayDialog) history.back();
  });
}
entryDialog.addEventListener('close', () => {
  entryView = null;
});

// The phone's Back button (or the browser's) closes the open sheet instead of leaving the app.
window.addEventListener('popstate', () => {
  for (const dialog of [entryDialog, settingsDialog]) {
    if (!dialog.open) continue;
    closingFromHistory = true;
    dialog.close();
  }
});

// Only the install card changes here; a full re-render could disturb a form the user is filling in.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  installPrompt = event;
  refreshInstallCard();
});

window.addEventListener('appinstalled', () => {
  installPrompt = null;
  writeFlag(INSTALL_DISMISSED_KEY);
  refreshInstallCard();
});

// Another window (e.g. the browser tab next to the installed app) changed the data.
window.addEventListener('storage', (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  state = loadState();
  render();
});

// Coming back to the foreground: pick up changes from other windows and a new day.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  state = loadState();
  render();
});
setInterval(() => {
  if (localISODate() !== today) render();
}, 60_000);

// The Android app has all files built in, so it needs no offline copy.
if ('serviceWorker' in navigator && !IN_ANDROID_APP) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

render();
