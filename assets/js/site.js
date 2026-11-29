// Shared full-screen mobile navigation; desktop links keep their normal layout.
(() => {
  const header = document.querySelector('.masthead, .home-page .header');
  const nav = header?.querySelector('.room-nav, .mobile-menu');
  if (!nav) return;
  const home = header.classList.contains('header');
  let toggle = header.querySelector('.burger');
  if (!toggle) {
    toggle = document.createElement('button');
    toggle.className = 'nav-toggle';
    toggle.innerHTML = '<span></span><span></span>';
    header.insertBefore(toggle, nav);
  }
  nav.id ||= 'page-navigation';
  toggle.type = 'button';
  toggle.setAttribute('aria-label', 'Menu');
  toggle.setAttribute('aria-controls', nav.id);
  toggle.setAttribute('aria-expanded', 'false');

  // The fixed viewport clips the off-screen panel, avoiding horizontal scroll.
  const viewport = document.createElement('div');
  viewport.className = 'nav-viewport';
  const panel = document.createElement('div');
  panel.className = 'nav-panel';
  const bar = document.createElement('div');
  bar.className = 'drawer-bar';
  const brand = document.createElement('span');
  brand.textContent = 'BankHotel';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'drawer-close';
  closeButton.setAttribute('aria-label', 'Close menu');
  closeButton.innerHTML = '<span></span><span></span>';
  bar.append(brand, closeButton);
  nav.before(viewport);
  viewport.append(panel);
  panel.append(bar, nav);
  header.classList.add('nav-ready');

  const desktop = window.matchMedia?.(home ? '(min-width: 1200px)' : '(min-width: 1000px)');
  let open = false;
  const background = new Map();
  function restoreBackground() {
    background.forEach((wasInert, node) => { node.inert = wasInert; });
    background.clear();
  }
  function isolatePanel() {
    for (let node = viewport; node.parentElement; node = node.parentElement) {
      for (const sibling of node.parentElement.children) {
        if (sibling === node || /^(SCRIPT|STYLE|LINK)$/.test(sibling.tagName)) continue;
        background.set(sibling, sibling.inert);
        sibling.inert = true;
      }
      if (node.parentElement === document.body) break;
    }
  }
  function setOpen(next, returnFocus = false) {
    open = next && !desktop?.matches;
    header.classList.toggle('nav-open', open);
    toggle.classList.toggle('active', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('navigation-locked', open);
    viewport.inert = !open && !desktop?.matches;
    restoreBackground();
    if (open) {
      isolatePanel();
      closeButton.focus({preventScroll: true});
    } else if (returnFocus && !desktop?.matches) {
      toggle.focus({preventScroll: true});
    }
  }
  function syncLayout() {
    header.classList.toggle('drawer-mode', !desktop?.matches);
    const hadFocus = viewport.contains(document.activeElement);
    setOpen(false, hadFocus);
    if (hadFocus && desktop?.matches) nav.querySelector('a[href]')?.focus({preventScroll: true});
  }
  toggle.addEventListener('click', () => setOpen(!open));
  closeButton.addEventListener('click', () => setOpen(false, true));
  nav.addEventListener('click', event => {
    if (event.target.closest('a') && open) setOpen(false, true);
  });
  document.addEventListener('click', event => {
    if (open && !header.contains(event.target)) setOpen(false, true);
  });
  document.addEventListener('keydown', event => {
    if (!open) return;
    if (event.key === 'Escape') {
      event.preventDefault(); setOpen(false, true);
    } else if (event.key === 'Tab') {
      const items = [...panel.querySelectorAll('a[href], button, select, input, [tabindex="0"]')]
        .filter(item => !item.disabled && item.getClientRects().length);
      const first = items[0], last = items[items.length - 1];
      if (!first) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first.focus();
      }
    }
  });
  desktop?.addEventListener('change', syncLayout);
  window.addEventListener('pageshow', event => { if (event.persisted) syncLayout(); });
  syncLayout();
})();
