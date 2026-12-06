/* Optional polish only; all navigation and content work without JavaScript. */
(() => {
  const header = document.querySelector('.site-header');
  let lastY = window.scrollY;
  const update = () => {
    const y = window.scrollY;
    header.classList.toggle('scrolled', y > 12);
    // slide away while scrolling down, come back on the way up (and near the top)
    if (Math.abs(y - lastY) > 6) {
      header.classList.toggle('hidden', y > lastY && y > 120 && !header.contains(document.activeElement));
      lastY = y;
    }
  };
  window.addEventListener('scroll', update, { passive: true });
  header.addEventListener('focusin', () => header.classList.remove('hidden'));
  update();
})();

/* light / dark switch at the end of the tab bar, remembered per browser */
(() => {
  const root = document.documentElement;
  document.querySelectorAll('.mode-toggle').forEach(btn => {
    const sync = () => btn.setAttribute('aria-label', root.dataset.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    sync();
    btn.addEventListener('click', () => {
      const t = root.dataset.theme === 'dark' ? 'light' : 'dark';
      root.dataset.theme = t;
      try { localStorage.setItem('theme', t); } catch (e) { /* private mode: this page only */ }
      document.querySelectorAll('.mode-toggle').forEach(b => b.setAttribute('aria-label', t === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'));
    });
  });
  // another tab changed it
  addEventListener('storage', e => { if (e.key === 'theme' && e.newValue) root.dataset.theme = e.newValue; });
})();
