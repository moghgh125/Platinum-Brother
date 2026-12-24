// Platinum Brothers — inner (menu) pages
// Same language switch, navigation, motion language and form rules as the home page, without the 3D hero.
import { AR as AR_BASE, MSG } from './i18n.js';
import { AR_PAGES } from './i18n-pages.js';

const AR = { ...AR_BASE, ...AR_PAGES };
const root = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = (test, timeout = 5000) => new Promise((res) => {
  const t0 = performance.now();
  (function check() { if (test()) return res(true); if (performance.now() - t0 > timeout) return res(false); setTimeout(check, 30); })();
});

let gsap = null, ST = null, lenis = null;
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

const pieces = (el) => $$('.split-char, .split-inner', el);
function splitText(el, text) {
  const wordsOnly = root.lang === 'ar'; // never split Arabic into letters (breaks joining)
  el.textContent = '';
  el.setAttribute('aria-label', text);
  text.split(/\s+/).forEach((w, i, all) => {
    const ws = document.createElement('span'); ws.className = 'split-word'; ws.setAttribute('aria-hidden', 'true');
    if (wordsOnly) { const s = document.createElement('span'); s.className = 'split-inner'; s.textContent = w; ws.append(s); }
    else for (const ch of w) { const s = document.createElement('span'); s.className = 'split-char'; s.textContent = ch; ws.append(s); }
    el.append(ws); if (i < all.length - 1) el.append(' ');
  });
  el.classList.add('is-split');
  if (gsap && !reduced && el.dataset.revealed !== '1') gsap.set(pieces(el), { yPercent: 115 });
}

function positionLangPill() {
  const toggle = $('[data-lang-toggle]'); const active = $('.is-active', toggle);
  if (!active) return;
  toggle.style.setProperty('--lang-x', `${active.offsetLeft - 4}px`);
  toggle.style.setProperty('--lang-w', `${active.offsetWidth}px`);
}

function applyLang(next) {
  lang = next;
  const ar = next === 'ar';
  root.lang = next; root.dir = ar ? 'rtl' : 'ltr';
  const str = (k) => (ar ? AR[k] ?? EN[k] : EN[k]);
  $$('[data-i18n]').forEach((el) => {
    const s = str(el.dataset.i18n);
    if (s == null) return;
    if (el.hasAttribute('data-split')) splitText(el, s); else el.textContent = s;
  });
  $$('[data-i18n-attr]').forEach((el) => {
    el.dataset.i18nAttr.split(',').forEach((pair) => { const [attr, key] = pair.split(':'); el.setAttribute(attr, ar ? AR[key] ?? EN_ATTR[key] : EN_ATTR[key]); });
  });
  const toggle = $('[data-lang-toggle]');
  toggle.setAttribute('aria-label', t('langLabel'));
  $$('[data-lang-opt]', toggle).forEach((o) => o.classList.toggle('is-active', o.dataset.langOpt === next));
  requestAnimationFrame(positionLangPill);
  try { localStorage.setItem('pb-lang', next); } catch {}
}

function setupLangToggle() {
  $('[data-lang-toggle]').addEventListener('click', async () => {
    const next = lang === 'en' ? 'ar' : 'en';
    const fade = $$('main, footer, .nav__links, .nav__cta');
    if (gsap && !reduced) await gsap.to(fade, { opacity: 0, duration: 0.25, ease: 'power2.in' });
    $$('[data-split]').forEach((el) => { if (el.dataset.revealed !== '1' && el.getBoundingClientRect().top < innerHeight) el.dataset.revealed = '1'; });
    applyLang(next);
    ST?.refresh();
    if (gsap && !reduced) gsap.to(fade, { opacity: 1, duration: 0.5, ease: 'power2.out', clearProps: 'opacity' });
  });
  window.addEventListener('resize', positionLangPill);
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

/* =============================================================== navigation */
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

function scrollToTarget(target) {
  if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.2 });
  else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
}

function setupNav() {
  const nav = $('[data-nav]');
  let last = window.scrollY;
  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle('is-scrolled', y > 40);
    if (!menuOpen) nav.classList.toggle('is-hidden', y > 500 && y > last + 2);
    if (y < last - 2) nav.classList.remove('is-hidden');
    last = y;
  };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  menuBtn.addEventListener('click', () => (menuOpen ? closeMenu() : openMenu()));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen) closeMenu(); });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const target = $(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    if (menuOpen) closeMenu(false);
    scrollToTarget(target);
  });
  // keep a sub-page tab row scrolled so the current page is visible (phones)
  const cur = $('.subnav [aria-current="page"]');
  if (cur) cur.parentElement.scrollLeft = cur.offsetLeft - 24;
  // fade the far edge of the tab row while more tabs are hidden off-screen
  const sn = $('.subnav');
  if (sn) {
    const edge = () => {
      const max = sn.scrollWidth - sn.clientWidth;
      sn.classList.toggle('is-scrollable', max > 4);
      sn.classList.toggle('is-end', Math.abs(sn.scrollLeft) >= max - 4);
    };
    sn.addEventListener('scroll', edge, { passive: true });
    window.addEventListener('resize', edge);
    edge();
  }
}

/* ================================================================ formats filter */
function setupFilter() {
  const bar = $('[data-filter]'); if (!bar) return;
  const items = $$('.pg-cards > li[data-channel]');
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-f]'); if (!b) return;
    $$('button', bar).forEach((x) => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', String(on)); });
    const f = b.dataset.f;
    items.forEach((li) => { li.hidden = f !== 'all' && li.dataset.channel !== f; });
    if (gsap && !reduced) gsap.fromTo(items.filter((li) => !li.hidden), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.05, ease: 'power3.out' });
    ST?.refresh();
  });
}

/* ================================================================== form */
function setupForm() {
  const form = $('[data-form]'); if (!form) return;
  const errBox = $('[data-form-errors]', form), ok = $('[data-form-success]', form), btn = $('[data-submit]', form);
  const rules = $$('[required]', form).map((el) => {
    const key = el.type === 'checkbox' ? 'consent' : el.tagName === 'SELECT' ? 'type' : el.type === 'email' ? 'email' : 'required';
    const test = el.type === 'checkbox' ? () => el.checked
      : el.type === 'email' ? () => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim())
      : el.tagName === 'SELECT' ? () => !!el.value : () => el.value.trim().length > 1;
    return { el, msg: $(`#${el.id}-msg`), test, key };
  });
  const check = (r) => {
    const valid = r.test();
    r.el.closest('.field')?.classList.toggle('is-error', !valid);
    r.el.setAttribute('aria-invalid', String(!valid));
    if (r.msg) { r.el.setAttribute('aria-describedby', r.msg.id); r.msg.textContent = valid ? '' : t(r.key); r.msg.classList.toggle('is-error', !valid); }
    return valid;
  };
  rules.forEach((r) => r.el.addEventListener(r.el.type === 'checkbox' || r.el.tagName === 'SELECT' ? 'change' : 'blur', () => { if (r.el.getAttribute('aria-invalid')) check(r); }));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const bad = rules.filter((r) => !check(r));
    if (bad.length) {
      errBox.hidden = false; errBox.innerHTML = '';
      const p = document.createElement('p'); p.textContent = t('summary')(bad.length); errBox.append(p);
      const ul = document.createElement('ul');
      bad.forEach((r) => {
        const li = document.createElement('li'); const a = document.createElement('a'); a.href = `#${r.el.id}`;
        a.textContent = (form.querySelector(`label[for="${r.el.id}"]`) || r.el.closest('label'))?.textContent.trim() || r.el.name;
        a.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); r.el.focus(); });
        li.append(a); ul.append(li);
      });
      errBox.append(ul); errBox.setAttribute('tabindex', '-1'); errBox.focus();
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

/* ================================================================ motion */
function setupSmoothScroll() {
  if (reduced || !window.Lenis || !gsap) return;
  lenis = new window.Lenis({ duration: 1.1, easing: (x) => Math.min(1, 1.001 - Math.pow(2, -10 * x)), smoothWheel: true });
  lenis.on('scroll', () => ST.update());
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

const GROUPS = '.phead__lede, .phead .tbc, .subnav, .pg-split__body, .pg-split__copy .pg-list, .pg-split__copy .pg-chips, .pg-media, .pcard, .pg-feat, .pg-step, .sheet-card, .member, .pg-stats, .gal__item, .pano, .dash, .pg-empty, .map-ph, .case-col, .pg-filter, .contact__list > div, .form, .pg-sec .tbc, .pg-cta__lede, .pg-cta__btns, .footer__top > *, .footer__bottom';

function setupMotion() {
  if (!gsap) { $$('[data-dash]').forEach((d) => d.classList.add('is-in')); return; }
  gsap.registerPlugin(ST);
  if (reduced) { $$('[data-dash]').forEach((d) => d.classList.add('is-in')); return; }

  // Page header: title rises in letter by letter, the photo opens from the brand's slanted frame
  const title = $('.phead__title');
  $$('[data-split]').forEach((el) => gsap.set(pieces(el), { yPercent: 115 }));
  if (title) {
    title.dataset.revealed = '1';
    gsap.fromTo(pieces(title), { yPercent: 115, rotate: 6 }, { yPercent: 0, rotate: 0, duration: 1.3, stagger: 0.02, ease: 'expo.out', delay: 0.15 });
  }
  gsap.from('.crumbs', { opacity: 0, y: 14, duration: 0.8, ease: 'power3.out', delay: 0.1 });
  const frame = $('.phead__frame');
  if (frame) {
    gsap.fromTo(frame, { clipPath: 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.5, ease: 'expo.inOut', delay: 0.1, clearProps: 'clipPath' });
    gsap.fromTo('[data-phead-img]', { scale: 1.25 }, { scale: 1.08, duration: 2, ease: 'expo.out', delay: 0.1 });
    gsap.to('[data-phead-img]', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.phead', start: 'top top', end: 'bottom top', scrub: true } });
  }

  // Headings further down the page
  $$('[data-split]').forEach((el) => {
    if (el === title) return;
    ST.create({ trigger: el, start: 'top 86%', once: true, onEnter: () => {
      el.dataset.revealed = '1';
      gsap.fromTo(pieces(el), { yPercent: 115, rotate: 5 }, { yPercent: 0, rotate: 0, duration: 1.2, stagger: 0.018, ease: 'expo.out' });
    } });
  });

  // Batched reveals
  gsap.set(GROUPS, { opacity: 0, y: 36 });
  ST.batch(GROUPS, { start: 'top 92%', once: true, onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, stagger: 0.07, ease: 'power3.out', overwrite: true }) });

  // Figures decode, dashboard bars grow
  $$('[data-decode]').forEach((v, i) => {
    const final = v.textContent;
    ST.create({ trigger: v, start: 'top 90%', once: true, onEnter: () => setTimeout(() => scramble(v, final, 1000), (i % 4) * 120) });
  });
  $$('[data-dash]').forEach((d) => ST.create({ trigger: d, start: 'top 78%', once: true, onEnter: () => d.classList.add('is-in') }));

  // Media frames: slow parallax inside the frame
  $$('.pg-media__frame img, .pano__img').forEach((im) => gsap.fromTo(im, { yPercent: -5, scale: 1.1 }, { yPercent: 5, scale: 1.1, ease: 'none', scrollTrigger: { trigger: im.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
}

function setupPointer() {
  if (!finePointer || !gsap || reduced) return;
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
  $$('.magnetic').forEach((el) => {
    const mx = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3' }), my = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3' });
    el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); mx((e.clientX - r.left - r.width / 2) * 0.28); my((e.clientY - r.top - r.height / 2) * 0.4); });
    el.addEventListener('pointerleave', () => gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)' }));
  });
}

/* ==================================================================== boot */
(async function boot() {
  applyLang(initialLang());
  setupLangToggle();
  setupNav();
  setupFilter();
  setupForm();
  const ok = await waitFor(() => window.gsap && window.ScrollTrigger, 5000);
  if (ok) { gsap = window.gsap; ST = window.ScrollTrigger; }
  setupMotion();
  setupSmoothScroll();
  setupPointer();
  ST?.refresh();
  document.fonts?.ready.then(() => ST?.refresh());
})();
