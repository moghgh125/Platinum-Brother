// Platinum Brothers — site behaviour
// Progressive enhancement: the page is complete without JS; this layer adds motion,
// the 3D hero, the language switch and form validation.
import { AR, MSG } from './i18n.js';

const root = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
const isMobile = () => matchMedia('(max-width: 767px)').matches;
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
  return 'en'; // English is the default; Arabic only via ?lang=ar or the toggle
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
  $$('.service, .svx-card').forEach((li) => { const cta = $('.service__cta', li); cta?.setAttribute('aria-label', `${t('enquire')} ${$('.service__title', li).textContent}`); });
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

/* ================================================== hero window (v2 · concept 03) */
// The logo's slanted screen frame (≈8°) is a window onto real screen photography.
// Intro: it opens from a thin slanted line. Scroll (desktop): it widens to full bleed
// while each chapter swaps the scene with a pixel dissolve. Mobile: scenes auto-rotate.
async function initHero() { return null; } // no WebGL runtime in this version

const hw = { p: 0, target: 0, open: 0, idx: 0, busy: false, queued: -1, raf: 0, visible: true };
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const x = clamp01((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

const SKEW = 0.1405, EDGE_DEG = Math.atan(SKEW) * 180 / Math.PI;
const WIPE = 0.22;            // half-length of each wipe, in scene units, centred on the boundary
const P0 = 0.25, P1 = 0.97;   // scroll progress: scene 1 = [0, P0) (frame opens to full bleed), scenes 2–4 share [P0, P1]

function setupHeroWindow() {
  const el = $('[data-hwin]');
  if (!el) return;
  Object.assign(hw, {
    el, slides: $$('[data-slide]', el), poly: $('[data-hwin-frame] polygon'), bits: $('[data-hwin-bits]'), note: $('[data-hwin-note]'),
    caps: $$('[data-cap]'), capsTbc: $('.hero__caps-tbc'), scan: $('[data-hwin-scan]'), segs: $$('[data-hud-segs] i'),
    content: $('.hero__content'), num: $('[data-scene-num]'), labels: $$('[data-hud-scenes] > span'), px: $('[data-hwin-px]'),
  });
  hw.imgs = hw.slides;
  hw.mq = 0;
  const m = isMobile();
  const cols = m ? 14 : 34, rows = m ? 10 : 18;
  hw.cols = cols;
  hw.px.style.setProperty('--cols', cols); hw.px.style.setProperty('--rows', rows);
  let cells = '';
  for (let k = 0; k < cols * rows; k++) { const r = Math.random(); cells += `<i${r < 0.3 ? ' class="is-c"' : r < 0.45 ? ' class="is-b"' : ''}></i>`; }
  hw.px.innerHTML = cells;
  hw.cells = $$('i', hw.px).map((c, k) => ({ el: c, cx: ((k % cols) + 0.5) / cols, cy: (Math.floor(k / cols) + 0.5) / rows, len: 1.2 + Math.random() * 2.8, o: 0 }));
  // decode every scene up front so no photo pops in half-loaded mid-wipe
  hw.slides.forEach((s) => { const img = $('img', s); img?.decode?.().catch(() => {}); });
  hw.open = (reduced || !gsap) ? 1 : 0;
  addEventListener('resize', () => renderHero(true));
  document.fonts?.ready.then(() => renderHero(true)); // copy height settles once fonts load (phones place the window under it)
  new MutationObserver(() => renderHero(true)).observe(root, { attributes: true, attributeFilter: ['dir'] });
  renderHero(true);
  if (!gsap || reduced) return;
  if (m) {
    new IntersectionObserver(([e]) => { hw.visible = e.isIntersecting; }, { threshold: 0.2 }).observe(el);
    setInterval(() => { if (hw.visible && !document.hidden && hw.open === 1 && !hw.mBusy) advanceMobile(); }, 3800);
  } else {
    ST.create({ trigger: '.hero', start: 'top top', end: 'bottom bottom', onUpdate: (self) => { hw.target = self.progress; kickHero(); } });
    if (finePointer) {
      const px = gsap.quickTo(hw.el, '--px', { duration: 1.2, ease: 'power3' }), py = gsap.quickTo(hw.el, '--py', { duration: 1.2, ease: 'power3' });
      gsap.set(hw.el, { '--px': '0px', '--py': '0px' });
      $('[data-hero]').addEventListener('pointermove', (e) => { px(`${((e.clientX / innerWidth) - 0.5) * -12}px`); py(`${((e.clientY / innerHeight) - 0.5) * -8}px`); });
    }
  }
}

function advanceMobile() {
  hw.mBusy = true;
  const n = hw.slides.length, cur = Math.round(hw.mq);
  if (cur < n - 1) {
    gsap.to(hw, { mq: cur + 1, duration: 1.6, ease: 'power2.inOut', onUpdate: () => renderHero(true), onComplete: () => { hw.mBusy = false; } });
  } else { // loop back: fade the stack away to reveal scene 1 underneath
    const top = hw.slides.slice(1);
    hw.slides[0].style.visibility = 'visible';
    gsap.to(top, { opacity: 0, duration: 1, ease: 'power2.inOut', onComplete: () => {
      hw.mq = 0; renderHero(true); gsap.set(top, { opacity: 1 }); hw.mBusy = false;
    } });
  }
}
function kickHero() { if (!hw.raf) hw.raf = requestAnimationFrame(tickHero); }
function tickHero() {
  hw.raf = 0;
  const d = hw.target - hw.p;
  hw.p = Math.abs(d) < 0.0002 ? hw.target : hw.p + d * 0.07; // heavier glide = slower, smoother scenes
  renderHero();
  if (hw.p !== hw.target) kickHero();
}

function renderHero(force) {
  if (!hw.el) return;
  const W = hw.el.clientWidth, H = hw.el.clientHeight, m = isMobile(), rtl = root.dir === 'rtl';
  const p = m ? 0 : hw.p;
  const e = smooth(0.03, 0.2, p); // rest frame → full bleed (done before the first swap)
  const mg = m ? 20 : 40;
  let mt = H * 0.58;
  if (m) { // start the window just below the copy block
    const last = hw.content.lastElementChild, top = hw.el.getBoundingClientRect().top;
    if (last) mt = Math.max(H * 0.5, last.getBoundingClientRect().bottom - top + 28);
    // short phones: grow the hero rather than slide the window over the copy
    const box = hw.el.parentElement, need = Math.ceil(mt + 220 + H * 0.05);
    if (H < need && box.style.minHeight !== `${need}px`) { box.style.minHeight = `${need}px`; requestAnimationFrame(() => renderHero(true)); }
    mt = Math.min(mt, H - 220);
  } else if (hw.el.parentElement.style.minHeight) hw.el.parentElement.style.minHeight = '';
  const rest = m ? { l: mg, t: mt, r: mg, b: H * 0.05 } : { l: W * 0.47, t: H * 0.13, r: mg, b: H * 0.1 };
  const l = lerp(rest.l, 0, e), t = lerp(rest.t, 0, e), r = lerp(rest.r, 0, e), b = lerp(rest.b, 0, e);
  const sk = (H - t - b) * SKEW * (1 - e);
  const x0 = l, x1 = W - r, xl = x0 + sk, o = hw.open;
  const mir = (pts) => (rtl ? pts.map(([x, y]) => [W - x, y]) : pts);
  const win = mir([[xl, t], [xl + (x1 - xl) * o, t], [x0 + (x1 - x0) * o, H - b], [x0, H - b]]);
  const bx = rtl ? W - x1 : x0, bw = x1 - x0, bh = H - t - b;
  const st = hw.el.style;
  st.setProperty('--bx', `${bx.toFixed(1)}px`); st.setProperty('--by', `${t.toFixed(1)}px`);
  st.setProperty('--bw', `${bw.toFixed(1)}px`); st.setProperty('--bh', `${bh.toFixed(1)}px`);
  st.clipPath = `polygon(${win.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
  const g = 14;
  const fr = mir([[xl - g * 0.6, t - g], [x1 + g, t - g], [x1 + g, H - b + g], [x0 - g * 1.4, H - b + g]]);
  hw.poly.setAttribute('points', fr.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '));
  hw.poly.parentNode.style.opacity = ((1 - e) * smooth(0.8, 1, o)).toFixed(3);
  hw.bits.style.opacity = ((1 - smooth(0.02, 0.1, p)) * smooth(0.6, 1, o)).toFixed(3);
  hw.note.style.opacity = ((1 - smooth(0.04, 0.14, p)) * o).toFixed(3);
  st.setProperty('--shade', (0.12 + 0.6 * smooth(0.1, 0.22, p)).toFixed(3));

  // ---- scene clock
  const n = hw.slides.length;
  let q = m ? hw.mq : (p < P0 ? p / P0 : 1 + ((p - P0) / (P1 - P0)) * (n - 1));
  q = Math.min(q, n - 0.0001);
  const wipeAt = (k) => (k <= 0 ? 1 : smooth(k - WIPE, k + WIPE, q));
  let active = -1, aw = 0;
  hw.slides.forEach((sl, k) => {
    const w = wipeAt(k), covered = k < n - 1 && wipeAt(k + 1) >= 1;
    const life = clamp01((q - (k - WIPE)) / (1 + 2 * WIPE));
    sl.style.visibility = (w <= 0 || covered) ? 'hidden' : 'visible';
    // slow drift across each scene's life + a settle-in zoom as it arrives (scene 1 settles with the frame opening)
    const arrive = k === 0 ? e : w;
    sl.style.setProperty('--kx', `${((0.5 - life) * (rtl ? -1.2 : 1.2)).toFixed(3)}%`);
    sl.style.setProperty('--z', (1.03 + 0.05 * (1 - arrive) + 0.012 * life).toFixed(4));
    if (k === 0 || w >= 1 || w <= 0) { sl.style.clipPath = ''; return; }
    active = k; aw = w;
    const s = bh * SKEW, X = -s + (bw + s) * w;
    const pts = [[0, 0], [X + s, 0], [X, bh], [0, bh]].map(([x, y]) => [rtl ? bw - x : x, y]);
    sl.style.clipPath = `polygon(${pts.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')})`;
  });

  // ---- wipe edge: cyan scan line + pixels breaking off the outgoing photo ahead of the edge
  const bump = active > 0 ? Math.pow(Math.sin(Math.PI * aw), 0.6) : 0;
  if (active > 0) {
    const s = bh * SKEW, X = -s + (bw + s) * aw;
    const lx = bx + (rtl ? bw - X : X);
    hw.scan.style.transform = `translate3d(${lx.toFixed(1)}px,0,0) skewX(${(rtl ? 1 : -1) * EDGE_DEG}deg)`;
    hw.scan.style.opacity = bump.toFixed(3);
    const cw = bw / hw.cols;
    for (const c of hw.cells) {
      const ex = X + s * (1 - c.cy);
      const dd = ((rtl ? 1 - c.cx : c.cx) * bw - ex) / cw;
      const v = dd >= 0 && dd < c.len ? (1 - dd / c.len) * bump : 0;
      if (Math.abs(v - c.o) > 0.015 || (v === 0 && c.o !== 0)) { c.o = v; c.el.style.opacity = v.toFixed(3); }
    }
  } else {
    hw.scan.style.opacity = '0';
    for (const c of hw.cells) if (c.o !== 0) { c.o = 0; c.el.style.opacity = '0'; }
  }

  const idx = Math.min(n - 1, Math.floor(q));
  hw.segs.forEach((sg, k) => sg.style.setProperty('--f', clamp01(q - k).toFixed(3)));
  if (idx !== hw.idx || force) {
    hw.idx = idx;
    hw.num.textContent = String(idx + 1).padStart(2, '0');
    hw.labels.forEach((sp, k) => sp.classList.toggle('is-on', k === idx));
  }
  if (m) return;

  // ---- copy: hero text leaves before the first wipe; each scene headline arrives after its wipe and leaves before the next
  const out = smooth(0.025, 0.15, p);
  hw.content.style.opacity = (1 - out).toFixed(3);
  hw.content.style.transform = `translate3d(${((rtl ? 1 : -1) * 80 * out).toFixed(1)}px,0,0)`;
  hw.content.style.visibility = out >= 1 ? 'hidden' : '';
  let want = null;
  for (const cap of hw.caps) {
    const k = +cap.dataset.cap;
    const end = k < n - 1 ? k + 1 - WIPE - 0.06 : n;
    if (q >= k + WIPE * 0.75 && q < end) want = cap;
  }
  if (want !== hw.capOn) captionTo(want);
}

function capParts(cap) {
  hw.capT ??= new Map();
  let pt = hw.capT.get(cap);
  const t = $('.hcap__t', cap);
  if (!pt || pt.t !== t || !pt.words[0]?.isConnected) {
    pt = { t, k: $('.hcap__k', cap), words: $$('.wr__in', t) };
    hw.capT.set(cap, pt);
  }
  return pt;
}
function captionTo(next) {
  if (!gsap) { hw.capOn = next; return; }
  const prev = hw.capOn; hw.capOn = next;
  const rtl = root.dir === 'rtl';
  const closed = rtl ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
  let wait = 0;
  if (prev) {
    const pp = capParts(prev);
    gsap.killTweensOf([prev, pp.k, ...pp.words]);
    gsap.timeline()
      .to(pp.words, { yPercent: -105, opacity: 0, filter: 'blur(6px)', duration: 0.7, ease: 'power3.in', stagger: 0.035 }, 0)
      .to(pp.k, { clipPath: closed, duration: 0.55, ease: 'power3.in' }, 0.1)
      .set(prev, { autoAlpha: 0 });
    wait = 0.45;
  }
  if (hw.capsTbc) gsap.to(hw.capsTbc, { opacity: next ? 1 : 0, duration: next ? 0.8 : 0.4, delay: next ? wait + 1.1 : 0, overwrite: true });
  if (!next) return;
  const np = capParts(next);
  gsap.killTweensOf([next, np.k, ...np.words]);
  gsap.set(next, { autoAlpha: 1, y: 0 });
  gsap.timeline({ delay: wait })
    .fromTo(np.k, { clipPath: closed }, { clipPath: 'inset(0 0% 0 0%)', duration: 1.1, ease: 'expo.out' }, 0)
    .fromTo(np.words, { yPercent: 110, opacity: 0, filter: 'blur(10px)' },
      { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 1.6, ease: 'expo.out', stagger: 0.11, clearProps: 'filter' }, 0.18);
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
  if (!gsap || reduced) { $$('.reveal-up').forEach((e) => e.classList.add('is-in')); hw.open = 1; renderHero(true); return; }
  title.dataset.revealed = '1';
  gsap.set(pieces(title), { rotate: 6 });
  gsap.timeline({ defaults: { ease: 'expo.out' } })
    .fromTo('.nav', { yPercent: -100 }, { yPercent: 0, duration: 1.2, clearProps: 'transform' }, 0)
    .to(hw, { open: 1, duration: 0.9, ease: 'expo.inOut', onUpdate: () => renderHero(true) }, 0.1)
    .to(pieces(title), { yPercent: 0, rotate: 0, duration: 1.3, stagger: 0.02 }, 0.35)
    .add(() => $$('.hero .reveal-up').forEach((el, i) => setTimeout(() => el.classList.add('is-in'), i * 110)), 0.7)
    .fromTo('[data-hwin-bits] i', { scale: 0 }, { scale: 1, duration: 0.6, stagger: 0.07, ease: 'back.out(2.2)' }, 0.85)
    .fromTo('.hero__hud', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 1 }, 1);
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
    const v = $('[data-decode]', s); const final = v.textContent;
    ST.create({ trigger: s, start: 'top 88%', once: true, onEnter: () => {
      setTimeout(() => scramble(v, final, 1100), i * 120);
      gsap.fromTo(s, { '--line': 0 }, { '--line': 1, duration: 1.4, delay: i * 0.12, ease: 'expo.out' });
    } });
  });

  // Batched reveals
  const groups = '.section__lede, .stat, .service, .work-card, .why__item, .step, .mx__board, .quote, .contact__list > div, .form, .section .tbc, .footer__top > *, .footer__bottom';
  gsap.set(groups, { opacity: 0, y: 36 });
  ST.batch(groups, {
    start: 'top 90%', once: true,
    onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1, stagger: 0.07, ease: 'power3.out', overwrite: true }),
  });

  // Process line + step states
  const track = $('[data-process]'); const steps = $$('.step', track);
  ST.create({ trigger: track, start: 'top 72%', end: 'bottom 55%', scrub: 0.5, onUpdate: (self) => {
    const p = self.progress; track.style.setProperty('--p', p.toFixed(3));
    steps.forEach((s, i) => {
      const at = i / steps.length;
      s.classList.toggle('is-done', p >= (i + 1) / steps.length && i < steps.length - 1);
      s.classList.toggle('is-active', p >= at && (i === steps.length - 1 || p < (i + 1) / steps.length));
    });
  } });

  // Parallax on section media placeholders
  $$('.work-card__media').forEach((m) => gsap.fromTo(m, { backgroundPosition: '0px 0px, 50% 20%' }, { backgroundPosition: '0px 60px, 50% 80%', ease: 'none', scrollTrigger: { trigger: m, start: 'top bottom', end: 'bottom top', scrub: true } }));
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
  const sections = $$('[data-section]');
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const id = e.target.id; const n = e.target.dataset.section;
      if (railNum.textContent !== n) scramble(railNum, n, 300);
      links.forEach((a) => (a.getAttribute('href') === `#${id}` ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sections.forEach((s) => io.observe(s));
  const onRail = () => {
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
  const sec = $('.services'), wrap = $('[data-svx]'), track = $('[data-svx-track]');
  if (!wrap || !track) return;
  const cards = $$('[data-svx-card]', track), imgs = cards.map((c) => $('img', c));
  const count = $('[data-svx-count]'), bar = $('[data-svx-bar]');
  let active = -1;
  const setActive = (i) => {
    if (i === active) return;
    active = i;
    cards.forEach((c, k) => c.classList.toggle('is-active', k === i));
    if (count) count.textContent = String(i + 1).padStart(2, '0');
  };
  // which card sits closest to the reading line; each photo drifts against the travel (parallax)
  const sync = (pickActive = true) => {
    const mid = innerWidth * (root.dir === 'rtl' ? 0.62 : 0.38);
    let best = 0, bd = Infinity;
    cards.forEach((c, k) => {
      const r = c.getBoundingClientRect(), cx = r.left + r.width / 2;
      const dd = Math.abs(cx - mid); if (dd < bd) { bd = dd; best = k; }
      imgs[k].style.setProperty('--par', `${(((cx / innerWidth) - 0.5) * -70).toFixed(1)}px`);
    });
    if (pickActive) setActive(best);
  };
  const pinned = gsap && !reduced && matchMedia('(min-width: 900px)').matches;
  if (!pinned) {
    track.addEventListener('scroll', () => {
      sync();
      const max = track.scrollWidth - track.clientWidth;
      if (bar) bar.style.setProperty('--p', (max > 0 ? Math.max(1 / cards.length, Math.abs(track.scrollLeft) / max) : 1).toFixed(4));
    }, { passive: true });
    sync();
    return;
  }
  sec.classList.add('is-reel');
  const dist = () => Math.max(0, track.scrollWidth - innerWidth);
  const tw = gsap.to(track, { x: () => (root.dir === 'rtl' ? 1 : -1) * dist(), ease: 'none' });
  ST.create({
    trigger: sec, start: 'top top', end: () => `+=${dist() * 1.15}`, pin: true, scrub: 0.9, animation: tw, invalidateOnRefresh: true,
    onUpdate: (self) => {
      if (bar) bar.style.setProperty('--p', Math.max(1 / cards.length, self.progress).toFixed(4));
      sync(false); setActive(Math.round(self.progress * (cards.length - 1))); // highlight follows the scroll exactly
    },
  });
  new MutationObserver(() => { gsap.set(track, { x: 0 }); ST.refresh(); }).observe(root, { attributes: true, attributeFilter: ['dir'] });
  // cards rise in as the section arrives
  gsap.from(cards, { y: 80, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08, scrollTrigger: { trigger: sec, start: 'top 70%', once: true } });
  sync(false); setActive(0);
}

function setupIntroMedia() {
  if (!gsap || reduced) return;
  const fig = $('[data-intro-media]');
  if (!fig) return;
  const frame = $('.intro__frame', fig), img = $('[data-parallax]', fig), badge = $('.intro__badge', fig);
  // v2: the image opens from the slanted logo line into the trapezoid frame
  const rtl = root.dir === 'rtl';
  const from = rtl ? 'polygon(86% 0%, 86% 0%, 100% 100%, 100% 100%)' : 'polygon(14% 0%, 14% 0%, 0% 100%, 0% 100%)';
  const to = rtl ? 'polygon(86% 0%, 0% 0%, 0% 100%, 100% 100%)' : 'polygon(14% 0%, 100% 0%, 100% 100%, 0% 100%)';
  gsap.fromTo(frame, { clipPath: from }, {
    clipPath: to, ease: 'none',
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
  window.addEventListener('pointermove', (e) => { cx(e.clientX); cy(e.clientY); }, { passive: true });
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

/* ==================================================================== boot */
(async function boot() {
  applyLang(initialLang());
  setupLangToggle();
  setupNav();
  setupForm();

  const gsapReady = waitFor(() => window.gsap && window.ScrollTrigger, 5000).then((okk) => {
    if (okk) { gsap = window.gsap; ST = window.ScrollTrigger; }
  });
  const posterImg = $('.hwin__img');
  const posterReady = posterImg.decode ? posterImg.decode().catch(() => {}) : Promise.resolve();
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  const heroReady = initHero().then((h) => { hero3d = h; });

  await gsapReady;
  setupServices();
  setupMotion();
  setupIntroMedia();
  setupWhy();
  setupHeroWindow();
  setupSmoothScroll();
  setupPointer();

  await runPreloader([gsapReady, posterReady, fontsReady, heroReady]);
  await Promise.race([heroReady, sleep(200)]);
  heroIntro();
  // Slow connection: the 3D can arrive after the preloader's time limit — bring it in when it does
  if (!hero3d) heroReady.then(() => {
    if (!hero3d) return;
    $('[data-hero-stage]').classList.add('is-3d');
    const tr = ST?.getAll().find((t) => t.trigger?.classList?.contains('hero') && !t.animation);
    if (tr) hero3d.setProgress(isMobile() ? tr.progress * 0.3 : tr.progress);
    reduced ? hero3d.skipIntro() : hero3d.playIntro();
  });
  ST?.refresh();
  document.fonts?.ready.then(() => ST?.refresh());
})();
