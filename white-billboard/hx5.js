// Hero 05 — Into the screen. The billboard plays the clips; scrolling pushes the camera into
// its screen until the film fills the view, then the clips read as chapters.
import { createClips } from './hx-media.js';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const sec = $('[data-hx5]');

if (sec) {
  const idx = $$('[data-hx-idx]', sec), now = $('[data-hx-now]', sec);
  const label = (i) => (idx[i] ? idx[i].textContent.trim().replace(/\s+/g, ' ') : '');
  const clips = createClips({
    root: $('[data-hx-media]', sec),
    durations: [9, 6, 6, 6],
    tabs: $$('[data-hx-tab]', sec),
    bars: idx,
    pauseBtn: $('[data-hx-pause]', sec),
    watch: sec,
    onChange(i) { now.textContent = label(i); },
  });
  new MutationObserver(() => requestAnimationFrame(() => { now.textContent = label(clips.index); })).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  const g = window.gsap, ST = window.ScrollTrigger;
  if (g && ST && !clips.reduced) {
    g.registerPlugin(ST);
    const sticky = $('[data-hx-sticky]', sec), rig = $('[data-hx-rig]', sec), board = $('[data-hx-board]', sec), screen = $('[data-hx-screen]', sec);
    const inside = $('[data-hx-inside]', sec);

    // Where the screen sits with no transform, relative to the sticky viewport
    let m = null;
    const measure = () => {
      const tr = rig.style.transform; rig.style.transform = 'none';
      const s = sticky.getBoundingClientRect(), r = screen.getBoundingClientRect(), rr = rig.getBoundingClientRect();
      rig.style.transform = tr;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      m = {
        ox: cx - rr.left, oy: cy - rr.top,                                   // transform origin = screen centre
        dx: s.left + s.width / 2 - cx, dy: s.top + s.height / 2 - cy,          // move the screen centre to the view centre
        k: Math.max(s.width / r.width, s.height / r.height) * 1.04,            // big enough to cover the view
      };
      rig.style.transformOrigin = `${m.ox}px ${m.oy}px`;
      return m;
    };
    measure();

    g.set(rig, { rotationX: 9, transformPerspective: 1600 });
    const tl = g.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: sec, start: 'top top', end: 'bottom bottom', scrub: 1, invalidateOnRefresh: true,
        onRefreshInit: () => { g.set(rig, { clearProps: 'x,y,scale' }); measure(); g.set(rig, { rotationX: 9, transformPerspective: 1600 }); },
        onUpdate: (self) => inside.classList.toggle('is-live', self.progress > 0.62),
      },
    });
    tl.to('[data-hx-copy]', { yPercent: -40, opacity: 0, ease: 'power1.in', duration: 0.22 }, 0)
      .to('[data-hx-under]', { opacity: 0, y: 24, duration: 0.14 }, 0)
      .to($$('[data-hx-legs]', sec), { opacity: 0, duration: 0.16 }, 0.04)
      .to(rig, { x: () => m.dx, y: () => m.dy, scale: () => m.k, rotationX: 0, ease: 'power2.inOut', duration: 0.56 }, 0.02)
      .to(board, { padding: 0, borderRadius: 0, duration: 0.2 }, 0.38)
      .to(screen, { borderRadius: 0, duration: 0.2 }, 0.38)
      .to('[data-hx-chip]', { opacity: 0, duration: 0.1 }, 0.45)
      .to('[data-hx-inshade]', { opacity: 1, duration: 0.14 }, 0.5)
      .set(inside, { visibility: 'visible' }, 0.6)
      .fromTo(inside, { opacity: 0 }, { opacity: 1, duration: 0.06 }, 0.6)
      .fromTo($$(':scope > *', inside), { y: 40, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.03, duration: 0.12, ease: 'power3.out' }, 0.6)
      .set({}, {}, 1);

    // A small tilt toward the pointer while the billboard stands on the page
    if (matchMedia('(pointer: fine)').matches) {
      const ry = g.quickTo(board, 'rotationY', { duration: 0.8, ease: 'power3' });
      const rx = g.quickTo(board, 'rotationX', { duration: 0.8, ease: 'power3' });
      g.set(board, { transformPerspective: 1400 });
      window.addEventListener('pointermove', (e) => {
        const p = tl.scrollTrigger?.progress || 0;
        const k = Math.max(0, 1 - p * 12);
        ry(((e.clientX / innerWidth) - 0.5) * 7 * k);
        rx(-((e.clientY / innerHeight) - 0.5) * 4 * k);
      }, { passive: true });
    }
  }
}
