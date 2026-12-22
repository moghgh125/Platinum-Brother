// Platinum Brothers — hero 3D scene (Three.js r160)
// The brand signature, circle + pixels, rendered in real time:
//   ring   = chrome torus lit by a custom navy/cyan studio environment
//   frame  = the "screen": a chrome bezel with a live LED-pixel shader inside
//   pixels = the six logo pixels: they assemble, scatter on scroll, then lock back in
//   dust   = instanced micro-pixels drifting through the volume (streak with scroll speed)
// Scroll choreography (p = 0…1 across the pinned hero):
//   A 0.00–0.32  copy leaves · camera dollies in · pixels scatter · spec callouts
//   B 0.28–0.62  ring travels to centre and faces camera · screen moves behind it and lights up
//   C 0.60–0.86  pixels lock back into the mark · camera pulls back → brand lock-up (held to 1.0)
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const inOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const outBack = (t) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));

// Six pixels, positioned relative to the ring centre (x, y, z, size)
const PIXELS = [
  [0.98, 1.52, 0.42, 0.46],
  [1.47, 1.95, 0.12, 0.34],
  [1.80, 1.40, 0.24, 0.28],
  [1.32, 1.12, 0.56, 0.30],
  [2.04, 1.88, 0.02, 0.20],
  [1.90, 0.88, 0.30, 0.20],
];

const LED_VERT = /* glsl */`
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const LED_FRAG = /* glsl */`
  uniform float uTime;
  uniform float uIntensity;
  uniform vec2 uGrid;
  varying vec2 vUv;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 cell = floor(vUv * uGrid);
    vec2 f = fract(vUv * uGrid) - 0.5;
    float d = max(abs(f.x), abs(f.y));
    float px = smoothstep(0.44, 0.30, d);
    vec2 c = cell / uGrid;
    // a slow diagonal scan + a ring-shaped ripple — "content" moving across the screen
    float scan = sin((c.x * 1.4 + c.y * 2.2) * 6.2831 - uTime * 1.6);
    float rip  = sin(length(c - vec2(0.62, 0.58)) * 22.0 - uTime * 2.4);
    float n = hash(cell + floor(uTime * 3.0) * 0.01);
    float on = smoothstep(0.15, 1.0, 0.5 + 0.5 * scan * 0.7 + 0.35 * rip) * (0.35 + 0.65 * n);
    vec3 lo = vec3(0.004, 0.06, 0.48);
    vec3 hi = vec3(0.004, 0.91, 0.99);
    vec3 col = mix(lo * 0.6, hi, on);
    float edge = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x) * smoothstep(0.0, 0.05, vUv.y) * smoothstep(1.0, 0.95, vUv.y);
    gl_FragColor = vec4(col * px * edge * uIntensity, 1.0);
  }
`;

function roundedRect(path, x, y, w, h, r) {
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y); path.quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r); path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h); path.quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r); path.quadraticCurveTo(x, y, x + r, y);
}

function buildEnvironment(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x010a3c, side: THREE.BackSide })));
  const panel = (w, h, hex, k, pos, rot) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.rotation.set(...rot); env.add(m);
  };
  panel(14, 3, 0xffffff, 3.6, [0, 9, 1], [Math.PI / 2, 0, 0]);        // top softbox
  panel(2.4, 18, 0x01e9fd, 3.2, [-11, 0, 3], [0, Math.PI / 2, 0]);    // left cyan strip
  panel(2, 14, 0x30ccfd, 3.0, [11, 2, -2], [0, -Math.PI / 2, 0]);     // right sky strip
  panel(16, 3, 0x010f7a, 4.0, [0, -4, -11], [0, 0, 0]);               // back navy band
  panel(5, 5, 0xffffff, 1.6, [5, 3, 12], [0, Math.PI, 0]);            // front key
  panel(22, 1.2, 0x01e9fd, 2.6, [0, -9, 4], [-Math.PI / 2, 0, 0]);    // floor strip
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.035).texture;
  pmrem.dispose();
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return tex;
}

export async function createHero({ canvas, stage, lowPower = false, rtl = false, onAnchors = () => {} }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPower ? 1.25 : 1.75));
  renderer.setClearColor(0x000736, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000736, 10, 22);
  scene.environment = buildEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
  const CAM_Z = 9;
  camera.position.set(0, 0, CAM_Z);

  // ---------------------------------------------------------------- rig
  const rig = new THREE.Group();
  scene.add(rig);

  // Screen (frame + LED)
  const screen = new THREE.Group();
  const FW = 3.1, FH = 3.9, BEZ = 0.075;
  const shape = new THREE.Shape(); roundedRect(shape, -FW / 2, -FH / 2, FW, FH, 0.2);
  const hole = new THREE.Path(); roundedRect(hole, -FW / 2 + BEZ, -FH / 2 + BEZ, FW - BEZ * 2, FH - BEZ * 2, 0.13);
  shape.holes.push(hole);
  const frameGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 3, curveSegments: 12 });
  frameGeo.center();
  const frameMat = new THREE.MeshPhysicalMaterial({ color: 0xcfeaff, metalness: 1, roughness: 0.18, envMapIntensity: 1.2 });
  screen.add(new THREE.Mesh(frameGeo, frameMat));
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x30ccfd, metalness: 0, roughness: 0.08, transparent: true, opacity: 0.1, depthWrite: false, envMapIntensity: 1.5 });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(FW - BEZ * 2, FH - BEZ * 2), glassMat);
  glass.position.z = 0.02; screen.add(glass);
  const ledMat = new THREE.ShaderMaterial({
    vertexShader: LED_VERT, fragmentShader: LED_FRAG,
    uniforms: { uTime: { value: 0 }, uIntensity: { value: 0 }, uGrid: { value: new THREE.Vector2(30, 38) } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const led = new THREE.Mesh(new THREE.PlaneGeometry(FW - BEZ * 2 - 0.06, FH - BEZ * 2 - 0.06), ledMat);
  led.position.z = -0.01; screen.add(led);
  const frameAnchor = new THREE.Object3D(); frameAnchor.position.set(-FW / 2 + 0.05, -FH / 2 + 0.35, 0.05); screen.add(frameAnchor);
  rig.add(screen);

  // Ring
  const ringGroup = new THREE.Group();
  rig.add(ringGroup);
  const ringMat = new THREE.MeshPhysicalMaterial({ color: 0xe9efff, metalness: 1, roughness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 1.2 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.42, lowPower ? 48 : 96, lowPower ? 128 : 220), ringMat);
  ringGroup.add(ring);
  const ringAnchor = new THREE.Object3D(); ringAnchor.position.set(-1.62, 0.1, 0.2); ringGroup.add(ringAnchor);

  // Logo pixels
  const pxGeo = new RoundedBoxGeometry(1, 1, 1, 3, 0.1);
  const pxMat = new THREE.MeshPhysicalMaterial({ color: 0x01e9fd, emissive: 0x01b4e8, emissiveIntensity: 0.45, metalness: 0.15, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.1 });
  const rand = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const pixels = PIXELS.map(([x, y, z, s], i) => {
    const m = new THREE.Mesh(pxGeo, pxMat);
    m.scale.setScalar(s);
    const home = new THREE.Vector3(x, y, z);
    const dir = home.clone().normalize();
    const scatter = home.clone().add(dir.clone().multiplyScalar(1.8 + rand() * 1.8)).add(new THREE.Vector3((rand() - 0.5) * 1.6, (rand() - 0.2) * 1.4, 0.6 + rand() * 1.8));
    const far = home.clone().add(dir.clone().multiplyScalar(7 + rand() * 3)).add(new THREE.Vector3(0, 0, 3 + rand() * 3));
    m.userData = { home, scatter, far, spin: new THREE.Vector3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize(), phase: rand() * Math.PI * 2, delay: i * 0.07 };
    ringGroup.add(m);
    return m;
  });
  const pixelAnchor = pixels[0];

  // Dust (instanced micro-pixels)
  const DUST = lowPower ? 140 : 320;
  const dustMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  const dust = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), dustMat, DUST);
  dust.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dustData = [];
  const palette = [new THREE.Color(0x01e9fd), new THREE.Color(0x30ccfd), new THREE.Color(0xffffff), new THREE.Color(0x1b2a85)];
  for (let i = 0; i < DUST; i++) {
    const c = palette[i % 7 === 0 ? 2 : i % 5 === 0 ? 3 : i % 2];
    dust.setColorAt(i, c.clone().multiplyScalar(0.35 + rand() * 0.9));
    dustData.push({ x: (rand() - 0.5) * 22, y: (rand() - 0.5) * 12, z: -9 + rand() * 11, s: 0.018 + rand() * 0.05, v: 0.05 + rand() * 0.16, ph: rand() * 6.28 });
  }
  scene.add(dust);
  const dummy = new THREE.Object3D();

  // ---------------------------------------------------------- post-fx
  let composer = null, bloom = null;
  // Bloom is opt-in (?bloom): it lifts the navy background; the scene reads cleaner without it.
  if (!lowPower && new URLSearchParams(location.search).has('bloom')) {
    try {
      const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([
        import('three/addons/postprocessing/EffectComposer.js'),
        import('three/addons/postprocessing/RenderPass.js'),
        import('three/addons/postprocessing/UnrealBloomPass.js'),
        import('three/addons/postprocessing/OutputPass.js'),
      ]);
      const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? 4 : 0 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.35, 0.92);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    } catch (e) { composer = null; }
  }

  // ----------------------------------------------------------- state
  const state = {
    target: 0, p: 0, vel: 0, velS: 0,
    dir: rtl ? -1 : 1, dirS: rtl ? -1 : 1,
    mx: 0, my: 0, mxS: 0, myS: 0,
    introStart: -1, intro: 0,
    w: 1, h: 1, halfW: 1, halfH: 1, mobile: false, base: { x: 0, y: 0, s: 1 },
  };

  function layout() {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    state.w = w; state.h = h;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (composer) { composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); }
    state.halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * CAM_Z;
    state.halfW = state.halfH * camera.aspect;
    state.mobile = camera.aspect < 0.9;
    state.base = state.mobile ? mobileBase(h)
      : { x: state.halfW * 0.36, y: -0.1, s: Math.min(1.12, state.halfW / 4.4) };
  }
  // Phones: centre the ring in the space left under the copy (measured from the DOM), so it is never cut off
  function mobileBase(h) {
    const st = stage.getBoundingClientRect();
    const last = document.querySelector('.hero__content .tbc') || document.querySelector('.hero__ctas');
    const f = last ? Math.min(1, Math.max(0, (last.getBoundingClientRect().bottom - st.top) / h)) : 0.6;
    const top = state.halfH * (1 - 2 * f) - state.halfH * 0.1;
    const bottom = -state.halfH * 0.94;
    const room = Math.max(0.6, top - bottom);
    const OUTER = 4.5;                       // ring (R 1.25 + tube 0.42, ×2) plus the pixels around it, at scale 1
    const sc = Math.min(room / OUTER, (state.halfW * 1.7) / OUTER, 0.85);
    return { x: 0, y: (top + bottom) / 2 - state.halfH * 0.05, s: sc };
  }
  layout();
  const ro = new ResizeObserver(() => { layout(); if (!running) renderOnce(); });
  ro.observe(stage);
  document.fonts?.ready.then(() => { layout(); if (!running) renderOnce(); }); // copy height settles once fonts load

  const onPointer = (e) => {
    const r = stage.getBoundingClientRect();
    state.mx = ((e.clientX - r.left) / r.width) * 2 - 1;
    state.my = -(((e.clientY - r.top) / r.height) * 2 - 1);
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  // ------------------------------------------------------------ frame
  const clock = new THREE.Clock();
  const v3 = new THREE.Vector3();
  const anchors = [ringAnchor, frameAnchor, pixelAnchor];
  const anchorOut = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }];

  function update(dt, t) {
    state.p = damp(state.p, state.target, 5.5, dt);
    state.velS = damp(state.velS, state.vel, 4, dt);
    state.vel *= Math.exp(-6 * dt);
    state.dirS = damp(state.dirS, state.dir, 3.2, dt);
    state.mxS = damp(state.mxS, state.mx, 3, dt);
    state.myS = damp(state.myS, state.my, 3, dt);
    if (state.introStart >= 0) state.intro = clamp01((t - state.introStart) / 2.6);
    const p = state.p, I = state.intro, Ie = outExpo(I), d = state.dirS;
    const a = inOut(seg(p, 0, 0.3)), b = inOut(seg(p, 0.28, 0.62)), c = inOut(seg(p, 0.6, 0.86));
    const mob = state.mobile, base = state.base;
    const mx = state.mxS, my = state.myS;

    // rig — travels to centre in phase B
    rig.position.x = lerp(base.x * d, 0, b) + mx * 0.12;
    rig.position.y = lerp(base.y, mob ? base.y * 0.6 : -0.3, b) + Math.sin(t * 0.7) * 0.05;
    rig.scale.setScalar(base.s * lerp(0.6, 1, outBack(clamp01(I * 1.1))) * (1 + 0.1 * b - 0.12 * c));

    // ring pose — starts tilted like the approved render, ends facing the camera
    const spinIn = (1 - Ie) * -3.6;
    ringGroup.rotation.x = lerp(-0.38, 0.0, b) + a * 0.25 * (1 - b) - my * 0.22;
    ringGroup.rotation.y = (lerp(0.62, 0.0, b) + a * 0.55 * (1 - b)) * d + mx * 0.32 + spinIn;
    ringGroup.rotation.z = lerp(0.06, 0, b) * d;
    ring.rotation.z += dt * (0.12 + Math.abs(state.velS) * 0.004);   // drifting reflections
    ringGroup.position.z = lerp(0, 0.4, b) - c * 0.3;

    // pixels — scatter in A, hold through B, lock back in C
    const spread = a * (1 - c);
    for (const m of pixels) {
      const u = m.userData;
      const k = outExpo(clamp01((I - u.delay) / (1 - u.delay)));
      v3.copy(u.home).lerp(u.scatter, spread);
      v3.x += Math.sin(t * 0.9 + u.phase) * 0.03 + mx * 0.08 * (1 + spread);
      v3.y += Math.cos(t * 0.8 + u.phase) * 0.03 + my * 0.06 * (1 + spread);
      m.position.copy(u.far).lerp(v3, k);
      const rot = spread * 2.4 + (1 - k) * 4;
      m.rotation.set(u.spin.x * rot + Math.sin(t + u.phase) * 0.04, u.spin.y * rot, u.spin.z * rot);
    }

    // screen — behind ring; slides in behind it and lights up in B; recedes in C
    screen.position.set(lerp(-0.85 * d, 0, b), lerp(0.4, 0.05, b), lerp(-1.25, -1.7, b) - c * 0.8);
    screen.rotation.set(lerp(0.05, 0, b) + my * 0.05, lerp(0.42 * d, 0, b) + mx * 0.08, lerp(-0.05 * d, 0, b));
    screen.scale.setScalar(lerp(0.92, 1.28, b) * lerp(0.8, 1, Ie));
    frameAnchor.position.x = (-FW / 2 + 0.05) * Math.sign(d || 1);
    ledMat.uniforms.uTime.value = t;
    ledMat.uniforms.uIntensity.value = Ie * (0.3 + 0.55 * b - 0.25 * c);
    glassMat.opacity = 0.1 + 0.06 * b;

    // camera — dolly in during A, pull back during C
    camera.position.z = lerp(CAM_Z, 7.6, a) + b * 2.2 + c * 0.8;
    camera.position.x = mx * 0.25;
    camera.position.y = my * 0.15 - (mob ? 0 : b * 0.05);
    camera.lookAt(0, mob ? -0.3 : 0, 0);

    // dust — drift, streak with scroll velocity
    dustMat.opacity = 0.85 * Ie;
    const streak = 1 + Math.min(14, Math.abs(state.velS) * 0.12);
    for (let i = 0; i < DUST; i++) {
      const q = dustData[i];
      let y = q.y + t * q.v - state.p * 6 * (0.4 + q.v * 3);
      y = ((y + 6) % 12 + 12) % 12 - 6;
      dummy.position.set(q.x + Math.sin(t * 0.3 + q.ph) * 0.3 + mx * (q.z + 9) * 0.04, y, q.z);
      dummy.scale.set(q.s, q.s * streak, q.s);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      dust.setMatrixAt(i, dummy.matrix);
    }
    dust.instanceMatrix.needsUpdate = true;
    if (bloom) bloom.strength = 0.28 + 0.22 * b;
  }

  function project() {
    scene.updateMatrixWorld();
    for (let i = 0; i < anchors.length; i++) {
      v3.setFromMatrixPosition(anchors[i].matrixWorld).project(camera);
      anchorOut[i].x = (v3.x * 0.5 + 0.5) * state.w;
      anchorOut[i].y = (-v3.y * 0.5 + 0.5) * state.h;
    }
    onAnchors(anchorOut, state.p, state.intro, state.w);
  }

  function draw() { composer ? composer.render() : renderer.render(scene, camera); }
  function renderOnce() { update(0, clock.elapsedTime); project(); draw(); }

  let running = false;
  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    update(dt, clock.elapsedTime);
    project();
    draw();
  }
  function start() { if (running) return; running = true; clock.getDelta(); renderer.setAnimationLoop(tick); }
  function stop() { if (!running) return; running = false; renderer.setAnimationLoop(null); }

  // Pause when the hero is off-screen or the tab is hidden
  let visible = true;
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; visible && !document.hidden ? start() : stop(); }, { threshold: 0 });
  io.observe(stage);
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : visible && start(); });

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); stage.classList.remove('is-3d'); });

  // Warm up shaders, then draw the first frame
  renderer.compile(scene, camera);
  renderOnce();

  return {
    setProgress(p) { state.target = clamp01(p); },
    setVelocity(v) { state.vel = v; },
    setDir(isRtl) { state.dir = isRtl ? -1 : 1; },
    playIntro() { state.introStart = clock.elapsedTime; start(); },
    skipIntro() { state.introStart = clock.elapsedTime - 10; state.intro = 1; },
    start, stop,
  };
}
