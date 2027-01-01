// Game selector. The HTML already contains every game; this file only decides
// which one is visible and keeps colours, keyboard and URL in sync with it.
{
  const root = document.documentElement;
  const roster = document.querySelector('.roster');
  const tabs = [...roster.querySelectorAll('[role="tab"]')];
  const games = [...document.querySelectorAll('.game')];
  const themeColor = document.querySelector('meta[name="theme-color"]');

  const select = (id) => {
    if (!tabs.some((tab) => tab.dataset.game === id)) return false;

    // The CSS reads this attribute to recolour the whole page.
    root.dataset.game = id;
    games.forEach((game) => game.classList.toggle('selected', game.dataset.game === id));
    tabs.forEach((tab) => {
      const isSelected = tab.dataset.game === id;
      tab.setAttribute('aria-selected', String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1; // one Tab stop; the arrows move inside
    });
    themeColor.content = getComputedStyle(root).getPropertyValue('--field').trim();
    return true;
  };

  // A choice made by the visitor: animate it and make the address shareable.
  const pick = (tab) => {
    root.classList.add('picked');
    select(tab.dataset.game);
    try { history.replaceState(null, '', `#${tab.dataset.game}`); } catch { /* sandboxed page */ }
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
