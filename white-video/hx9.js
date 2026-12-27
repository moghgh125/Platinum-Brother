// Hero 09 — Full-screen video. Clips change by themselves; on scroll the film shrinks
// into a card while the white page slides over it.
import { createClips } from './hx-media.js';

const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
const sec = $('[data-hx9]');

if (sec) {
  document.body.classList.add('hx9-page');
  const idx = $$('[data-hx-idx]', sec), now = $('[data-hx-now]', sec);
  const label = (i) => (idx[i] ? idx[i].textContent.trim().replace(/\s+/g, ' ') : '');
  const clips = createClips({
    root: $('[data-hx-media]', sec),
    durations: [30, 7, 7],          // the whole film (its safe 30 s), then Indoor, then Outdoor
    tabs: $$('[data-hx-tab]', sec),
    timeEl: $('[data-hx-time]', sec),
    barEl: $('[data-hx-bar]', sec),
    pauseBtn: $('[data-hx-pause]', sec),
    watch: sec,
    onChange(i) { now.textContent = label(i); },
  });

  // Headline: always break after the second word ("Every pixel," / "placed with purpose.")
  const title = $('.hx9__title', sec);
  const brk = () => { const w = $$('.split-word', title); if (w.length > 2 && !$('br', title)) w[1].after(document.createElement('br')); };
  new MutationObserver(brk).observe(title, { childList: true });
  brk();
  // Language switch: refresh the "now playing" label
  new MutationObserver(() => requestAnimationFrame(() => { now.textContent = label(clips.index); })).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // Scroll: the film stays behind (slow parallax, gentle zoom-out) while the white sheet rises over it
  const g = window.gsap, ST = window.ScrollTrigger;
  if (g && ST && !clips.reduced) {
    g.registerPlugin(ST);
    g.timeline({ scrollTrigger: { trigger: sec, start: 'top top', end: 'bottom top', scrub: 0.6 } })
      .to('[data-hx-frame]', { yPercent: 38, ease: 'none' }, 0)
      .fromTo('[data-hx-media]', { scale: 1.06 }, { scale: 1, ease: 'none' }, 0)
      .to('[data-hx-copy]', { yPercent: -26, opacity: 0, ease: 'power1.in', duration: 0.7 }, 0)
      .to('[data-hx-fade]', { opacity: 0, ease: 'power1.in', duration: 0.5 }, 0);
  }
}
