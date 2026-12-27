// Hero 08 — Reel columns (Figma storyboard 130:229)
//   1 Columns drift   three columns move upward, each at its own speed; only the middle clip of each plays
//   2 Hover pauses    the column under the pointer stops (sound turns on when the clip has sound)
//   3 Click opens     each clip links to its channel page
//   4 Settle          on scroll the columns stop and line up as three channel cards
// Phone: one row of reels you swipe sideways, with Indoor / Youth / Outdoor tabs.

const sec = document.querySelector('[data-hx8]');
if (sec) initReels(sec);

function initReels(sec) {
  /* ---------------------------------------------------------------- constants + helpers */
  const TILE = 434, GAP = 20, STEP = TILE + GAP, PER_SET = 3;      // Figma px
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = matchMedia('(max-width: 767px)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const isRTL = () => document.documentElement.dir === 'rtl';
  const isMouse = (ev) => ev.pointerType === 'mouse' && !phone.matches;

  const reels = sec.querySelector('[data-hx8-reels]');
  const pills = [...sec.querySelectorAll('[data-hx8-pill]')];
  const cols = [...sec.querySelectorAll('[data-hx8-col]')].map((el, i) => {
    const tiles = [...el.querySelectorAll('[data-hx8-tile]')];
    el.style.setProperty('--i', i);
    return {
      el, i, tiles,
      track: el.querySelector('[data-hx8-track]'),
      cap: el.querySelector('.hx8__cap'),
      speed: +el.dataset.speed || 12,                // Figma px per second
      y0: +el.dataset.y || 0,                       // Figma start offset
      loop: STEP * PER_SET,                         // one set of tiles
      last: tiles.length - 1,
      shift: 0, m: 0, held: false, hover: null, live: null, lock: null,
    };
  });

  /* ---------------------------------------------------------------- clip player */
  const videoOf = (tile) => tile && tile.querySelector('video');

  function wire(tile, v) {
    const s = +v.dataset.start || 0, e = +v.dataset.end || 0;
    v.addEventListener('loadedmetadata', () => { v.currentTime = s; });
    v.addEventListener('timeupdate', () => {
      if ((e && v.currentTime >= e) || v.currentTime < s - 0.5) v.currentTime = s;
      // the clip fades in only inside its own segment; the photo shows until then
      v.classList.toggle('is-ready', v.currentTime >= s - 0.1 && (!e || v.currentTime < e));
    });
    v.addEventListener('loadeddata', () => {
      const sound = v.mozHasAudio || v.webkitAudioDecodedByteCount > 0 || (v.audioTracks && v.audioTracks.length > 0);
      tile.classList.toggle('has-sound', !!sound);
    });
    v.dataset.wired = '1';
  }
  function play(tile) {
    tile.classList.add('is-live');
    const v = videoOf(tile);
    if (!v || reduced) return;
    if (!v.dataset.wired) wire(tile, v);
    if (v.preload === 'none') { v.preload = 'auto'; v.load(); }
    v.play().catch(() => {});
  }
  function stop(tile) {
    tile.classList.remove('is-live');
    const v = videoOf(tile);
    if (v) { v.pause(); v.muted = true; }
  }
  function setLive(col, tile) {
    if (col.live === tile) return;
    if (col.live) stop(col.live);
    col.live = tile || null;
    if (tile) play(tile);
  }
  function setSound(col, on) {
    const v = videoOf(col.live);
    if (!v || !col.live.classList.contains('has-sound')) return;
    const allowed = navigator.userActivation ? navigator.userActivation.hasBeenActive : false;   // browsers need a click first
    v.muted = !(on && allowed);
  }
  const pauseAll = () => cols.forEach((c) => { const v = videoOf(c.live); if (v) v.pause(); });
  const resumeAll = () => cols.forEach((c) => { const v = videoOf(c.live); if (v && !reduced) v.play().catch(() => {}); });

  /* ---------------------------------------------------------------- desktop: drift, hover, settle */
  const view = { F: 1, centre: 215, span: 1 };      // px per Figma px · card top in Figma px · scroll length
  function measure() {
    const r = reels.getBoundingClientRect();
    view.F = r.width / 780 || 1;
    view.centre = (r.height / view.F - TILE) / 2;
    view.span = Math.max(1, sec.offsetHeight - innerHeight);
    cols.forEach((c) => { c.cap.style.top = `${((view.centre + TILE + 18) * view.F).toFixed(1)}px`; });
  }

  let started = reduced, lastSettle = -1;
  function stepDesktop(dt) {
    const p = clamp(-sec.getBoundingClientRect().top / view.span);
    const settle = reduced ? 0 : smooth(clamp((p - 0.04) / 0.5));
    const repaint = settle !== lastSettle;

    cols.forEach((c) => {
      // drift speed eases down when held or settling
      const target = reduced || !started || c.held ? 0 : 1 - settle;
      c.m += (target - c.m) * (1 - Math.exp(-dt * (c.held ? 9 : 3)));
      c.shift = (c.shift + c.speed * c.m * dt) % c.loop;

      let y = c.y0 - c.shift;
      let k = clamp(Math.round((view.centre - y) / STEP), 0, c.last);     // tile nearest the middle
      if (settle > 0) {
        if (c.lock === null) c.lock = k;
        k = c.lock;
        y += (view.centre - k * STEP - y) * settle;                         // line the card up
      } else c.lock = null;

      c.track.style.transform = `translate3d(0, ${(y * view.F).toFixed(2)}px, 0)`;
      setLive(c, c.hover || c.tiles[k]);

      if (repaint) {
        c.tiles.forEach((t, i) => { t.style.opacity = settle > 0 && i !== k ? String(1 - settle) : ''; });
        const cap = clamp((settle - 0.55) / 0.45);
        c.cap.style.opacity = cap ? String(cap) : '';
        c.cap.style.transform = cap ? `translateY(${((1 - cap) * 14).toFixed(1)}px)` : '';
      }
    });
    lastSettle = settle;
  }

  cols.forEach((c) => {
    c.el.addEventListener('pointerenter', (ev) => { if (isMouse(ev)) { c.held = true; c.el.classList.add('is-held'); } });
    c.el.addEventListener('pointerleave', () => { c.held = false; c.hover = null; c.el.classList.remove('is-held'); setSound(c, false); });
    c.tiles.forEach((t) => t.addEventListener('pointerenter', (ev) => {
      if (!isMouse(ev)) return;
      c.hover = t; setLive(c, t);
      requestAnimationFrame(() => setSound(c, true));
    }));
  });
  pills.forEach((p, i) => {
    p.addEventListener('pointerenter', () => { if (!phone.matches) cols.forEach((c) => c.el.classList.toggle('is-dim', c.i !== i)); });
    p.addEventListener('pointerleave', () => cols.forEach((c) => c.el.classList.remove('is-dim')));
  });

  /* ---------------------------------------------------------------- phone: swipe row + tabs */
  const rowTiles = () => cols.flatMap((c) => c.tiles.filter((t) => !t.hasAttribute('aria-hidden')).map((t) => ({ c, t })));
  const rowEdge = () => {
    const r = reels.getBoundingClientRect(), pad = parseFloat(getComputedStyle(reels).paddingInlineStart) || 0;
    return isRTL() ? r.right - pad : r.left + pad;
  };
  const tileEdge = (t) => { const b = t.getBoundingClientRect(); return isRTL() ? b.right : b.left; };

  function syncRow() {
    const x = rowEdge();
    let best = null, d = Infinity;
    rowTiles().forEach((o) => { const dd = Math.abs(tileEdge(o.t) - x); if (dd < d) { d = dd; best = o; } });
    if (!best) return;
    cols.forEach((c) => setLive(c, c === best.c ? best.t : null));
    pills.forEach((p, i) => p.classList.toggle('is-on', i === best.c.i));
  }
  pills.forEach((p, i) => p.addEventListener('click', (ev) => {
    if (!phone.matches) return;                         // desktop: the pill opens the channel page
    ev.preventDefault();
    const first = rowTiles().filter((o) => o.c.i === i)
      .sort((a, b) => +a.t.style.getPropertyValue('--o') - +b.t.style.getPropertyValue('--o'))[0];
    if (first) reels.scrollBy({ left: tileEdge(first.t) - rowEdge(), behavior: reduced ? 'auto' : 'smooth' });
  }));
  let rowRaf = 0;
  reels.addEventListener('scroll', () => {
    if (!phone.matches) return;
    cancelAnimationFrame(rowRaf); rowRaf = requestAnimationFrame(syncRow);
  }, { passive: true });

  /* ---------------------------------------------------------------- setup + loop */
  function setMode() {
    measure();
    cols.forEach((c) => {
      c.track.style.transform = ''; c.cap.style.opacity = ''; c.cap.style.transform = '';
      c.tiles.forEach((t) => { t.style.opacity = ''; });
      c.el.classList.remove('is-dim', 'is-held');
    });
    lastSettle = -1;
    if (phone.matches) syncRow();
    else pills.forEach((p) => p.classList.remove('is-on'));
  }
  phone.addEventListener('change', setMode);
  addEventListener('resize', measure);
  new MutationObserver(() => requestAnimationFrame(() => { measure(); if (phone.matches) syncRow(); }))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['dir'] });

  // entrance: wait for the page intro, then the columns rise in and start drifting
  if (!reduced) {
    reels.classList.add('is-pre');
    let done = false;
    const go = () => {
      if (done) return; done = true;
      setTimeout(() => { reels.classList.remove('is-pre'); started = true; }, 250);
    };
    document.addEventListener('pb:hero-intro', go, { once: true });
    setTimeout(go, 2600);
  }

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; (visible ? resumeAll : pauseAll)(); }).observe(sec);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (visible && !phone.matches) stepDesktop(dt);
    requestAnimationFrame(frame);
  }
  setMode();
  requestAnimationFrame(frame);
}
