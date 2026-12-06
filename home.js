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
