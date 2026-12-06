/* Case study pages: section index, reading progress, drift-in, and the auto-playing flow.
   Everything is optional polish; the page reads fine without JavaScript. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- reading progress ---------- */
  const bar = document.createElement('div');
  bar.className = 'case-progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);
  const progress = () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`;
  };
  addEventListener('scroll', progress, { passive: true });
  progress();

  /* ---------- section index, built from the page's own sections ---------- */
  const marks = [];
  const hero = document.querySelector('.cs-hero');
  if (hero) { hero.id = hero.id || 'overview'; marks.push([hero, 'Overview']); }
  document.querySelectorAll('.cs-sec').forEach((s, i) => {
    const h = s.querySelector('.cs-sec-label h2');
    if (!h) return;
    s.id = s.id || 'sec-' + (i + 1);
    marks.push([s, h.textContent.trim()]);
  });
  const refl = document.querySelector('.reflection');
  if (refl) { refl.id = refl.id || 'reflection'; marks.push([refl, 'Reflection']); }
  if (marks.length > 2) {
    const nav = document.createElement('nav');
    nav.className = 'case-index';
    nav.setAttribute('aria-label', 'On this page');
    nav.innerHTML = '<ol>' + marks.map(([el, t]) => `<li><a href="#${el.id}">${t}</a></li>`).join('') + '</ol>';
    document.body.appendChild(nav);
    const links = [...nav.querySelectorAll('a')];
    // keep the index clear of the header, the closing bands and the footer
    const stop = document.querySelector('.next-project, footer');
    const place = () => {
      const h = nav.offsetHeight, head = 88;
      const top = Math.max(head, (innerHeight - h) / 2);
      nav.style.top = top + 'px';
      const end = stop ? stop.getBoundingClientRect().top : Infinity;
      const fits = h + head + 24 <= innerHeight;
      nav.classList.toggle('off', !fits || end < top + h + 120);
    };
    addEventListener('scroll', place, { passive: true });
    addEventListener('resize', place);
    place();
    const setActive = () => {
      const y = innerHeight * 0.35;
      let cur = 0;
      marks.forEach(([el], i) => { if (el.getBoundingClientRect().top <= y) cur = i; });
      links.forEach((a, i) => a.setAttribute('aria-current', i === cur ? 'true' : 'false'));
    };
    addEventListener('scroll', setActive, { passive: true });
    setActive();
  }

  /* ---------- drift in, one block at a time, in reading order ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    const sel = '.cs-hero .wrap > *, .cs-cover, .ps-grid > *, .stat, .cs-sec-label, .cs-headline, .cs-body > *, .chips li, .phone, .issue, .browser, .persona, .reflection .wrap > *, .next-project .wrap > *';
    let queue = [], flushing = false;
    const flush = () => {
      // sort what came into view by position on the page, then reveal one by one
      queue.sort((x, y) => (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      queue.forEach((el, i) => { el.style.transitionDelay = Math.min(i, 8) * 110 + 'ms'; el.classList.add('in'); });
      queue = []; flushing = false;
    };
    const io = new IntersectionObserver(es => {
      es.forEach(e => { if (e.isIntersecting) { queue.push(e.target); io.unobserve(e.target); } });
      if (queue.length && !flushing) { flushing = true; requestAnimationFrame(flush); }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });
    document.querySelectorAll(sel).forEach(el => {
      if (el.closest('.flow-steps')) return;
      if (el.getBoundingClientRect().top < innerHeight * 0.85) return;   // already on screen: just show it
      el.classList.add('rise');
      io.observe(el);
    });
  }

  /* ---------- the flow follows the scroll: each step swaps the phone's screen ---------- */
  document.querySelectorAll('[data-flow]').forEach(flow => {
    const shots = [...flow.querySelectorAll('.flow-phone img, .flow-screens img, .flow-screens video')];
    const steps = [...flow.querySelectorAll('.flow-steps li')];
    const show = n => {
      shots.forEach((s, k) => {
        s.classList.toggle('on', k === n);
        if (s.tagName === 'VIDEO') {
          if (k === n && !reduce) { s.currentTime = 0; s.play().catch(() => {}); } else s.pause();
        }
      });
      steps.forEach((s, k) => s.classList.toggle('on', k === n));
    };
    show(0);
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) show(steps.indexOf(e.target));
    }), { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(s => io.observe(s));
  });
  /* ---------- before / after slider ---------- */
  document.querySelectorAll('[data-compare]').forEach(c => {
    const r = c.querySelector('input');
    const set = () => c.style.setProperty('--pos', r.value + '%');
    r.addEventListener('input', set); set();
  });
})();
