// Platinum Brothers — hero clip player (shared by the Hero 09 and Hero 05 versions)
// Plays the layers inside `root` one after another: the film (a <video>), then photo clips
// (<img>, slow zoom in CSS). Tabs show progress; it pauses off-screen, in a hidden tab,
// and never autoplays when the visitor asked for reduced motion.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createClips({ root, durations = [], tabs = [], bars = [], timeEl = null, barEl = null, pauseBtn = null, watch = root, onChange = () => {} }) {
  const layers = [...root.querySelectorAll('[data-clip]')];
  const video = root.querySelector('video');
  const D = layers.map((_, k) => durations[k] || 7);
  layers.forEach((l, k) => l.style.setProperty('--d', `${D[k] + 1.2}s`));
  let i = 0, t = 0, playing = !reduced, visible = true, last = performance.now();
  const fmt = (s) => `0:${String(Math.min(59, Math.floor(s))).padStart(2, '0')}`;
  const live = () => playing && visible && !document.hidden;
  // Only play the film between data-start and data-end (seconds): keeps a placeholder film's
  // own statistics and logo end card off the page.
  const vStart = video ? parseFloat(video.dataset.start || '0') : 0;
  const vEnd = video ? parseFloat(video.dataset.end || '0') : 0;
  const keepInRange = () => { if (video && vEnd && (video.currentTime >= vEnd || video.currentTime < vStart)) video.currentTime = vStart; };
  video?.addEventListener('timeupdate', keepInRange);

  function syncVideo() {
    if (!video) return;
    if (layers[i] === video && live()) video.play().catch(() => {});
    else video.pause();
  }
  function paint() {
    const p = Math.min(1, t / D[i]).toFixed(4);
    tabs[i]?.style.setProperty('--p', p); bars[i]?.style.setProperty('--p', p);
    barEl?.style.setProperty('--p', p);
    if (timeEl) timeEl.textContent = `${fmt(t)} / ${fmt(D[i])}`;
  }
  function show(n) {
    const prev = layers[i];
    i = (n + layers.length) % layers.length; t = 0;
    layers.forEach((l) => l.classList.remove('is-was'));
    if (prev !== layers[i]) prev.classList.add('is-was');            // keeps its zoom while it fades out
    if (video && layers[i] === video && prev !== video) video.currentTime = vStart;   // the film always starts from the top
    layers.forEach((l, k) => {
      const on = k === i;
      if (on && l.tagName === 'IMG') { l.classList.remove('is-on'); void l.offsetWidth; }   // restart the zoom
      l.classList.toggle('is-on', on);
    });
    tabs.forEach((b, k) => {
      b.classList.toggle('is-on', k === i);
      b.setAttribute('aria-selected', String(k === i));
      b.style.setProperty('--p', k < i ? 1 : 0);
    });
    bars.forEach((b, k) => { b.classList.toggle('is-on', k === i); b.style.setProperty('--p', k < i ? 1 : 0); });
    syncVideo(); paint(); onChange(i, layers[i]);
  }
  function setPlaying(v) {
    playing = v;
    root.classList.toggle('is-paused', !playing);
    pauseBtn?.setAttribute('aria-pressed', String(!playing));
    pauseBtn?.classList.toggle('is-paused', !playing);
    syncVideo();
  }
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (live()) { t += dt; if (t >= D[i]) show(i + 1); else paint(); }
    if (video && !video.paused) keepInRange();
    requestAnimationFrame(frame);
  }

  tabs.forEach((b, k) => b.addEventListener('click', () => { show(k); if (!playing && !reduced) setPlaying(true); }));
  pauseBtn?.addEventListener('click', () => setPlaying(!playing));
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; root.classList.toggle('is-off', !visible); syncVideo(); }, { threshold: 0.05 }).observe(watch);
  document.addEventListener('visibilitychange', syncVideo);

  setPlaying(playing);
  show(0);
  requestAnimationFrame(frame);
  return { show, setPlaying, get index() { return i; }, reduced };
}
