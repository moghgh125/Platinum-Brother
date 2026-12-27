// Platinum Brothers — site behaviour
// Progressive enhancement: the page is complete without JS; this layer adds motion,
// the 3D hero, the language switch and form validation.
import { AR as AR_BASE, MSG } from './i18n.js';
import { AR_PAGES } from './i18n-pages.js';
const AR = { ...AR_BASE, ...AR_PAGES };

const root = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isMobile = () => matchMedia('(max-width: 767px)').matches;
// Phones, Pixels hero (Prototype 1): the billboard plays by itself under the copy — no extra scrolling
const MOBILE_AUTO = new URLSearchParams(location.search).get('hero') !== 'symbol';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = (test, timeout = 6000) => new Promise((res) => {
  const t0 = performance.now();
  (function check() { if (test()) return res(true); if (performance.now() - t0 > timeout) return res(false); setTimeout(check, 30); })();
});

let gsap = null, ST = null, lenis = null, hero3d = null;
let lang = 'en';
const t = (k) => MSG[lang][k];

/* ===================================================================== i18n */
const EN = {}; const EN_ATTR = {};
$$('[data-i18n]').forEach((el) => { EN[el.dataset.i18n] ??= el.textContent.trim(); });
$$('[data-i18n-attr]').forEach((el) => {
  el.dataset.i18nAttr.split(',').forEach((pair) => { const [attr, key] = pair.split(':'); EN_ATTR[key] = el.getAttribute(attr); });
});

function initialLang() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'ar' || q === 'en') return q;
  try { return localStorage.getItem('pb-lang') === 'ar' ? 'ar' : 'en'; } catch { return 'en'; }
}

function applyLang(next) {
  lang = next;
  const ar = next === 'ar';
  root.lang = next; root.dir = ar ? 'rtl' : 'ltr';
  const str = (k) => (ar ? AR[k] ?? EN[k] : EN[k]);
  $$('[data-i18n]').forEach((el) => {
    const s = str(el.dataset.i18n);
    if (s == null) return;
    if (el.hasAttribute('data-split')) splitText(el, s);
    else if (el.hasAttribute('data-fill')) splitFill(el, s);
    else if (el.hasAttribute('data-wordreveal')) splitWordReveal(el, s);
    else el.textContent = s;
  });
  $$('[data-i18n-attr]').forEach((el) => {
    el.dataset.i18nAttr.split(',').forEach((pair) => { const [attr, key] = pair.split(':'); el.setAttribute(attr, ar ? AR[key] ?? EN_ATTR[key] : EN_ATTR[key]); });
  });
  $$('.service').forEach((li) => { const cta = $('.service__cta', li); cta?.setAttribute('aria-label', `${t('view')} ${$('.service__title', li).textContent}`); });
  const toggle = $('[data-lang-toggle]');
  toggle.setAttribute('aria-label', t('langLabel'));
  $$('[data-lang-opt]', toggle).forEach((o) => o.classList.toggle('is-active', o.dataset.langOpt === next));
  requestAnimationFrame(positionLangPill);
  try { localStorage.setItem('pb-lang', next); } catch {}
  hero3d?.setDir(ar);
  if (fillTrigger) setupFill();
}

function positionLangPill() {
  const toggle = $('[data-lang-toggle]'); const active = $('.is-active', toggle);
  if (!active) return;
  toggle.style.setProperty('--lang-x', `${active.offsetLeft - 4}px`);
  toggle.style.setProperty('--lang-w', `${active.offsetWidth}px`);
}

/* ============================================================ text splitting */
function splitText(el, text) {
  const wordsOnly = root.lang === 'ar'; // never split Arabic into letters (breaks joining)
  el.textContent = '';
  el.setAttribute('aria-label', text);
  const words = text.split(/\s+/);
  words.forEach((w, i) => {
    const ws = document.createElement('span'); ws.className = 'split-word'; ws.setAttribute('aria-hidden', 'true');
    if (el.dataset.accent?.split('|').includes(w)) ws.classList.add('split-word--accent');
    if (el.dataset.outline?.split('|').includes(w)) ws.classList.add('split-word--outline');
    if (wordsOnly) { const s = document.createElement('span'); s.className = 'split-inner'; s.textContent = w; ws.append(s); }
    else for (const ch of w) { const s = document.createElement('span'); s.className = 'split-char'; s.textContent = ch; ws.append(s); }
    el.append(ws); if (i < words.length - 1) el.append(' ');
  });
  el.classList.add('is-split');
  if (gsap && !reduced && el.dataset.revealed !== '1') gsap.set(pieces(el), { yPercent: 115 });
}
const pieces = (el) => $$('.split-char, .split-inner', el);

function splitWordReveal(el, text) {
  el.textContent = '';
  const words = text.split(/\s+/);
  el.style.setProperty('--n', words.length);
  words.forEach((w, i) => {
    const o = document.createElement('span'); o.className = 'wr';
    const s = document.createElement('span'); s.className = 'wr__in'; s.style.setProperty('--i', i); s.textContent = w;
    o.append(s); el.append(o); if (i < words.length - 1) el.append(' ');
  });
}

function splitFill(el, text) {
  el.textContent = '';
  text.split(/\s+/).forEach((w, i, a) => { const s = document.createElement('span'); s.className = 'fill-word'; s.textContent = w; el.append(s); if (i < a.length - 1) el.append(' '); });
}

/* ================================================================== effects */
const GLYPHS = '01#/<>[]+=*%';
function scramble(el, final, dur = 650) {
  if (reduced) { el.textContent = final; return; }
  const t0 = performance.now();
  (function frame(now) {
    const k = Math.min(1, (now - t0) / dur);
    let s = '';
    for (let i = 0; i < final.length; i++) {
      const ch = final[i];
      s += i < k * final.length || ch === ' ' || ch === '[' || ch === ']' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    el.textContent = s;
    if (k < 1) requestAnimationFrame(frame); else el.textContent = final;
  })(t0);
}

/* =============================================================== preloader */
const pre = {
  el: $('[data-preloader]'), count: $('[data-preloader-count]'), bar: $('[data-preloader-bar]'),
  shown: 0, target: 0,
  set(v) { this.target = Math.max(this.target, v); },
  loop() {
    this.shown += (this.target - this.shown) * 0.12;
    const v = Math.round(this.shown * 100);
    this.count.textContent = String(v).padStart(3, '0');
    this.el.style.setProperty('--p', this.shown.toFixed(3));
    if (this.shown > 0.35) this.el.classList.add('is-px');
    if (!this.done) requestAnimationFrame(() => this.loop());
  },
};

async function runPreloader(tasks) {
  if (!pre.el) return;
  if (reduced) { pre.el.remove(); return; }
  pre.loop();
  let done = 0;
  const step = () => pre.set(++done / tasks.length);
  const all = Promise.all(tasks.map((p) => Promise.resolve(p).catch(() => {}).then(step)));
  await Promise.race([Promise.all([all, sleep(1100)]), sleep(5000)]); // never hold the page hostage
  pre.set(1);
  await waitFor(() => pre.shown > 0.985, 900);
  pre.count.textContent = '100';
  pre.done = true;
  if (gsap) {
    // Navy fade-out (no full-screen colour flash)
    await gsap.timeline()
      .to('.preloader__mark, .preloader__meta', { scale: 0.92, opacity: 0, duration: 0.45, ease: 'power2.in' })
      .to(pre.el, { opacity: 0, duration: 0.6, ease: 'power2.out' }, '-=0.1');
  }
  pre.el.remove();
}

/* ====================================== phone hero: billboard plays by itself */
// While the hero is on screen: ring → billboard (holds, its ad plays) → ring, on a loop. The copy stays put.
function mobileAutoHero() {
  const pr = { v: 0 };
  const push = () => hero3d?.setProgress(pr.v);
  const tl = gsap.timeline({ paused: true, repeat: -1 })
    .to(pr, { v: 0.6, duration: 3.4, ease: 'power1.inOut', onUpdate: push })      // burst → pixels line up into the billboard
    .to({}, { duration: 2.6 })                                                        // the billboard holds
    .to(pr, { v: 0.98, duration: 2.4, ease: 'power1.inOut', onUpdate: push })     // back into the ring
    .to({}, { duration: 2.4 })                                                        // the ring rests
    .call(() => { pr.v = 0; hero3d?.jumpTo?.(0); });
  let started = false, visible = true;
  const go = () => { if (!started || !visible || document.hidden) tl.pause(); else tl.play(); };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; go(); }, { threshold: 0.35 });
  io.observe($('.hero'));
  const onVis = () => go();
  document.addEventListener('visibilitychange', onVis);
  const t0 = setTimeout(() => { started = true; go(); }, 3600);                   // let the intro assemble first
  return () => { clearTimeout(t0); io.disconnect(); document.removeEventListener('visibilitychange', onVis); tl.kill(); hero3d?.setProgress(0); };
}

/* ============================================================== 3D hero */
async function initHero() {
  const stage = $('[data-hero-stage]'), canvas = $('[data-hero-canvas]');
  const saveData = navigator.connection && navigator.connection.saveData;
  if (reduced || saveData || !canvas) return null;
  try {
    // Hero concept: 02 Digital Pixels (default) · ?hero=symbol loads Concept 01 (chrome ring)
    const heroMod = new URLSearchParams(location.search).get('hero') === 'symbol' ? './hero3d.js' : './hero3d-pixels.js';
    const { createHero } = await import(heroMod);
    const lowPower = new URLSearchParams(location.search).has('lite') || isMobile() || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    const specs = $$('[data-spec]');
    const ctrl = await createHero({
      canvas, stage, lowPower, rtl: root.dir === 'rtl', mobileBoard: MOBILE_AUTO,
      onAnchors(pts, p, intro, w) {
        if (isMobile()) return;
        specs.forEach((el, i) => {
          const vis = Math.min(1, Math.max(0, (p - 0.05 - i * 0.025) / 0.07)) * (1 - Math.min(1, Math.max(0, (p - 0.19 - i * 0.02) / 0.07))) * intro;
          const { x, y } = pts[i];
          el.classList.toggle('spec--flip', root.dir === 'rtl' ? x > 320 : x > w - 320);
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          el.style.opacity = vis.toFixed(3);
          el.style.setProperty('--l', vis.toFixed(3));
        });
      },
    });
    stage.dataset.ready = '1';
    return ctrl;
  } catch (err) {
    console.warn('[hero] 3D unavailable, poster kept:', err);
    return null;
  }
}

/* ================================================================ motion */
function setupSmoothScroll() {
  if (reduced || !window.Lenis) return;
  lenis = new window.Lenis({ duration: 1.1, easing: (x) => Math.min(1, 1.001 - Math.pow(2, -10 * x)), smoothWheel: true });
  lenis.on('scroll', (e) => { ST.update(); hero3d?.setVelocity(e.velocity); });
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

function scrollToTarget(target) {
  if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.4 });
  else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  if (target.id !== 'top') { target.setAttribute('tabindex', '-1'); target.focus({ preventScroll: true }); }
}

function heroIntro() {
  const title = $('.hero__title');
  if (!gsap || reduced) { $$('.reveal-up').forEach((e) => e.classList.add('is-in')); hero3d?.skipIntro(); $('[data-hero-stage]')?.classList.toggle('is-3d', !!hero3d); return; }
  title.dataset.revealed = '1';
  $('[data-hero-stage]')?.classList.toggle('is-3d', !!hero3d);
  hero3d?.playIntro();
  document.dispatchEvent(new CustomEvent('pb:hero-intro'));
  const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
  ($('.hero__grid') ? tl.fromTo('.hero__grid i', { scaleY: 0 }, { scaleY: 1, duration: 1.6, stagger: 0.035, ease: 'power3.inOut' }, 0) : tl)
    .fromTo('.nav', { yPercent: -100 }, { yPercent: 0, duration: 1.2, clearProps: 'transform' }, 0.2)
    .to(pieces(title), { yPercent: 0, rotate: 0, duration: 1.4, stagger: 0.022 }, 0.3)
    .add(() => $$('#top .reveal-up').forEach((el, i) => setTimeout(() => el.classList.add('is-in'), i * 110)), 0.6);
  if ($('.hero__hud')) tl.fromTo('.hero__hud', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1 }, 1.1);
  gsap.set(pieces(title), { rotate: 6 });
}

let fillTrigger = null;
function setupFill() {
  const el = $('[data-fill]');
  if (!el || !gsap || reduced) return;
  fillTrigger?.kill();
  const words = $$('.fill-word', el);
  const tw = gsap.fromTo(words, { opacity: 0.28 }, {
    opacity: 1, ease: 'none', stagger: 0.08,
    scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 45%', scrub: 0.6 },
  });
  fillTrigger = tw.scrollTrigger;
}

function setupMotion() {
  if (!gsap) { $$('.reveal-up').forEach((e) => e.classList.add('is-in')); return; }
  gsap.registerPlugin(ST);
  if (reduced) { $$('.reveal-up').forEach((e) => e.classList.add('is-in')); return; }

  // Hide split pieces until revealed (hero included — the preloader covers it)
  $$('[data-split]').forEach((el) => gsap.set(pieces(el), { yPercent: 115 }));

  // Headings reveal (query pieces at fire-time so a language switch is safe)
  $$('[data-split]').forEach((el) => {
    if (el.classList.contains('hero__title')) return;
    ST.create({ trigger: el, start: 'top 86%', once: true, onEnter: () => {
      el.dataset.revealed = '1';
      gsap.fromTo(pieces(el), { yPercent: 115, rotate: 5 }, { yPercent: 0, rotate: 0, duration: 1.2, stagger: 0.018, ease: 'expo.out' });
    } });
  });

  // Section index labels scramble in
  $$('[data-scramble]').forEach((el) => {
    const final = el.textContent;
    ST.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => scramble(el, final) });
  });

  // Intro statement fills word by word
  setupFill();

  // Stats: decode + line draw
  $$('.stat').forEach((s, i) => {
    ST.create({ trigger: s, start: 'top 88%', once: true, onEnter: () => {
      gsap.fromTo(s, { '--line': 0 }, { '--line': 1, duration: 1.4, delay: i * 0.12, ease: 'expo.out' });
    } });
  });

  // Batched reveals
  const groups = '.section__lede, .about2__text, .about2__copy .btn, .about2__media, .stat, .channels__all, .measure__lede, .measure__chips, .measure__more, .measure__media, .case-card, .logos li, .cta2__lede, .cta2__btns, .cta2__contact, .footer__top > *, .footer__bottom';
  gsap.set(groups, { opacity: 0, y: 36 });
  ST.batch(groups, {
    start: 'clamp(top 90%)', once: true,   // clamp: rows in the last 10% of the page (footer bottom) still reveal
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, stagger: 0.07, ease: 'power3.out', overwrite: true }),
  });

  // Hero: pinned (sticky) scroll choreography — desktop/tablet only
  const mm = gsap.matchMedia();
  if ($('.hero')) mm.add('(min-width: 768px)', () => {
    const tl = gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: 1.2 } });
    const endItems = $$('[data-hero-end] > *');
    tl.to('.hero__content', { yPercent: -14, opacity: 0, ease: 'power1.in', duration: 0.2 }, 0)
      .to('.hud__formats', { opacity: 0, duration: 0.15 }, 0.05)
      // 02 — billboard: words rise in one by one, hold, then leave
      .set('[data-chapter]', { autoAlpha: 1 }, 0.38)
      .fromTo('[data-chapter]', { '--reveal': 0 }, { '--reveal': 1, duration: 0.12, ease: 'none' }, 0.38)
      .fromTo('[data-chapter] .hero__step', { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.06 }, 0.38)
      .to('[data-chapter]', { autoAlpha: 0, yPercent: -18, duration: 0.07, ease: 'power2.in' }, 0.68)
      // 03 — ring closes: brand lock-up with the wordmark, line, formats and the call to action
      .set('[data-hero-end]', { autoAlpha: 1 }, 0.79)
      .fromTo(endItems, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.07, stagger: 0.018, ease: 'power3.out' }, 0.79)
      .to('.hero__grid', { opacity: 0.35, duration: 0.4 }, 0.3)
      .set({}, {}, 1);
    const count = $('[data-hero-progress]');
    const trig = ST.create({ trigger: '.hero', start: 'top top', end: 'bottom bottom', onUpdate: (self) => {
      hero3d?.setProgress(self.progress);
      count.textContent = String(Math.round(self.progress * 100)).padStart(3, '0');
    } });
    return () => trig.kill();
  });
  if ($('.hero')) mm.add('(max-width: 767px)', () => {
    if (MOBILE_AUTO) return mobileAutoHero();
    const trig = ST.create({ trigger: '.hero', start: 'top top', end: 'bottom top', onUpdate: (self) => hero3d?.setProgress(self.progress * 0.3) });
    gsap.to('.hero__content', { yPercent: -10, opacity: 0.2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    return () => trig.kill();
  });

  // Process line + step states
  const track = $('[data-process]'); const steps = track ? $$('.step', track) : [];
  if (track) ST.create({ trigger: track, start: 'top 72%', end: 'bottom 55%', scrub: 0.5, onUpdate: (self) => {
    const p = self.progress; track.style.setProperty('--p', p.toFixed(3));
    steps.forEach((s, i) => {
      const at = i / steps.length;
      s.classList.toggle('is-done', p >= (i + 1) / steps.length && i < steps.length - 1);
      s.classList.toggle('is-active', p >= at && (i === steps.length - 1 || p < (i + 1) / steps.length));
    });
  } });

  // Parallax on section media placeholders
  $$('.panel__word').forEach((w) => gsap.fromTo(w, { '--track': '0.06em' }, { '--track': '-0.055em', ease: 'none', scrollTrigger: { trigger: w, start: 'top 95%', end: 'top 50%', scrub: 0.6 } }));
  $$('.panel__media img').forEach((im) => gsap.fromTo(im, { yPercent: -4 }, { yPercent: 4, ease: 'none', scrollTrigger: { trigger: im.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
  $$('.panel__copy').forEach((c) => gsap.fromTo(c, { y: 50 }, { y: -50, ease: 'none', scrollTrigger: { trigger: c.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
  $$('.about2__media img').forEach((im) => gsap.fromTo(im, { yPercent: -4, scale: 1.08 }, { yPercent: 4, scale: 1.08, ease: 'none', scrollTrigger: { trigger: im.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
}

/* ============================================================ navigation */
function setupNav() {
  const nav = $('[data-nav]');
  let last = window.scrollY;
  const links = $$('.nav__links a');
  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-scrolled', y > 80);
    if (!menuOpen) nav.classList.toggle('is-hidden', y > 700 && y > last + 2);
    if (y < last - 2) nav.classList.remove('is-hidden');
    last = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Active section + progress rail
  const rail = $('[data-rail]'), railNum = $('[data-rail-num]'), railFill = $('[data-rail-fill]');
  const hasRail = !!(rail && railNum && railFill);
  const sections = $$('[data-section]');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const id = e.target.id; const n = e.target.dataset.section;
      if (hasRail && railNum.textContent !== n) scramble(railNum, n, 300);
      links.forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => io.observe(s));
  const onRail = () => {
    if (!hasRail) return;
    const max = document.documentElement.scrollHeight - innerHeight;
    railFill.parentElement.style.setProperty('--p', (window.scrollY / Math.max(1, max)).toFixed(3));
    rail.classList.toggle('is-visible', window.scrollY > innerHeight * 0.9);
  };
  window.addEventListener('scroll', onRail, { passive: true }); onRail();

  // Anchor links
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const target = $(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    if (menuOpen) closeMenu(false);
    const pre = a.dataset.prefill;
    if (pre) { const sel = $('#f-type'); sel.value = pre; sel.dispatchEvent(new Event('change')); }
    scrollToTarget(target);
  });
}

let menuOpen = false;
const menu = $('[data-menu]'), menuBtn = $('[data-menu-toggle]');
function openMenu() {
  menuOpen = true; menu.hidden = false; menuBtn.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => requestAnimationFrame(() => menu.classList.add('is-open')));
  lenis?.stop(); document.body.style.overflow = 'hidden';
  $('main').inert = true; $('footer').inert = true;
  setTimeout(() => $('a', menu)?.focus(), 200);
}
function closeMenu(focus = true) {
  menuOpen = false; menu.classList.remove('is-open'); menuBtn.setAttribute('aria-expanded', 'false');
  lenis?.start(); document.body.style.overflow = '';
  $('main').inert = false; $('footer').inert = false;
  setTimeout(() => { if (!menuOpen) menu.hidden = true; }, 700);
  if (focus) menuBtn.focus();
}
menuBtn.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) closeMenu(); });

/* ============================================================== services */
function setupServices() {
  const items = $$('.service');
  const stage = $('[data-svc-stage]');
  const imgs = stage ? $$('.svc-stage__img', stage) : [];
  const label = $('[data-svc-label]'), count = $('[data-svc-count]'), bar = $('[data-svc-bar]');
  let current = 0;
  const activate = (i) => {
    if (i === current || !items[i]) return;
    items.forEach((li, k) => li.classList.toggle('is-active', k === i));
    imgs.forEach((im, k) => { im.classList.toggle('is-prev', k === current); im.classList.toggle('is-active', k === i); });
    current = i;
    if (count) count.textContent = String(i + 1).padStart(2, '0');
    if (bar) bar.style.setProperty('--p', ((i + 1) / items.length).toFixed(4));
    if (label) { const txt = imgs[i]?.dataset.label || ''; reduced ? (label.textContent = txt) : scramble(label, txt, 500); }
  };
  if (bar) bar.style.setProperty('--p', (1 / items.length).toFixed(4));
  items.forEach((li, i) => {
    li.addEventListener('pointerenter', () => finePointer && activate(i));
    li.addEventListener('focusin', () => activate(i));
  });
  // Scroll-driven: the row crossing the middle of the viewport becomes active
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) activate(Number(e.target.dataset.svc)); });
  }, { rootMargin: '-48% 0px -48% 0px', threshold: 0 });
  items.forEach((li) => io.observe(li));

  // Stage: gentle pointer tilt
  if (!stage || !finePointer || !gsap || reduced) return;
  const frame = $('.svc-stage__frame', stage);
  frame.addEventListener('pointermove', (e) => {
    const r = frame.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
    gsap.to(frame, { rotateY: dx * 6, rotateX: -dy * 6, transformPerspective: 1200, duration: 0.8, ease: 'power3.out' });
  });
  frame.addEventListener('pointerleave', () => gsap.to(frame, { rotateY: 0, rotateX: 0, duration: 1, ease: 'power3.out' }));
}

function setupIntroMedia() {
  if (!gsap || reduced) return;
  const fig = $('[data-intro-media]');
  if (!fig) return;
  const frame = $('.intro__frame', fig), img = $('[data-parallax]', fig), badge = $('.intro__badge', fig);
  gsap.fromTo(frame, { clipPath: 'inset(18% 12% 18% 12% round 16px)' }, {
    clipPath: 'inset(0% 0% 0% 0% round 16px)', ease: 'none',
    scrollTrigger: { trigger: fig, start: 'top 92%', end: 'top 35%', scrub: 0.8 },
  });
  gsap.fromTo(img, { yPercent: -6, scale: 1.12 }, { yPercent: 6, scale: 1, ease: 'none', scrollTrigger: { trigger: fig, start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from(badge, { x: -30, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: fig, start: 'top 60%', once: true } });
  gsap.from($$('.pillar'), { y: 40, opacity: 0, duration: 1, stagger: 0.12, ease: 'expo.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '.pillars', start: 'top 85%', once: true } });
}

function setupWhy() {
  const root = $('[data-why]');
  if (!root) return;
  // 01 heatmap cells: busier in the morning and evening peaks
  const heat = $('[data-heat]', root);
  if (heat) {
    const frag = document.createDocumentFragment();
    for (let r = 0; r < 7; r++) for (let c = 0; c < 24; c++) {
      const peak = Math.exp(-((c - 8) ** 2) / 8) * 0.8 + Math.exp(-((c - 19) ** 2) / 6) + Math.exp(-((c - 13) ** 2) / 10) * 0.45;
      const weekend = r >= 5 ? 0.75 : 1;
      const o = Math.min(0.95, 0.06 + peak * weekend * (0.55 + Math.random() * 0.45));
      const i = document.createElement('i');
      i.style.setProperty('--o', o.toFixed(2)); i.style.setProperty('--d', (-Math.random() * 4.8).toFixed(2) + 's');
      frag.append(i);
    }
    heat.append(frag);
  }
  // 02 one frame cycling through screen ratios
  const frame = $('[data-fmt-frame]', root), chips = $$('[data-fmt-chips] span', root);
  const sizes = [[210, 118], [70, 124], [116, 116], [226, 75]];
  let k = 0, timer = null;
  const step = () => {
    k = (k + 1) % sizes.length;
    frame.style.setProperty('--w', sizes[k][0] + 'px'); frame.style.setProperty('--h', sizes[k][1] + 'px');
    chips.forEach((c, i) => c.classList.toggle('is-on', i === k));
  };
  // 04 chart draws in when it enters the viewport
  const rep = $('.why-rep', root);
  if (reduced) { rep?.classList.add('why-rep--static'); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.target === rep && e.isIntersecting) rep.classList.add('is-in');
    if (e.target === frame) { clearInterval(timer); timer = e.isIntersecting ? setInterval(step, 1800) : null; }
  }), { threshold: 0.4 });
  if (rep) io.observe(rep);
  if (frame) io.observe(frame);
  // spotlight follows the cursor
  if (finePointer) $$('[data-spot]', root).forEach((card) => card.addEventListener('pointermove', (e) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--mx', (e.clientX - r.left) + 'px'); card.style.setProperty('--my', (e.clientY - r.top) + 'px');
  }));
}

/* ============================================================ pointer FX */
function setupPointer() {
  if (!finePointer || !gsap || reduced) return;
  // Cursor
  const cur = $('.cursor'), lab = $('[data-cursor-label]');
  const cx = gsap.quickTo(cur, 'x', { duration: 0.35, ease: 'power3' }), cy = gsap.quickTo(cur, 'y', { duration: 0.35, ease: 'power3' });
  cur.classList.add('is-hidden');
  window.addEventListener('pointermove', (e) => { cur.classList.remove('is-hidden'); cx(e.clientX); cy(e.clientY); }, { passive: true });
  document.addEventListener('pointerleave', () => cur.classList.add('is-hidden'));
  document.addEventListener('pointerenter', () => cur.classList.remove('is-hidden'));
  document.addEventListener('pointerover', (e) => {
    const lbl = e.target.closest('[data-cursor]');
    const link = e.target.closest('a, button, label, input, select, textarea');
    cur.classList.toggle('is-label', !!lbl);
    cur.classList.toggle('is-link', !lbl && !!link);
    if (lbl) lab.textContent = t('view');
  });

  // Magnetic buttons
  $$('.magnetic').forEach((el) => {
    const mx = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' }), my = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      mx((e.clientX - r.left - r.width / 2) * 0.28); my((e.clientY - r.top - r.height / 2) * 0.4);
    });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' }));
  });

  // Work card tilt
  $$('.work-card').forEach((card) => {
    const media = $('.work-card__media', card);
    card.addEventListener('pointermove', (e) => {
      const r = media.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(media, { rotateY: x * 9, rotateX: -y * 7, duration: 0.6, ease: 'power3.out', transformPerspective: 1200 });
    });
    card.addEventListener('pointerleave', () => gsap.to(media, { rotateY: 0, rotateX: 0, duration: 0.9, ease: 'power3.out' }));
  });
}

/* ================================================================== form */
function setupForm() {
  const form = $('[data-form]'); if (!form) return;
  const errBox = $('[data-form-errors]'), ok = $('[data-form-success]'), btn = $('[data-submit]');
  const rules = [
    { el: $('#f-name'), msg: $('#f-name-msg'), test: (v) => v.trim().length > 1, key: 'required' },
    { el: $('#f-email'), msg: $('#f-email-msg'), test: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), key: 'email' },
    { el: $('#f-type'), msg: $('#f-type-msg'), test: (v) => !!v, key: 'type' },
    { el: $('#f-consent'), msg: $('#f-consent-msg'), test: (_, el) => el.checked, key: 'consent' },
  ];
  const check = (r) => {
    const valid = r.test(r.el.value, r.el);
    const field = r.el.closest('.field');
    field?.classList.toggle('is-error', !valid);
    r.el.setAttribute('aria-invalid', String(!valid));
    r.el.setAttribute('aria-describedby', r.msg.id);
    r.msg.textContent = valid ? '' : t(r.key);
    r.msg.classList.toggle('is-error', !valid);
    return valid;
  };
  rules.forEach((r) => r.el.addEventListener(r.el.type === 'checkbox' || r.el.tagName === 'SELECT' ? 'change' : 'blur', () => { if (r.el.getAttribute('aria-invalid')) check(r); }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bad = rules.filter((r) => !check(r));
    if (bad.length) {
      errBox.hidden = false;
      errBox.innerHTML = '';
      const p = document.createElement('p'); p.textContent = t('summary')(bad.length); errBox.append(p);
      const ul = document.createElement('ul');
      bad.forEach((r) => { const li = document.createElement('li'); const a = document.createElement('a'); a.href = `#${r.el.id}`; a.textContent = (form.querySelector(`label[for="${r.el.id}"]`) || r.el.closest('label'))?.textContent.trim() || r.el.name; a.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); r.el.focus(); }); li.append(a); ul.append(li); });
      errBox.append(ul);
      errBox.setAttribute('tabindex', '-1'); errBox.focus();
      if (gsap && !reduced) gsap.fromTo(form, { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' });
      return;
    }
    errBox.hidden = true;
    const label = $('span', btn); const orig = label.textContent;
    btn.setAttribute('aria-busy', 'true'); btn.disabled = true; label.textContent = t('sending');
    await sleep(900); // No destination is connected yet (TBC) — nothing is sent anywhere.
    btn.removeAttribute('aria-busy'); btn.disabled = false; label.textContent = orig;
    form.reset();
    rules.forEach((r) => { r.el.removeAttribute('aria-invalid'); r.el.closest('.field')?.classList.remove('is-error'); });
    ok.hidden = false; ok.focus();
    if (gsap && !reduced) gsap.fromTo(ok, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' });
  });
}

/* ========================================================= language toggle */
function setupLangToggle() {
  $('[data-lang-toggle]').addEventListener('click', async () => {
    const next = lang === 'en' ? 'ar' : 'en';
    const fade = $$('main, footer, .nav__links, .nav__cta');
    if (gsap && !reduced) await gsap.to(fade, { opacity: 0, duration: 0.25, ease: 'power2.in' });
    // keep already-revealed headings visible
    $$('[data-split]').forEach((el) => { if (el.dataset.revealed !== '1' && el.getBoundingClientRect().top < innerHeight) el.dataset.revealed = '1'; });
    applyLang(next);
    ST?.refresh();
    if (gsap && !reduced) gsap.to(fade, { opacity: 1, duration: 0.5, ease: 'power2.out', clearProps: 'opacity' });
  });
  window.addEventListener('resize', positionLangPill);
}

/* ------------------------------------------- Our channels: panel entrances */
// Each panel plays once: the photo rises out of a mask while it zooms back, a soft light sweeps the
// screen, the small label line grows, the sentence settles and the format rows draw in one by one.
function setupChannels() {
  const panels = $$('.channels .panel');
  if (!panels.length || !gsap || !ST || reduced) return;
  panels.forEach((p) => {
    const media = $('.panel__media', p), img = $('img', media);
    const kind = $('.panel__kind', p), lede = $('.panel__lede', p), label = $('.panel__label', p);
    const rows = $$('.panel__formats li', p), link = $('.panel__link', p);
    const r = () => getComputedStyle(media).borderTopLeftRadius;
    gsap.set(media, { clipPath: `inset(100% 0% 0% 0% round ${r()})` });
    gsap.set(img, { scale: 1.32 });
    gsap.set([kind, lede, label, link], { autoAlpha: 0, y: 18 });
    gsap.set(kind, { '--kw': '0px' });
    gsap.set(rows, { clipPath: 'inset(0% 100% 0% 0%)' });
    ST.create({ trigger: p, start: 'top 78%', once: true, onEnter: () => {
      const rtl = root.dir === 'rtl';
      gsap.set(rows, { clipPath: rtl ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)' });
      gsap.timeline({ defaults: { ease: 'expo.out' } })
        .to(media, { clipPath: `inset(0% 0% 0% 0% round ${r()})`, duration: 1.5 }, 0)
        .to(img, { scale: 1.1, duration: 2.2 }, 0)
        .fromTo(media, { '--sheen': '-130%' }, { '--sheen': '130%', duration: 1.8, ease: 'power2.inOut' }, 0.7)
        .to(kind, { autoAlpha: 1, y: 0, duration: 1 }, 0.15)
        .to(kind, { '--kw': '28px', duration: 1.2 }, 0.3)
        .to(lede, { autoAlpha: 1, y: 0, duration: 1.2 }, 0.45)
        .to(label, { autoAlpha: 1, y: 0, duration: 1 }, 0.6)
        .to(rows, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.1, stagger: 0.09, ease: 'power3.out' }, 0.7)
        .to(link, { autoAlpha: 1, y: 0, duration: 1 }, 0.95 + rows.length * 0.09);
    } });
  });
}

/* ==================================================================== boot */
(async function boot() {
  applyLang(initialLang());
  setupLangToggle();
  setupNav();
  setupForm();

  const gsapReady = waitFor(() => window.gsap && window.ScrollTrigger, 5000).then((okk) => {
    if (okk) { gsap = window.gsap; ST = window.ScrollTrigger; }
  });
  const posterImg = $('.hero__poster img') || $('[data-hx-poster]');
  const posterReady = posterImg?.decode ? posterImg.decode().catch(() => {}) : Promise.resolve();
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  const heroReady = initHero().then((h) => { hero3d = h; });

  await gsapReady;
  setupServices();
  setupMotion();
  setupChannels();
  setupIntroMedia();
  setupWhy();
  setupSmoothScroll();

  await runPreloader([gsapReady, posterReady, fontsReady, heroReady]);
  await Promise.race([heroReady, sleep(200)]);
  heroIntro();
  // Slow connection: the 3D can arrive after the preloader's time limit — bring it in when it does
  if (!hero3d) heroReady.then(() => {
    if (!hero3d) return;
    $('[data-hero-stage]')?.classList.add('is-3d');
    const tr = ST?.getAll().find((t) => t.trigger?.classList?.contains('hero') && !t.animation);
    if (tr && !(isMobile() && MOBILE_AUTO)) hero3d.setProgress(isMobile() ? tr.progress * 0.3 : tr.progress);
    reduced ? hero3d.skipIntro() : hero3d.playIntro();
  });
  ST?.refresh();
  document.fonts?.ready.then(() => ST?.refresh());
})();
