// Platinum Brothers — Hero Concept 02 "Digital Pixels" (Direction A), Three.js r160
// Figma: page "01 — Direction A", frame 17:32 "A / Hero Concept 02 — Digital Pixels (pixel ring assembles on load)".
//   ring      = ~600 glass pixel cubes laid over a torus; ~1 in 4 glow cyan (brightest on the inner rim)
//   breakaway = cubes peel off the top-right of the ring and drift outward (as in the concept frame)
//   floaters  = loose pixels drifting around the ring
// Motion:
//   load      the pixels fly in and assemble around the ring in one sweep
//   idle      the ring turns slowly; a light wave travels around it; glow pixels twinkle
//   pointer   ring tilts toward the cursor; pixels near the cursor are pushed away
//   scroll    A 0.00–0.24  pixels burst outward · spec callouts
//             B 0.20–0.46  (held to 0.72) pixels line up into a big billboard: frame + pole grow in, the pixels play a placeholder ad
//             C 0.72–0.92  the billboard collapses back into the ring → lock-up, held to 1.0
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const TAU = Math.PI * 2;

function radialTexture(stops) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function buildEnvironment(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0xaebbd6, side: THREE.BackSide })));
  const panel = (w, h, hex, k, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.rotation.set(...rot); env.add(m);
  };
  panel(14, 4, 0xffffff, 3.2, [0, 9, 2], [Math.PI / 2, 0, 0]);
  panel(3, 18, 0x00c2ff, 3.5, [-11, 0, 3], [0, Math.PI / 2, 0]);
  panel(3, 14, 0x5cd6ff, 3.0, [11, 2, -2], [0, -Math.PI / 2, 0]);
  panel(16, 4, 0x1f5bff, 3.0, [0, -4, -11], [0, 0, 0]);
  panel(6, 6, 0xffffff, 1.8, [5, 3, 12], [0, Math.PI, 0]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.035).texture;
  pmrem.dispose();
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return tex;
}

export async function createHero({ canvas, stage, lowPower = false, rtl = false, mobileBoard = false, onAnchors = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 1.75));
  renderer.setClearColor(0xffffff, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xffffff, 17, 38);
  scene.environment = buildEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
  const CAM_Z = 9;
  camera.position.set(0, 0, CAM_Z);

  const rig = new THREE.Group(); scene.add(rig);

  // ---------------------------------------------------------------- layout of the pixels
  const NU = lowPower ? 36 : 48, NV = 5;           // around the ring × around the tube
  const GC = lowPower ? 18 : 24, GR = 10;         // billboard columns × rows, 2.4:1 (GC*GR === NU*NV)
  const N = NU * NV;
  const R = 1.72, r = 0.36, SIZE = lowPower ? 0.3 : 0.26;
  const CELL = lowPower ? 0.27 : 0.21;
  const rand = (() => { let s = 23; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();

  const cubes = [];
  for (let i = 0; i < NU; i++) {
    for (let j = 0; j < NV; j++) {
      const u = (i + rand() * 0.35) / NU * TAU;
      const v = (j / NV) * TAU + i * 0.37 + (rand() - 0.5) * 0.4;
      const inner = Math.cos(v) < -0.2;                              // inner rim → more glow
      const glow = rand() < (inner ? 0.5 : 0.2);
      // breakaway: top-right arc peels off (u ≈ 20°–80°)
      const bump = Math.max(0, 1 - Math.abs(u - 0.85) / 0.55);
      const breakK = bump > 0 && rand() < 0.55 ? bump * (0.35 + rand() * rand() * 2.2) : 0;
      cubes.push({
        u, v, glow, breakK,
        size: SIZE * (0.75 + rand() * 0.5) * (breakK > 0.6 ? 1.15 : 1),
        jit: new THREE.Vector3((rand() - 0.5) * 0.05, (rand() - 0.5) * 0.05, (rand() - 0.5) * 0.05),
        rot: new THREE.Vector3((rand() - 0.5) * 0.5, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.4),
        spin: new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1),
        burst: 0.8 + rand() * 2.4, burstZ: (rand() - 0.3) * 3,
        from: new THREE.Vector3((rand() - 0.5) * 22, (rand() - 0.5) * 14, 3 + rand() * 6),
        phase: rand() * TAU, tw: 0.6 + rand() * 2.2,
        col: 0, row: 0,
      });
    }
  }
  // Map ring → LED wall so the morph is coherent: sort by x into columns, then by y into rows
  const byX = cubes.map((c, k) => [k, Math.cos(c.u) * (R + r * Math.cos(c.v))]).sort((a, b) => a[1] - b[1]);
  for (let cI = 0; cI < GC; cI++) {
    const chunk = byX.slice(cI * GR, cI * GR + GR).map(([k]) => k)
      .sort((a, b) => Math.sin(cubes[a].u) * (R + r * Math.cos(cubes[a].v)) - Math.sin(cubes[b].u) * (R + r * Math.cos(cubes[b].v)));
    chunk.forEach((k, rI) => { cubes[k].col = cI; cubes[k].row = rI; });
  }

  // ---------------------------------------------------------------- meshes
  const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.12);
  const GLASS = {
    color: 0xffffff, metalness: 0.25, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03,
    transmission: 0, thickness: 0.5, ior: 1.5, envMapIntensity: 1.3,   // white version: no see-through (it showed the white page)
  };
  const glassMat = new THREE.MeshPhysicalMaterial(GLASS);
  const uWall = { value: 0 };   // 0 = glass ring · 1 = billboard (pixels emit their instance colour like LEDs)
  glassMat.onBeforeCompile = (sh) => {
    sh.uniforms.uWall = uWall;
    sh.fragmentShader = 'uniform float uWall;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n  #ifdef USE_INSTANCING_COLOR\n  totalEmissiveRadiance += vColor * uWall * 1.1;\n  #endif');
  };
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.92 });
  const glassIdx = [], glowIdx = [];
  cubes.forEach((c, k) => (c.glow ? glowIdx : glassIdx).push(k));
  const glassMesh = new THREE.InstancedMesh(geo, glassMat, glassIdx.length);
  const glowMesh = new THREE.InstancedMesh(geo, glowMat, glowIdx.length);
  [glassMesh, glowMesh].forEach((m) => { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; rig.add(m); });
  const glassPalette = [0x0e6bff, 0x13295a, 0x1f5bff, 0x0a2fd0, 0x0a1b3d, 0x1b6fe0].map((h) => new THREE.Color(h));
  glassIdx.forEach((k, n) => { cubes[k].mesh = glassMesh; cubes[k].n = n; cubes[k].gc = glassPalette[(rand() * glassPalette.length) | 0]; glassMesh.setColorAt(n, cubes[k].gc); });
  glassMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const glowBase = [new THREE.Color(0x00c2ff), new THREE.Color(0x00c2ff), new THREE.Color(0x5cd6ff)];
  glowIdx.forEach((k, n) => { cubes[k].mesh = glowMesh; cubes[k].n = n; cubes[k].gc = glowBase[(rand() * 3) | 0]; glowMesh.setColorAt(n, cubes[k].gc); });
  glowMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);

  // Floating loose pixels
  const NF = lowPower ? 18 : 40;
  const floatMesh = new THREE.InstancedMesh(geo, new THREE.MeshPhysicalMaterial(GLASS), NF);
  floatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); floatMesh.frustumCulled = false; rig.add(floatMesh);
  const floaters = [];
  for (let i = 0; i < NF; i++) {
    const ang = rand() * TAU, rad = R + 0.8 + rand() * 2.4;
    floaters.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad * 0.8, z: (rand() - 0.5) * 2, s: 0.04 + rand() * 0.11, ph: rand() * TAU, sp: 0.2 + rand() * 0.5 });
    floatMesh.setColorAt(i, glassPalette[(rand() * glassPalette.length) | 0]);
  }

  // Inner haze (blue light inside the ring)
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({
    map: radialTexture([[0, 'rgba(30,90,255,0.55)'], [0.4, 'rgba(10,50,210,0.22)'], [1, 'rgba(0,7,54,0)']]),
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  }));
  haze.position.z = -0.8; rig.add(haze);

  // Billboard structure (frame, back panel, pole, ledge) — grows in while the pixels line up
  const board = new THREE.Group(); rig.add(board);
  const WW = GC * CELL, WH = GR * CELL, BZ = 0.075, POLE = 2.7;
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x6f84c4, metalness: 1, roughness: 0.38, envMapIntensity: 1.3, transparent: true, opacity: 0 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x0a1b3d, metalness: 0, roughness: 0.9, envMapIntensity: 0.35, transparent: true, opacity: 0 });   // white version: matte navy, no grey reflection
  const box = (w, h, d, x, y, z, mat = metal) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); board.add(m); return m; };
  box(WW + BZ * 2 + 0.06, BZ, 0.34, 0, WH / 2 + 0.03 + BZ / 2, -0.08);
  box(WW + BZ * 2 + 0.06, BZ, 0.34, 0, -WH / 2 - 0.03 - BZ / 2, -0.08);
  box(BZ, WH + 0.06, 0.34, -WW / 2 - 0.03 - BZ / 2, 0, -0.08);
  box(BZ, WH + 0.06, 0.34, WW / 2 + 0.03 + BZ / 2, 0, -0.08);
  box(WW + 0.06, WH + 0.06, 0.05, 0, 0, -0.22, backMat);
  const ledge = box(WW * 0.5, 0.05, 0.36, 0, -WH / 2 - 0.2, -0.12);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, POLE, 28), metal);
  pole.position.set(0, -WH / 2 - POLE / 2, -0.24); board.add(pole);
  board.visible = false;

  // The placeholder ad the billboard plays (cell colour, 0–1): brand ring + pixels left, abstract text bars right, light sweep
  const NAVY = [0.004, 0.03, 0.22], BLUE = [0.02, 0.16, 0.8], CY = [0.004, 0.91, 0.99], WHITE = [0.85, 0.95, 1];
  const ringC = [GC * 0.24, (GR - 1) / 2], ringR = GR * 0.3;
  const logoPx = [[2.4, 2.6], [3.4, 3.4], [3.4, 2.4], [4.4, 3.6]];
  const ad = [0, 0, 0];
  function adColor(col, row, t) {
    const u = col / (GC - 1), v = row / (GR - 1);
    const bgK = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(u * 3.2 + v * 1.6 - t * 0.9));
    let r = lerp(NAVY[0], BLUE[0], bgK), g = lerp(NAVY[1], BLUE[1], bgK), bl = lerp(NAVY[2], BLUE[2], bgK);
    let on = 0, hi = CY;
    const d = Math.hypot(col - ringC[0], row - ringC[1]);
    if (Math.abs(d - ringR) < 0.78) on = 0.85 + 0.15 * Math.sin(t * 2 - Math.atan2(row - ringC[1], col - ringC[0]) * 2), hi = WHITE;
    for (const [ox, oy] of logoPx) if (Math.abs(col - (ringC[0] + ox)) < 0.5 && Math.abs(row - (ringC[1] + oy)) < 0.5) on = 1, hi = CY;
    // "text": headline, sub-line and a button — abstract bars that type themselves in
    const loop = (t * 0.35) % 1.6;
    const bar = (rowI, from, to, k) => (row === rowI && u >= from && u <= lerp(from, to, Math.min(1, loop * 1.6 - k)));
    if (bar(GR - 3, 0.5, 0.92, 0) || bar(GR - 4, 0.5, 0.82, 0.25)) on = Math.max(on, 0.9), hi = WHITE;
    if (bar(GR - 6, 0.5, 0.86, 0.5)) on = Math.max(on, 0.55), hi = WHITE;
    if ((row === 1 || row === 2) && u >= 0.5 && u <= 0.68 && loop > 0.9) on = Math.max(on, 1), hi = CY;
    const sweep = Math.max(0, 1 - Math.abs(u - ((t * 0.28) % 1.6 - 0.3)) / 0.08) * 0.35;
    ad[0] = Math.min(1, lerp(r, hi[0], on) + sweep); ad[1] = Math.min(1, lerp(g, hi[1], on) + sweep); ad[2] = Math.min(1, lerp(bl, hi[2], on) + sweep);
    return ad;
  }

  // ---------------------------------------------------------------- state
  const state = {
    target: 0, p: 0, vel: 0, velS: 0,
    dir: rtl ? -1 : 1, dirS: rtl ? -1 : 1,
    mx: 0, my: 0, mxS: 0, myS: 0, hover: 0,
    introStart: -1, intro: 0, spin: 0,
    w: 1, h: 1, halfW: 1, halfH: 1, mobile: false, base: { x: 0, y: 0, s: 1 },
  };

  function layout() {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    state.w = w; state.h = h;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    state.halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * CAM_Z;
    state.halfW = state.halfH * camera.aspect;
    state.mobile = camera.aspect < 0.9;
    // Concept frame: ring centre ≈ 69% width, vertically centred, outer diameter ≈ 78% of the height
    state.bb = state.mobile && mobileBoard ? mobileBoardPose(h) : null;
    state.base = state.mobile ? mobileBase(h)
      : { x: state.halfW * 0.38, y: -state.halfH * 0.06, s: Math.min(1.0, (state.halfH * 2 * 0.66) / 4.5) };
  }
  // Phones: where the billboard sits while it plays — under the hero copy, as wide as the screen allows
  function mobileBoardPose(h) {
    const st = stage.getBoundingClientRect();
    const last = document.querySelector('.hero__content .tbc') || document.querySelector('.hero__ctas');
    const f = last ? clamp01((last.getBoundingClientRect().bottom - st.top) / h) + 0.07 : 0.66;
    const k = 9.6 / CAM_Z;                                    // the camera pulls back while the billboard is up
    const hh = state.halfH * k, hw = state.halfW * k;
    const top = hh * (1 - 2 * f), bottom = -hh * 0.96;
    const sW = (hw * 2 * 0.9) / (WW + 0.3);
    const sH = ((top - bottom) * 0.92) / (WH + 0.25 + POLE * 0.35);
    const sc = Math.min(sW, sH);
    return { x: 0, y: (top - (WH / 2 + 0.15) * sc) / k, s: sc };
  }
  // Phones: centre the whole ring in the space left under the copy (measured from the DOM), so it is never cut off
  function mobileBase(h) {
    const st = stage.getBoundingClientRect();
    const last = document.querySelector('.hero__content .tbc') || document.querySelector('.hero__ctas');
    const f = last ? clamp01((last.getBoundingClientRect().bottom - st.top) / h) : 0.6;
    const top = state.halfH * (1 - 2 * f) - state.halfH * 0.1;   // a little air under the copy
    const bottom = -state.halfH * 0.94;
    const room = Math.max(0.6, top - bottom);
    const OUTER = 4.6;                                             // ring outer diameter at scale 1 (R + r + cube, ×2)
    const sc = Math.min(room / OUTER, (state.halfW * 1.72) / OUTER, 0.62);
    return { x: 0, y: (top + bottom) / 2 - state.halfH * 0.02, s: sc };
  }
  layout();
  new ResizeObserver(() => { layout(); if (!running) renderOnce(); }).observe(stage);
  document.fonts?.ready.then(() => { layout(); if (!running) renderOnce(); }); // copy height settles once fonts load

  window.addEventListener('pointermove', (e) => {
    const rc = stage.getBoundingClientRect();
    state.mx = ((e.clientX - rc.left) / rc.width) * 2 - 1;
    state.my = -(((e.clientY - rc.top) / rc.height) * 2 - 1);
    state.hover = e.clientY >= rc.top && e.clientY <= rc.bottom ? 1 : 0;
  }, { passive: true });

  // ---------------------------------------------------------------- per-frame
  const clock = new THREE.Clock();
  const dummy = new THREE.Object3D();
  const v3 = new THREE.Vector3(), ptr = new THREE.Vector3(), tmp = new THREE.Vector3();
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), ndc = new THREE.Vector2();
  const anchorLocal = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const anchorOut = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];
  // anchor cubes: leftmost outer cube · a glow cube at the bottom · the furthest breakaway cube
  const aRing = cubes.reduce((best, c, k) => (Math.cos(c.u) * (R + r * Math.cos(c.v)) < Math.cos(cubes[best].u) * (R + r * Math.cos(cubes[best].v)) ? k : best), 0);
  const aGlow = glowIdx.reduce((best, k) => (Math.sin(cubes[k].u) < Math.sin(cubes[best].u) ? k : best), glowIdx[0]);
  const aBreak = cubes.reduce((best, c, k) => (c.breakK > cubes[best].breakK ? k : best), 0);
  const anchorIds = [aRing, aGlow, aBreak];
  let hoverS = 0;

  function update(dt, t) {
    state.p = damp(state.p, state.target, 3.2, dt);   // softer follow → slower, more readable transitions
    state.velS = damp(state.velS, state.vel, 4, dt);
    state.vel *= Math.exp(-6 * dt);
    state.dirS = damp(state.dirS, state.dir, 3.2, dt);
    state.mxS = damp(state.mxS, state.mx, 4, dt);
    state.myS = damp(state.myS, state.my, 4, dt);
    hoverS = damp(hoverS, state.hover, 3, dt);
    if (state.introStart >= 0) state.intro = clamp01((t - state.introStart) / 3.0);
    const p = state.p, I = state.intro;
    const a = inOut(seg(p, 0, 0.24)), b = inOut(seg(p, 0.2, 0.46)), c = inOut(seg(p, 0.72, 0.92));   // billboard holds 0.46–0.72
    const base = state.base, mob = state.mobile;
    const mxm = state.mxS * state.dir, my = state.myS;
    state.spin += dt * (0.07 + Math.abs(state.velS) * 0.0015) * (1 - b * (1 - c));

    // rig
    const bb = state.bb, wB = b * (1 - c);
    const s = (bb ? lerp(base.s, bb.s, wB) : base.s) * lerp(0.85, 1, outExpo(I));
    rig.scale.set(s * state.dirS, s, s);
    rig.position.x = lerp(base.x, bb ? bb.x : mob ? 0 : 0.3, b * (1 - c)) * state.dir + lerp(0, 0, c) + state.mxS * 0.08;
    rig.position.y = lerp(base.y, bb ? bb.y : mob ? base.y * 0.5 : 0.55, b * (1 - c)) + Math.sin(t * 0.6) * 0.04;
    rig.rotation.x = (-my * 0.18 + a * 0.35) * (1 - b) * (1 - c) + 0.0;
    rig.rotation.y = (mxm * 0.28 - a * 0.25) * (1 - b) + b * (1 - c) * (mxm * 0.1 - 0.24 * state.dir);
    rig.updateMatrixWorld();

    // pointer in rig-local space (for the repel)
    ndc.set(state.mxS, state.myS); ray.setFromCamera(ndc, camera);
    const hit = ray.ray.intersectPlane(plane, ptr);
    if (hit) rig.worldToLocal(ptr);
    const repelK = (hit ? 1 : 0) * hoverS * (1 - b) * (1 - a * 0.6) * (state.mobile ? 0 : 1);

    // glow twinkle + wave
    const wave = (u) => 0.5 + 0.5 * Math.sin(u * 3 - t * 1.8);

    for (let k = 0; k < N; k++) {
      const q = cubes[k];
      const uu = q.u + state.spin;
      const cu = Math.cos(uu), su = Math.sin(uu), cv = Math.cos(q.v), sv = Math.sin(q.v);
      // ring position (+ breathing along the normal, + breakaway drift)
      const breathe = 0.03 * Math.sin(q.v * 2 + t * 1.4 + q.phase);
      const rr = R + (r + breathe) * cv;
      let x = rr * cu, y = rr * su, z = (r + breathe) * sv;
      if (q.breakK > 0) {
        const drift = q.breakK * (1 + 0.12 * Math.sin(t * 0.8 + q.phase));
        x += Math.cos(q.u) * drift * 0.9 + q.breakK * 0.25; y += Math.sin(q.u) * drift * 0.9 + q.breakK * 0.2; z += q.breakK * 0.5 * Math.sin(q.phase);
      }
      x += q.jit.x; y += q.jit.y; z += q.jit.z;

      // A: burst outward along the ring normal
      const ba = a * (1 - b);   // burst only on the way out; billboard → ring is direct
      x += cu * cv * q.burst * ba; y += su * cv * q.burst * ba + q.burstZ * 0.15 * ba; z += (sv * q.burst + q.burstZ) * ba;

      // B: LED wall (column-staggered sweep), C: back to ring
      const bk = clamp01(b * 1.5 - (q.col / GC) * 0.5) * (1 - clamp01(c * 1.5 - (1 - q.col / GC) * 0.5));
      const gx = (q.col - (GC - 1) / 2) * CELL, gy = (q.row - (GR - 1) / 2) * CELL;
      const gz = 0.025 * Math.sin(q.col * 0.45 - t * 2.2);
      x = lerp(x, gx, bk); y = lerp(y, gy, bk); z = lerp(z, gz, bk);

      // pointer repel
      if (repelK > 0) {
        tmp.set(x - ptr.x, y - ptr.y, 0); const d = tmp.length();
        if (d < 1.1) { const f = (1 - d / 1.1) ** 2 * 0.7 * repelK; tmp.normalize(); x += tmp.x * f; y += tmp.y * f; z += f * 0.8; }
      }

      // intro: fly in, sweeping around the ring
      const delay = (q.u / TAU) * 0.45;
      const ki = outExpo(clamp01((I - delay) / (1 - delay) * 1.15));
      x = lerp(q.from.x, x, ki); y = lerp(q.from.y, y, ki); z = lerp(q.from.z, z, ki);
      dummy.position.set(x, y, z);

      const spinA = ba * 2.2 + (1 - ki) * 5 + q.breakK * 0.6;
      dummy.rotation.set(
        lerp(q.rot.x + q.spin.x * spinA, 0, bk),
        lerp(q.rot.y + q.spin.y * spinA, 0, bk),
        lerp(uu + q.rot.z + q.spin.z * spinA, 0, bk),
      );
      const sz = lerp(q.size, CELL * 0.93, bk) * lerp(0.2, 1, ki);
      dummy.scale.setScalar(sz);
      dummy.updateMatrix();
      q.mesh.setMatrixAt(q.n, dummy.matrix);

      let cr = q.gc.r, cg = q.gc.g, cb = q.gc.b;
      if (q.glow) {
        const tw = 0.55 + 0.45 * Math.sin(t * q.tw + q.phase);
        const k2 = Math.min(1, 0.35 + 0.65 * tw * (0.55 + 0.45 * wave(uu)));
        cr *= k2; cg *= k2; cb *= k2;
      }
      if (bk > 0.001) {
        const c2 = adColor(q.col, q.row, t), m2 = q.glow ? 0.95 : 1;
        cr = lerp(cr, c2[0] * m2, bk); cg = lerp(cg, c2[1] * m2, bk); cb = lerp(cb, c2[2] * m2, bk);
      }
      q.mesh.instanceColor.setXYZ(q.n, cr, cg, cb);
      for (let i = 0; i < 3; i++) if (anchorIds[i] === k) anchorLocal[i].set(x, y, z);
    }
    glassMesh.instanceMatrix.needsUpdate = true; glowMesh.instanceMatrix.needsUpdate = true;
    glowMesh.instanceColor.needsUpdate = true; glassMesh.instanceColor.needsUpdate = true;

    // billboard structure
    const W = b * (1 - c);
    uWall.value = W;
    board.visible = W > 0.005;
    metal.opacity = backMat.opacity = clamp01(W * 1.6 - 0.3);
    const pk = outExpo(clamp01(W * 1.4 - 0.2));
    pole.scale.y = Math.max(0.001, pk); pole.position.y = -WH / 2 - (POLE * pk) / 2;
    ledge.scale.x = Math.max(0.001, pk);

    for (let i = 0; i < NF; i++) {
      const f = floaters[i];
      dummy.position.set(f.x + Math.sin(t * f.sp + f.ph) * 0.25, f.y + Math.cos(t * f.sp * 0.8 + f.ph) * 0.2 + a * f.y * 0.4, f.z + a * 1.5);
      dummy.rotation.set(t * f.sp, t * f.sp * 0.7, f.ph);
      dummy.scale.setScalar(f.s * outExpo(clamp01(I * 1.4 - 0.4)) * (1 - b * 0.7));
      dummy.updateMatrix(); floatMesh.setMatrixAt(i, dummy.matrix);
    }
    floatMesh.instanceMatrix.needsUpdate = true;

    haze.material.opacity = outExpo(I) * (1 - 0.6 * b * (1 - c));

    camera.position.z = lerp(CAM_Z, 7.8, a) + b * 1.8 * (1 - c) + c * 1.2;
    camera.position.x = state.mxS * 0.2;
    camera.position.y = my * 0.12;
    camera.lookAt(0, mob ? -0.4 : 0, 0);
  }

  function project() {
    for (let i = 0; i < 3; i++) {
      v3.copy(anchorLocal[i]); rig.localToWorld(v3); v3.project(camera);
      anchorOut[i].x = (v3.x * 0.5 + 0.5) * state.w;
      anchorOut[i].y = (-v3.y * 0.5 + 0.5) * state.h;
    }
    onAnchors(anchorOut, state.p, state.intro, state.w);
  }

  function draw() { renderer.render(scene, camera); }
  function renderOnce() { update(0, clock.elapsedTime); project(); draw(); }

  let running = false;
  function tick() { const dt = Math.min(clock.getDelta(), 0.05); update(dt, clock.elapsedTime); project(); draw(); }
  function start() { if (running) return; running = true; clock.getDelta(); renderer.setAnimationLoop(tick); }
  function stop() { if (!running) return; running = false; renderer.setAnimationLoop(null); }

  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible && !document.hidden ? start() : stop(); }, { threshold: 0 }).observe(stage);
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : visible && start(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); stage.classList.remove('is-3d'); });

  renderer.compile(scene, camera);
  renderOnce();

  return {
    setProgress(v) { state.target = clamp01(v); },
    jumpTo(v) { state.p = state.target = clamp01(v); },   // loop wrap (p = 1 and p = 0 look the same: the ring)
    setVelocity(v) { state.vel = v; },
    setDir(isRtl) { state.dir = isRtl ? -1 : 1; },
    playIntro() { state.introStart = clock.elapsedTime; start(); },
    skipIntro() { state.introStart = clock.elapsedTime - 10; state.intro = 1; },
    start, stop,
  };
}
