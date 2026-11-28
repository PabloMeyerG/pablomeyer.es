const ES = document.documentElement.lang === 'es';
/* Pablo Meyer — v3 shared script (home + case pages).
   Every effect is optional: without GSAP, Lenis or motion, the page is complete and static. */
{
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const root = document.documentElement;
  const yr = $('#yr'); if (yr) yr.textContent = new Date().getFullYear();

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const desktop = matchMedia('(min-width: 900px)').matches;
  const G = !!(window.gsap && window.ScrollTrigger) && !reduce;
  const endIntro = () => root.classList.remove('intro');
  if (!G) endIntro();

  /* Smooth scroll (Lenis) on desktop; native scroll on touch and with reduced motion. */
  let lenis = null;
  if (G && window.Lenis && desktop) {
    lenis = new Lenis({ lerp: .1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  /* Active section in the header (home only). */
  const navLinks = $$('.hd nav a').filter(a => a.pathname === location.pathname && a.hash);
  const sections = navLinks.map(a => document.getElementById(a.hash.slice(1))).filter(Boolean);
  if (sections.length) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) navLinks.forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + e.target.id));
    }), { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => io.observe(s));
  }

  const btn = $('.menu-btn'), menu = $('#menu');

  /* Header colour follows whatever sits under it: ink on light sections, paper on dark ones. */
  const hd = $('.hd');
  if (hd) {
    const skip = el => el.closest('.hd, .hd-logo, .menu, .skip, .curtain');
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    let raf = 0;
    const setTone = () => {
      raf = 0;
      if (menu && menu.classList.contains('open')) { hd.classList.remove('on-light'); return; }
      const y = Math.round(parseFloat(getComputedStyle(root).getPropertyValue('--hh')) / 2) || 32;
      /* sample where the menu, the middle and the button sit */
      let light = true, onImg = false;
      [180, Math.round(innerWidth / 2), innerWidth - 160].forEach(x => {
        const el = document.elementsFromPoint(x, y).find(e => !skip(e));
        const t = el && el.closest('[data-tone]');
        const img = !!el && (/^(IMG|PICTURE|VIDEO|svg)$/.test(el.tagName) || !!el.closest('figure, .frame, .poster, .plate')) && !(t && t.classList.contains('case-hero'));
        if (img) onImg = true;
        if (t && t.dataset.tone === 'dark') light = false;
      });
      /* over photos in a light section, the header gets a strip of paper behind it */
      hd.classList.toggle('on-light', light);
      /* Screen edges follow the section under the header: Safari on iPhone
         tints the status bar from the fixed header, and other browsers use
         theme-color. Without this the bar stayed beige over the dark hero. */
      root.classList.toggle('edge-dark', !light);
      if (themeMeta) themeMeta.content = light ? '#F4F2EC' : '#0B0B0B';
      hd.classList.toggle('scrolled', scrollY > innerHeight * 0.75);
      hd.classList.toggle('on-bar', light && onImg);
      hd.classList.toggle('on-img', !light && onImg);
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(setTone); };
    let settle = 0;
    const onScroll = () => { queue(); clearTimeout(settle); settle = setTimeout(queue, 180); };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll);
    addEventListener('load', queue);
    window.__setTone = queue;
    queue();
    [200, 800, 1600, 2800].forEach(t => setTimeout(queue, t)); /* settle after fonts, images and the intro */
  }

  /* Mobile menu. */
  if (btn && menu) {
    const setMenu = open => {
      btn.setAttribute('aria-expanded', String(open)); btn.textContent = open ? (ES ? 'Cerrar' : 'Close') : (ES ? 'Menú' : 'Menu');
      menu.classList.toggle('open', open); if (lenis) open ? lenis.stop() : lenis.start();
      if (open) $('a', menu).focus();
      if (window.__setTone) window.__setTone();
    };
    btn.addEventListener('click', () => setMenu(btn.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); btn.focus(); } });
  }

  /* Hidden-at-rest reveals stay few, and are finished at once when you jump from a link. */
  const reveals = [];
  const finishReveals = () => reveals.splice(0).forEach(t => { t.progress(1); if (t.scrollTrigger) t.scrollTrigger.kill(false, true); });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href*="#"]'); if (!a || a.pathname !== location.pathname) return;
    const target = a.hash.length > 1 ? document.querySelector(a.hash) : null;
    finishReveals();
    if (lenis && target) { e.preventDefault(); lenis.scrollTo(target, { duration: 1.1 }); history.replaceState(null, '', a.hash); }
  });

  /* Hero showcase (home): four pieces take turns; numbers switch, the button pauses. */
  const show = $('.hero-img[data-show]');
  if (show) {
    const slides = $$('.slide', show), nums = $$('.hero-ctrl [data-go]'), bar = $('.hero-ctrl .bar i');
    const pauseBtn = $('.hero-ctrl .pause'), capLink = $('.hero-cap a'), capTitle = $('.hero-cap b'), note = $('.hero-cap .hand');
    const DUR = 6000; let i = 0, timer = null, playing = !reduce;
    /* Slides 2-4 arrive without src (data-src / data-srcset): only the first
       one downloads with the page. Each slide is fetched before it shows,
       and the next one is fetched a turn ahead. */
    const load = s => s && s.querySelectorAll('[data-src], [data-srcset]').forEach(el => {
      if (el.dataset.srcset) { el.srcset = el.dataset.srcset; delete el.dataset.srcset; }
      if (el.dataset.src) { el.src = el.dataset.src; delete el.dataset.src; }
    });
    const loadNext = n => {
      const next = () => load(slides[(n + 1) % slides.length]);
      if (document.readyState === 'complete') next(); else addEventListener('load', next, { once: true });
    };
    const paint = n => {
      load(slides[n]); loadNext(n);
      slides.forEach((s, k) => { s.classList.toggle('was-on', k === i && k !== n); s.classList.toggle('is-on', k === n); if (k !== i && k !== n) s.classList.remove('was-on'); });
      i = n; const s = slides[n];
      capLink.href = s.dataset.href; capTitle.textContent = s.dataset.title;
      if (s.dataset.note) { note.textContent = s.dataset.note; note.hidden = false; } else note.hidden = true;
      nums.forEach((b, k) => b.setAttribute('aria-current', String(k === n)));
      if (bar) { bar.classList.remove('run'); void bar.offsetWidth; if (playing) bar.classList.add('run'); }
    };
    const tick = () => { clearTimeout(timer); if (playing) timer = setTimeout(() => { paint((i + 1) % slides.length); tick(); }, DUR); };
    const setPlay = p => { playing = p; pauseBtn.textContent = p ? (ES ? 'Pausa' : 'Pause') : (ES ? 'Reproducir' : 'Play'); pauseBtn.setAttribute('aria-pressed', String(!p)); paint(i); tick(); };
    if (bar) bar.parentElement.style.setProperty('--dur', DUR + 'ms');
    nums.forEach((b, k) => b.addEventListener('click', () => { paint(k); tick(); }));
    pauseBtn.addEventListener('click', () => setPlay(!playing));
    document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(timer); else tick(); });
    new IntersectionObserver(([e]) => { if (!e.isIntersecting) clearTimeout(timer); else tick(); }).observe(show);
    setPlay(playing);
  }

  if (G) {
    gsap.registerPlugin(ScrollTrigger);
    const hasSplit = !!window.SplitText;
    if (hasSplit) gsap.registerPlugin(SplitText);

    /* Home intro: the curtain lifts (first visit), the name rises letter by letter. */
    if ($('.hero')) {
      const intro = root.classList.contains('intro');
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      if (intro) {
        tl.from('.curtain img', { opacity: 0, scale: .8, duration: .5 })
          .to('.curtain', { yPercent: -100, duration: .9, ease: 'expo.inOut', onComplete: endIntro }, '+=.15');
      }
      tl.from('.hero-img', { scale: 1.12, duration: 1.8 }, intro ? '-=.75' : 0);
      if (hasSplit) {
        const split = SplitText.create('.hero-name .hn', { type: 'chars', mask: 'chars' });
        tl.from(split.chars, { yPercent: 110, duration: 1.1, stagger: .035, onComplete: () => split.revert() }, '<.1');
      }
      tl.from(['.hero-top > *', '.hero-cap', '.hero-ctrl'], { y: 14, opacity: 0, duration: .8, stagger: .07 }, '<.35');
      gsap.to('.hero-img', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    }

    /* Case hero: title rises, image settles and drifts. */
    if ($('.case-hero')) {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.from('.ch-img img', { scale: 1.12, duration: 1.6 });
      if (hasSplit) {
        const s = SplitText.create('.ch-title', { type: 'words', mask: 'words' });
        tl.from(s.words, { yPercent: 110, duration: 1.1, stagger: .05, onComplete: () => s.revert() }, '<.1');
      }
      tl.from('.ch-top', { opacity: 0, y: -8, duration: .6 }, '<.4');
      gsap.to('.ch-img', { yPercent: 16, ease: 'none', scrollTrigger: { trigger: '.case-hero', start: 'top top', end: 'bottom top', scrub: true } });
    }

    /* Statements: words fill with ink at reading pace. Never hidden, only greyed. */
    if (hasSplit) $$('.fill').forEach(el => {
      const dark = !!el.closest('.chap.dark');
      const words = SplitText.create(el, { type: 'words' }).words;
      gsap.fromTo(words, { color: dark ? '#4a4944' : '#C4BFB1' }, { color: dark ? '#F4F2EC' : '#0B0B0B', stagger: .1, ease: 'none',
        scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true } });
    });

    /* Titles rise from behind their rule. */
    /* desktop only: on phones titles are simply there */
    if (hasSplit && desktop) $$('.sec-h, .chap-h h2, .hs-head h2').forEach(h => {
      const s = SplitText.create(h, { type: 'lines', mask: 'lines' });
      reveals.push(gsap.from(s.lines, { yPercent: 105, duration: .9, stagger: .06, ease: 'expo.out', onComplete: () => s.revert(), scrollTrigger: { trigger: h, start: 'top 90%', once: true } }));
    });

    /* Case images are printed in from the bottom edge as they arrive. */
    $$('.reveal').forEach(el => reveals.push(gsap.fromTo(el, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } })));
    $$('.bleed img, .next img').forEach(img => gsap.fromTo(img, { yPercent: -6, scale: 1.1 }, { yPercent: 6, scale: 1.1, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));

    /* Home cases stack: each one settles back and dims as the next slides over it. */
    const cards = $$('.card');
    if (desktop) cards.forEach((card, i) => {
      const next = cards[i + 1]; if (!next) return;
      gsap.to(card, { scale: .94, '--shade': .45, ease: 'none',
        scrollTrigger: { trigger: next, start: 'top bottom', end: () => 'top ' + (64 + (i + 1) * 14) + 'px', scrub: true, invalidateOnRefresh: true } });
    });

    /* Playground (home): prints pass over the pinned title. */
    const pg = $('.pg');
    if (pg && desktop) {
      pg.classList.add('live');
      $$('.pg-item').forEach(it => {
        const off = parseFloat(it.dataset.off || 0);
        gsap.fromTo(it, { y: () => off * innerHeight }, { y: () => -(innerHeight * 1.15 + it.offsetHeight), ease: 'none',
          scrollTrigger: { trigger: pg, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true } });
      });
      gsap.fromTo('.pg-title h2', { scale: .92 }, { scale: 1.04, ease: 'none', scrollTrigger: { trigger: pg, start: 'top top', end: 'bottom bottom', scrub: true } });
    }

    /* Horizontal galleries: the row slides sideways while the section is pinned. */
    if (desktop) $$('.hs').forEach(hs => {
      const track = $('.hs-track', hs);
      hs.classList.add('live');
      const dist = () => Math.max(0, track.scrollWidth - innerWidth);
      if (dist() < 40) { hs.classList.remove('live'); return; }
      gsap.to(track, { x: () => -dist(), ease: 'none',
        scrollTrigger: { trigger: hs, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: true, invalidateOnRefresh: true, anticipatePin: 1 } });
    });

    const colo = $('.colo');
    const tlEl = $('.tl');

    addEventListener('load', () => ScrollTrigger.refresh());
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
    if (location.hash && !$('.viewer')) finishReveals();
  }

  /* Playground viewer: rail, keys and a shareable #piece in the address. */
  const viewer = $('.viewer');
  if (viewer) {
    const thumbs = $$('.thumb', viewer), piece = $('.piece', viewer), pimg = $('img', piece);
    const glow = $('.glow', viewer), gimg = $('img', glow);
    const ttl = $('.ttl', viewer), kind = $('.kind', viewer), count = $('.count', viewer);
    const pad = n => String(n).padStart(2, '0');
    let cur = -1;
    const go = (n, push = true) => {
      n = (n + thumbs.length) % thumbs.length; if (n === cur) return;
      const t = thumbs[n], first = cur < 0; cur = n;
      thumbs.forEach((b, k) => b.setAttribute('aria-current', String(k === n)));
      t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduce || first ? 'auto' : 'smooth' });
      ttl.textContent = t.dataset.title; kind.textContent = t.dataset.kind;
      count.textContent = pad(n + 1) + ' / ' + pad(thumbs.length);
      const swap = () => {
        pimg.src = t.href; pimg.alt = t.dataset.alt; gimg.src = t.href;
        const show = () => { piece.classList.remove('out'); glow.classList.remove('out'); };
        if (pimg.complete) requestAnimationFrame(show); else pimg.onload = show;
      };
      if (first || reduce) swap(); else { piece.classList.add('out'); glow.classList.add('out'); setTimeout(swap, 200); }
      if (push) history.replaceState(null, '', '#' + t.dataset.slug);
      /* Neighbours only, so the next arrow press is instant without
         downloading the whole collection up front */
      [n - 1, n + 1].forEach(k => { const im = new Image(); im.src = thumbs[(k + thumbs.length) % thumbs.length].href; });
    };
    thumbs.forEach((t, k) => t.addEventListener('click', e => { e.preventDefault(); go(k); }));
    $('.v-prev', viewer).addEventListener('click', () => go(cur - 1));
    $('.v-next', viewer).addEventListener('click', () => go(cur + 1));
    addEventListener('keydown', e => {
      if (e.target.closest('input, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
      /* Only left / right: up and down keep scrolling the page for keyboard users */
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    });
    const fromHash = () => { const k = thumbs.findIndex(t => '#' + t.dataset.slug === location.hash); go(k < 0 ? 0 : k, false); };
    addEventListener('hashchange', fromHash);
    fromHash();
  }

  /* Before / after (Coach). */
  $$('.compare').forEach(c => {
    const r = $('input', c);
    const set = () => c.style.setProperty('--x', r.value + '%');
    r.addEventListener('input', set); set();
  });

  /* Contact form (Formspree), same endpoint as the live site. */
  const form = $('#contact-form');
  if (form) {
    const okEmail = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    const fields = [['#f-name', v => v.trim().length > 0], ['#f-email', okEmail], ['#f-msg', v => v.trim().length > 0]];
    const check = () => fields.map(([s, t]) => { const el = $(s); const ok = t(el.value); el.closest('.fg').classList.toggle('bad', !ok); el.setAttribute('aria-invalid', String(!ok)); return ok ? null : el; }).filter(Boolean);
    fields.forEach(([s]) => $(s).addEventListener('input', e => { if (e.target.closest('.fg').classList.contains('bad')) check(); }));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const bad = check(); if (bad.length) { bad[0].focus(); return; }
      const b = $('.send', form), err = $('#form-err');
      b.disabled = true; err.textContent = '';
      try {
        const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error();
        form.hidden = true; const ok = $('#form-ok'); ok.hidden = false; ok.focus();
      } catch {
        err.innerHTML = (ES ? 'No se ha podido enviar. Escríbeme directamente a ' : 'It didn’t go through. Write to me directly at ') + '<a href="mailto:pablo.meyer00@gmail.com">pablo.meyer00@gmail.com</a>.';
        b.disabled = false;
      }
    });
  }
}
