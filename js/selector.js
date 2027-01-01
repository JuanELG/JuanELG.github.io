// Game selector. The HTML already contains every game; this file only decides
// which one is visible and keeps colours, keyboard and URL in sync with it.
{
  const root = document.documentElement;
  const roster = document.querySelector('.roster');
  const tabs = [...roster.querySelectorAll('[role="tab"]')];
  const games = [...document.querySelectorAll('.game')];
  const language = document.querySelector('.language');
  const themeColor = document.querySelector('meta[name="theme-color"]');

  let chosen = null; // updated at once, even while a transition is still drawing

  const select = (id) => {
    if (!tabs.some((tab) => tab.dataset.game === id)) return false;
    chosen = id;

    // The CSS reads this attribute to recolour the whole page.
    root.dataset.game = id;
    games.forEach((game) => game.classList.toggle('selected', game.dataset.game === id));
    tabs.forEach((tab) => {
      const isSelected = tab.dataset.game === id;
      tab.setAttribute('aria-selected', String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1; // one Tab stop; the arrows move inside
    });
    language.hash = id; // the other language opens on the same game
    themeColor.content = getComputedStyle(root).getPropertyValue('--field').trim();
    return true;
  };

  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  // A choice made by the visitor: animate it and make the address shareable.
  const pick = (tab) => {
    const id = tab.dataset.game;
    if (id === chosen) return;
    chosen = id;
    const box = tab.querySelector('img').getBoundingClientRect();
    const origin = { x: box.left + box.width / 2, y: box.top + box.height / 2 };

    const change = () => {
      root.classList.add('picked');
      select(id);
      dispatchEvent(new CustomEvent('gamepicked', { detail: origin }));
    };
    // The new colour opens as a circle from the chosen thumbnail (see site.css).
    // Browsers without view transitions just cross-fade the background.
    if (document.startViewTransition && !calm.matches) {
      root.style.setProperty('--from-x', `${origin.x}px`);
      root.style.setProperty('--from-y', `${origin.y}px`);
      root.classList.add('opening'); // the circle replaces the background fade
      const transition = document.startViewTransition(change);
      transition.ready.catch(() => { /* skipped: another game was picked meanwhile */ });
      transition.finished.finally(() => { if (chosen === id) root.classList.remove('opening'); });
    } else {
      change();
    }
    try { history.replaceState(null, '', `#${id}`); } catch { /* sandboxed page */ }
  };

  games.forEach((game) => {
    const panel = game.querySelector('.info');
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', `tab-${game.dataset.game}`);
  });

  roster.addEventListener('click', (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) pick(tab);
  });

  roster.addEventListener('keydown', (event) => {
    const current = tabs.indexOf(document.activeElement);
    if (current < 0) return;
    const last = tabs.length - 1;
    const target = {
      ArrowRight: current === last ? 0 : current + 1,
      ArrowLeft: current === 0 ? last : current - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    tabs[target].focus();
    pick(tabs[target]);
  });

  // On touch screens, swiping the art sideways moves to the next or previous game.
  let swipeFrom = null;
  const stage = document.querySelector('.games');
  stage.addEventListener('touchstart', (event) => {
    swipeFrom = event.target.closest('.art-frame') && event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  stage.addEventListener('touchend', (event) => {
    if (!swipeFrom) return;
    const end = event.changedTouches[0];
    const dx = end.clientX - swipeFrom.clientX, dy = end.clientY - swipeFrom.clientY;
    swipeFrom = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    const current = tabs.findIndex((tab) => tab.dataset.game === chosen);
    pick(tabs[(current + (dx < 0 ? 1 : -1) + tabs.length) % tabs.length]);
  }, { passive: true });

  // juanelg.github.io/#zomvilles opens with that game selected.
  const fromUrl = () => select(location.hash.slice(1));
  addEventListener('hashchange', fromUrl);
  if (!fromUrl()) select(tabs[0].dataset.game);

  // Once the first screen is done, fetch the other art so switching is instant.
  addEventListener('load', () => {
    games.forEach((game) => {
      const art = game.querySelector('.art');
      const preload = new Image();
      preload.sizes = art.sizes;
      preload.srcset = art.srcset;
    });
  });
}
