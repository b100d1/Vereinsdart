(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const nav = document.querySelector('.nav-tabs');
  const primary = ['home', 'groups', 'bot', 'bar'].map(id => byId('tab-' + id));
  const more = document.createElement('details');
  more.className = 'club-nav-more';
  more.innerHTML = '<summary>Mehr</summary><div class="club-nav-menu"></div>';
  const menu = more.lastElementChild;
  for (const button of [...nav.children]) {
    if (!primary.includes(button)) menu.append(button);
  }
  menu.append(document.querySelector('.admin-bar'));
  nav.replaceChildren(...primary, more);
  nav.setAttribute('role', 'navigation');
  nav.setAttribute('aria-label', 'Hauptnavigation');
  byId('tab-stats').textContent = 'Rangliste';

  const symbols = {home: '⌂', groups: '⊞', bot: '◎', bar: '☕', more: '⋯', stats: '≡', tv: '▣'};
  function addIcon(element, symbol) {
    const icon = document.createElement('span');
    icon.className = 'club-icon';
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = symbol;
    element.prepend(icon);
  }
  for (const button of primary) addIcon(button, symbols[button.id.slice(4)]);
  addIcon(more.firstElementChild, symbols.more);

  function updateNavigation() {
    const current = nav.querySelector('button.active');
    for (const button of nav.querySelectorAll('[aria-current]')) button.removeAttribute('aria-current');
    current?.setAttribute('aria-current', 'page');
    more.classList.toggle('is-current', menu.contains(current));
  }

  const switchViewBeforeLayout = window.switchView;
  window.switchView = function (view) {
    more.open = false;
    const previous = nav.querySelector('button.active');
    const result = switchViewBeforeLayout(view);
    updateNavigation();
    if (previous !== nav.querySelector('button.active')) window.scrollTo(0, 0);
    return result;
  };
  for (const button of byId('view-home').querySelectorAll('[data-home-view]')) {
    const view = button.dataset.homeView;
    addIcon(button, symbols[view]);
    button.addEventListener('click', () => switchView(view));
  }
  menu.addEventListener('click', event => {
    if (event.target.closest('button')) more.open = false;
  });
  document.addEventListener('pointerdown', event => {
    if (!more.contains(event.target)) more.open = false;
  });
  more.addEventListener('keydown', event => {
    if (event.key === 'Escape' && more.open) {
      more.open = false;
      more.firstElementChild.focus();
    }
  });
  const modeButtons = {single: byId('tabModeSingle'), manual: byId('tabModeManual')};
  const applyMode = window.applyInputModeVisuals;
  window.applyInputModeVisuals = function (mode) {
    applyMode(mode);
    for (const [key, button] of Object.entries(modeButtons)) {
      button.setAttribute('aria-pressed', String(key === mode));
    }
  };
  const selectMode = window.setUserInputModePreference;
  window.setUserInputModePreference = function (mode) {
    if (modeButtons[mode].getAttribute('aria-pressed') === 'true' || window.dartSubmitting) return;
    if (manualInputBuffer && mode === 'single') {
      if (!confirm('Eingegebene Punktzahl verwerfen und zu Einzelpfeilen wechseln?')) return;
      manualInputBuffer = '';
      byId('touchScoreDisplay').textContent = '–';
    }
    return selectMode(mode);
  };

  window.pressBull = function (multiplier) {
    if (!window.dartCanScore() || !activeMatch || activeMatch.isFinished ||
        window.dartSubmitting || singleDartsThrown.length >= 3) return;
    setMultiplier(multiplier);
    pressSingleDartKey(25);
  };

  const options = byId('scorerOptions');
  options.addEventListener('keydown', event => {
    if (event.key === 'Escape' && options.open) {
      options.open = false;
      options.firstElementChild.focus();
    }
  });
  updateNavigation();
})();
