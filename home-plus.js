// Home page upgrade: numbers count up when they come into view; the report dashboard draws its chart.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmt = (n, dec) => (dec ? n.toFixed(dec) : Math.round(n).toLocaleString('en-US'));

function countUp(el) {
  const to = parseFloat(el.dataset.count), dec = parseInt(el.dataset.dec || '0', 10), suf = el.dataset.suffix || '';
  if (reduced) { el.textContent = fmt(to, dec) + suf; return; }
  const t0 = performance.now(), dur = 1600;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 4);
    el.textContent = fmt(to * e, dec) + suf;
    if (k < 1) requestAnimationFrame(step);
  };
  el.textContent = fmt(0, dec) + suf;
  requestAnimationFrame(step);
}

const els = [...document.querySelectorAll('[data-count]')];
const boards = [...document.querySelectorAll('[data-mx-board]')];
if (!('IntersectionObserver' in window)) {
  els.forEach((el) => (el.textContent = fmt(parseFloat(el.dataset.count), parseInt(el.dataset.dec || '0', 10)) + (el.dataset.suffix || '')));
  boards.forEach((b) => b.classList.add('is-in'));
} else {
  els.forEach((el) => { if (!reduced) el.textContent = fmt(0, parseInt(el.dataset.dec || '0', 10)) + (el.dataset.suffix || ''); });
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    if (e.target.matches('[data-mx-board]')) { e.target.classList.add('is-in'); setTimeout(() => e.target.querySelectorAll('[data-count]').forEach(countUp), 250); }
    else if (!e.target.closest('[data-mx-board]')) countUp(e.target);
  }), { threshold: 0.35 });
  els.filter((el) => !el.closest('[data-mx-board]')).forEach((el) => io.observe(el));
  boards.forEach((b) => io.observe(b));
}
