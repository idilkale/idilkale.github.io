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
    // items in a sideways-scrolling row can sit outside the visible part of the row, where the
    // observer never sees them: they come in with the row instead of on their own
    const inRow = el => {
      for (let x = el.parentElement; x && x !== document.body; x = x.parentElement) {
        const o = getComputedStyle(x).overflowX;
        if (o === 'auto' || o === 'scroll') return true;
      }
      return false;
    };
    // and if a row only becomes scrollable later (a resize), scrolling it shows everything in it
    document.addEventListener('scroll', e => {
      const t = e.target;
      if (t !== document && t.querySelectorAll) t.querySelectorAll('.rise:not(.in)').forEach(el => { el.style.transitionDelay = '0ms'; el.classList.add('in'); });
    }, { capture: true, passive: true });
    document.querySelectorAll(sel).forEach(el => {
      if (el.closest('.flow-steps')) return;
      if (inRow(el)) return;
      if (el.getBoundingClientRect().top < innerHeight * 0.85) return;   // already on screen: just show it
      el.classList.add('rise');
      io.observe(el);
    });
  }

  /* ---------- the flow follows the scroll: each step swaps the phone's screen ---------- */
  document.querySelectorAll('[data-flow]').forEach(flow => {
    const shots = [...flow.querySelectorAll('.flow-phone img, .flow-screens img, .flow-screens video')];
    const steps = [...flow.querySelectorAll('.flow-steps li')];
    const stickEl = flow.querySelector('.flow-stick');
    const pinned = () => !stickEl || getComputedStyle(stickEl).display !== 'none';
    // videos wait (preload="none", poster showing) until the flow is close; then the current
    // clip and the one after it load, so each is ready by the time its step arrives
    const warm = v => { if (v && v.tagName === 'VIDEO' && v.preload !== 'auto') { v.preload = 'auto'; v.load(); } };
    let near = false, cur = 0;
    const show = n => {
      cur = n;
      shots.forEach((s, k) => {
        s.classList.toggle('on', k === n);
        if (s.tagName === 'VIDEO') {
          if (k === n && near && pinned() && !reduce) { warm(s); s.currentTime = 0; s.play().catch(() => {}); } else s.pause();
        }
      });
      if (near && pinned()) warm(shots[n + 1]);
      steps.forEach((s, k) => s.classList.toggle('on', k === n));
    };
    show(0);
    new IntersectionObserver(es => es.forEach(e => {
      near = e.isIntersecting;
      if (near && pinned()) { warm(shots[0]); show(cur); } else if (!near) shots.forEach(s => s.tagName === 'VIDEO' && s.pause());
    }), { rootMargin: '900px 0px' }).observe(flow);
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) show(steps.indexOf(e.target));
    }), { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(s => io.observe(s));

    /* phones: no pinned screen sliding over the text; each step carries its own screen
       above its words (CSS shows these only on small screens) */
    const stick = flow.querySelector('.flow-stick');
    if (stick) steps.forEach((li, k) => {
      const copy = stick.cloneNode(true);
      copy.className = 'flow-inline';
      const own = [...copy.querySelectorAll('.flow-phone img, .flow-screens img, .flow-screens video')];
      own.forEach((s, j) => { if (j === k) s.classList.add('on'); else s.remove(); });
      const v = copy.querySelector('video');
      if (v) {
        v.removeAttribute('autoplay'); v.muted = true; v.preload = 'none';
        const shown = () => getComputedStyle(copy).display !== 'none';
        // start loading a screen or so before it arrives
        new IntersectionObserver(es => es.forEach(e => {
          if (e.isIntersecting && shown()) warm(v);
        }), { rootMargin: '700px 0px' }).observe(v);
        // play only while on screen
        new IntersectionObserver(es => es.forEach(e => {
          if (e.isIntersecting && !reduce && shown()) v.play().catch(() => {}); else v.pause();
        }), { threshold: 0.4 }).observe(v);
      }
      li.prepend(copy);
    });
  });
  /* ---------- brochure: arrows, keys and swipes turn the pages ---------- */
  document.querySelectorAll('[data-book]').forEach(book => {
    const track = book.querySelector('.book-track');
    const prev = book.querySelector('.book-prev'), next = book.querySelector('.book-next'), count = book.querySelector('.book-count');
    // what a "page turn" is depends on the layout: a spread on wide screens, a page on phones
    const stops = () => [...track.querySelectorAll('.book-spread')].flatMap(sp => getComputedStyle(sp).display === 'contents' ? [...sp.children] : [sp]);
    const at = () => { const st = stops(), x = track.scrollLeft + track.clientWidth / 2; let k = 0; st.forEach((e, i) => { if (e.offsetLeft <= x) k = i; }); return [k, st]; };
    const sync = () => {
      const [k, st] = at();
      const spreadish = st[0] && st[0].classList.contains('book-spread');
      count.textContent = spreadish ? `${k + 1} / ${st.length}` : `Page ${k + 1} / ${st.length}`;
      prev.disabled = k === 0; next.disabled = k === st.length - 1;
    };
    const go = d => { const [k, st] = at(); const t = st[Math.max(0, Math.min(st.length - 1, k + d))]; track.scrollTo({ left: t.offsetLeft - (track.clientWidth - t.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' }); };
    prev.addEventListener('click', () => go(-1)); next.addEventListener('click', () => go(1));
    track.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } });
    let raf; track.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(sync); }, { passive: true });
    addEventListener('resize', sync); sync();
  });
  /* ---------- tabs that switch which feed the phone shows ---------- */
  document.querySelectorAll('[data-paths]').forEach(box => {
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const pick = (t, focus) => {
      tabs.forEach(x => {
        const on = x === t;
        x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(x.getAttribute('aria-controls'));
        panel.hidden = !on;
        if (on) { const ph = panel.querySelector('.path-phone'); if (ph) ph.scrollTop = 0; }
      });
      if (focus) t.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => pick(t));
      t.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); pick(tabs[(i + d + tabs.length) % tabs.length], true); }
      });
    });
    pick(tabs[0]);
  });
  /* ---------- before / after slider ---------- */
  document.querySelectorAll('[data-compare]').forEach(c => {
    const r = c.querySelector('input');
    const set = () => c.style.setProperty('--pos', r.value + '%');
    r.addEventListener('input', set); set();
  });
})();
