// Amicity landing page: intro film (2D canvas from the design canvas) -> dark retro 3D plant room.
// All text is shown on the box's own display; the HTML only carries it for screen readers.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (x) => x * x * (3 - 2 * x);
const eio = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const D2R = Math.PI / 180;
const body = document.body;

/* ---------- words (English first, German on the box's switch) ---------- */
const NAMES = { en: ['Heat pump', 'Inverter', 'Wallbox', 'Battery storage', 'Energy manager'], de: ['Wärmepumpe', 'Wechselrichter', 'Wallbox', 'Batteriespeicher', 'Energiemanager'] };
// The use cases and chapter texts are encrypted (content.enc.js); the access code typed on the box's display opens them.
const READ = { en: null, de: null };
const T = {
  en: {
    hero: [['Every technician', 'h'], ['diagnoses like', 'h'], ['your best one.', 'h'], ['› click a device', 'g']],
    lock: [['LOCKED', 'h'], ['Invited guests only.', ''], ['Type the access code', ''], ['on this display:', '']],
    open: [['UNLOCKED', 'h'], ['✓ Welcome.', ''], ['› scroll on', '']],
    found: '✓ Cause found', ex: 'EXAMPLE', cue: 'scroll', btn: 'Deutsch', wrong: '✗ wrong code', pw: 'Access code',
    title: 'Amicity Tech – AI diagnostics for energy devices',
  },
  de: {
    hero: [['Jeder Techniker', 'h'], ['diagnostiziert', 'h'], ['wie dein bester.', 'h'], ['› Gerät anklicken', 'g']],
    lock: [['GESPERRT', 'h'], ['Nur für Eingeladene.', ''], ['Zugangscode hier', ''], ['auf dem Display tippen:', '']],
    open: [['FREIGESCHALTET', 'h'], ['✓ Willkommen.', ''], ['› weiter scrollen', '']],
    found: '✓ Ursache gefunden', ex: 'BEISPIEL', cue: 'scrollen', btn: 'English', wrong: '✗ falscher Code', pw: 'Zugangscode',
    title: 'Amicity Tech – KI-Diagnose für Energiegeräte',
  },
};
let unlocked = false;
async function unlock(code) {
  const { default: b64, ITER } = await import('./content.enc.js');
  const all = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)), sub = crypto.subtle;
  const base = await sub.importKey('raw', new TextEncoder().encode(code.trim().toLowerCase()), 'PBKDF2', false, ['deriveKey']);
  const key = await sub.deriveKey({ name: 'PBKDF2', salt: all.subarray(0, 16), iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  const data = JSON.parse(new TextDecoder().decode(await sub.decrypt({ name: 'AES-GCM', iv: all.subarray(16, 28) }, key, all.subarray(28))));
  ['en', 'de'].forEach((l) => { READ[l] = data[l].READ; Object.assign(T[l], data[l].T); });
  unlocked = true; body.classList.remove('locked'); KS = [];
  try { sessionStorage.setItem('amicity-code', code); } catch (e) {}
  setLang(lang);
}
let lang = 'en';
try { if (localStorage.getItem('amicity-lang') === 'de') lang = 'de'; } catch (e) {}
function lines(key, big) {
  const t = T[lang];
  if (key[0] === 'd') {
    const i = +key[1], r = READ[lang] && READ[lang][i]; if (!r) return null;
    if (big) return [[NAMES[lang][i], 'h'], ...r.filter((x) => x[1] === 'g'), [t.found, 'g']];
    return [...r, [t.found, 'g']];
  }
  return t[key];
}
let dispKey = '';
function setLang(l) {
  lang = l; try { localStorage.setItem('amicity-lang', l); } catch (e) {}
  document.documentElement.lang = l; document.title = T[l].title;
  $('#cue-t').textContent = T[l].cue; $('#langbtn').textContent = T[l].btn;
  $$('#disp .lang span').forEach((s) => s.classList.toggle('on', s.dataset.lang === l));
  $$('[data-sr]').forEach((el) => { const k = el.dataset.sr; const ls = lines(k, false); el.textContent = ls ? (k === 'hero' ? 'Amicity Tech. ' : '') + ls.map((x) => x[0]).join(' ') : ''; });
  $('#pw').setAttribute('aria-label', T[l].pw);
  DEV.forEach((d, i) => { d.label.textContent = NAMES[l][i]; });
  dispKey = '';
}
$('#langbtn').addEventListener('click', () => setLang(lang === 'en' ? 'de' : 'en'));

/* ---------- layout: the film's 1600x900 stage, fitted to the window ---------- */
const L = {};
function layout() {
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  const f = Math.min(Math.max(vw / 1600, vh / 900), vw * 0.92 / 1113);
  const sl = (vw - 1600 * f) / 2, st = (vh - 900 * f) / 2, pix = 3 * f;
  // the 3D canvas starts on the film's pixel grid (a multiple of 8 low-res pixels away), so dither and dots line up
  const g = 8 * pix, ox = sl - Math.ceil(sl / g) * g, oy = st - Math.ceil(st / g) * g;
  Object.assign(L, { vw, vh, f, sl, st, pix, ox, oy, lw: Math.ceil((vw - ox) / pix), lh: Math.ceil((vh - oy) / pix),
    k: Math.round((sl - ox) / pix), kt: Math.round((st - oy) / pix), mobile: vw < 820, z: Math.min(vw / 1440, vh / 900) });
  Object.assign($('#film-wrap').style, { left: sl + 'px', top: st + 'px', width: 1600 * f + 'px', height: 900 * f + 'px' });
}
layout();

/* ---------- intro film: plays faster than the original cut ---------- */
let film = null;
try { film = amBox($('#film'), null, null); } catch (e) { console.warn(e); }
const TT = film ? film.TT : 29, CLIP_DONE = film ? film.T_CLIP + film.CLIP_END : 25.7;
let ft = 0, filmDone = false, last = performance.now();
// the intro always plays to the end; the page does not scroll until it has
try { history.scrollRestoration = 'manual'; } catch (e) {}
scrollTo(0, 0);
const stopScroll = (e) => { if (!filmDone) e.preventDefault(); };
addEventListener('wheel', stopScroll, { passive: false });
addEventListener('touchmove', stopScroll, { passive: false });
addEventListener('keydown', (e) => { if (!filmDone && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) e.preventDefault(); });
if (RM) ft = TT;

/* ---------- the house: a small cut-away model behind the box ---------- */
// house-local plan coordinates (x right, y back); the house sits behind the box, scaled down like a model
const HOUSE = { x: -70, y: 480, s: .64 };
const hs = () => L.mobile ? { x: -65, y: 470, s: .39 } : HOUSE;
const DEV = [
  { x: 870, y: 60, rot: -25, lx: 0, ly: 0 },     // heat pump: outside, next to the house
  { x: -430, y: 286, lx: 0, ly: 0 },             // inverter: utility room, back wall
  { x: 400, y: 286, lx: 0, ly: 0 },              // wallbox: garage, back wall
  { x: -180, y: 220, lx: 0, ly: 0 },             // battery storage: utility room, on the floor
  { x: -596, y: -30, rot: 90, lx: 0, ly: 0 },    // energy manager: utility room, left wall (next to the meter)
];
DEV.forEach((d, i) => {
  const b = document.createElement('button'); b.className = 'dev off'; b.type = 'button'; b.tabIndex = -1;
  b.addEventListener('click', () => pickDevice(i)); $('#labels').append(b); d.label = b; d.s = '';
});

/* ---------- 3D ---------- */
let G = null, glowM = null;
async function boot3D() {
  let THREE;
  try { THREE = await import('https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js'); } catch (e) { return fail(); }
  const canvas = $('#gl');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false }); } catch (e) { return fail(); }
  THREE.ColorManagement.enabled = false;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setPixelRatio(1);

  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 9000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3b3f45, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-550, 1100, 830); scene.add(sun);
  const C = (h) => new THREE.Color(h);
  const lam = (h) => new THREE.MeshLambertMaterial({ color: C(h) });
  const basic = (h) => new THREE.MeshBasicMaterial({ color: C(h) });
  const tp = (x, y, z) => new THREE.Vector3(x, z, -y);   // plan (x right, y back, z up) -> three

  /* the box, same measures as the film */
  const { W, Dp, H, R, BEZ, LED3 } = film ? film.dims : { W: 460, Dp: 320, H: 120, R: 70, BEZ: 16, LED3: [] };
  const rr = (w, d, r) => { const s = new THREE.Shape(), x = w / 2, y = d / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
  const box = new THREE.Group(); scene.add(box);
  const bodyG = new THREE.ExtrudeGeometry(rr(W, Dp, R), { depth: H, bevelEnabled: false, curveSegments: 14 }); bodyG.rotateX(-Math.PI / 2);
  box.add(new THREE.Mesh(bodyG, [lam('#111215'), lam('#3B3F45')]));
  const scrG = new THREE.ShapeGeometry(rr(W - 2 * BEZ, Dp - 2 * BEZ, R - BEZ), 14);
  { const p = scrG.attributes.position, uv = scrG.attributes.uv, sw = W - 2 * BEZ, sh = Dp - 2 * BEZ; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / sw + .5, p.getY(i) / sh + .5); }
  scrG.rotateX(-Math.PI / 2);
  const scrT = new THREE.CanvasTexture(document.createElement('canvas'));
  scrT.magFilter = scrT.minFilter = THREE.NearestFilter; scrT.generateMipmaps = false;
  const scr = new THREE.Mesh(scrG, new THREE.MeshBasicMaterial({ color: 0xffffff, map: scrT })); scr.position.y = H + .8; box.add(scr);
  box.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(rr(W, Dp, R).getPoints(14).map((p) => new THREE.Vector3(p.x, H + 1, -p.y))), new THREE.LineBasicMaterial({ color: C('#5A5F67') })));
  const ledM = [basic('#004225'), basic('#004225'), lam('#17191C')];
  LED3.forEach((s3, i) => box.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s3.map((q) => tp(q[0], q[1] * 1.012 - 1.5, q[2]))), 48, 3.4, 5), ledM[i])));
  // a green glow on the floor under the box
  { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(0,66,37,.95)'); gr.addColorStop(.45, 'rgba(0,66,37,.4)'); gr.addColorStop(1, 'rgba(0,66,37,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.CircleGeometry(430, 40), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = .5; m.scale.set(1.25, 1, 1); m.material.opacity = 0; scene.add(m); glowM = m.material; }
  const PORT = tp(W / 2 - R + R * Math.cos(-Math.PI / 4) + 6, -Dp / 2 + R + R * Math.sin(-Math.PI / 4) - 6, 34);

  /* the house, cut open at the front: gable walls, the back half of the roof with PV, utility room left, garage right */
  const room = new THREE.Group(), roomIn = new THREE.Group(); room.add(roomIn); scene.add(room);
  room.position.copy(tp(HOUSE.x, HOUSE.y, 0)); room.scale.setScalar(HOUSE.s);
  const hb = (w, h, d, col, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(col)); m.position.copy(tp(x, y, z + h / 2)); roomIn.add(m); return m; };
  const HW = 640, HD = 330, EAVE = 330, RIDGE = 560;
  hb(2 * HW, 24, 2 * HD, '#2E3136', 0, 0, -24);                    // floor slab
  hb(2 * HW, EAVE, 28, '#24272B', 0, HD - 14, 0);                  // back wall
  hb(24, EAVE - 40, 2 * HD - 28, '#3B3F45', 20, 0, 0);             // partition: utility room | garage
  { // gable walls: a house outline on the left and the right
    const sh = new THREE.Shape(); sh.moveTo(-HD, 0); sh.lineTo(HD, 0); sh.lineTo(HD, EAVE); sh.lineTo(0, RIDGE); sh.lineTo(-HD, EAVE); sh.closePath();
    const gg = new THREE.ExtrudeGeometry(sh, { depth: 28, bevelEnabled: false }); gg.rotateY(Math.PI / 2);
    [-HW, HW - 28].forEach((x) => { const m = new THREE.Mesh(gg, lam('#2E3136')); m.position.set(x, 0, 0); roomIn.add(m);
      const edge = new THREE.Line(new THREE.BufferGeometry().setFromPoints([[-HD, EAVE], [0, RIDGE], [HD, EAVE]].map(([z, y]) => new THREE.Vector3(x + 14, y + 2, z))), new THREE.LineBasicMaterial({ color: C('#6A6F77') })); roomIn.add(edge); });
    // the back half of the roof, from the ridge down to the back eave, with PV modules on it
    const len = Math.hypot(HD, RIDGE - EAVE), ang = Math.atan2(RIDGE - EAVE, HD);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2 * HW + 40, 14, len + 30), lam('#3B3F45'));
    roof.position.set(0, (RIDGE + EAVE) / 2 + 8, -HD / 2); roof.rotation.x = -ang; roomIn.add(roof);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const p = new THREE.Mesh(new THREE.BoxGeometry(250, 8, 150), lam(j ? '#141518' : '#1C1E22')); p.position.set(-420 + i * 280, 0, 0);
      const holder = new THREE.Group(); holder.position.copy(roof.position); holder.rotation.x = -ang; holder.add(p); p.position.y = 12; p.position.z = -110 + j * 170; roomIn.add(holder); }
  }
  hb(260, 14, 220, '#3B3F45', 860, 60, -14);                      // concrete pad outside for the heat pump
  // the car in the garage, side-on so it reads as a car
  { const car = new THREE.Group(); car.position.set(330, 0, 60); roomIn.add(car);
    const cb = (w, h, d, col, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof col === 'string' ? lam(col) : col); m.position.set(x, y + h / 2, z); car.add(m); return m; };
    cb(500, 100, 220, '#B9BBB8', 0, 40, 0);                         // body
    cb(280, 90, 200, '#8C9093', -20, 140, 0);                       // cabin
    cb(250, 60, 204, '#141518', -20, 155, 0);                       // windows
    cb(10, 50, 206, '#8C9093', -20, 155, 0);                        // B pillar
    cb(12, 26, 60, basic('#FFFFFF'), 246, 92, 70); cb(12, 26, 60, basic('#FFFFFF'), 246, 92, -70);   // headlights
    [[-160, 1], [160, 1], [-160, -1], [160, -1]].forEach(([x, s]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(52, 52, 40, 16), lam('#141518')); w.rotation.x = Math.PI / 2; w.position.set(x, 52, s * 100); car.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 42, 10), lam('#6A6F77')); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); car.add(hub); }); }

  /* devices: simple blocky models */
  const add = (g, w, h, d, col, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof col === 'string' ? lam(col) : col); m.position.set(x, y + h / 2, z); g.add(m); return m; };
  const lamp = () => basic('#004225');
  const models = [
    (g, Ls) => { // heat pump outdoor unit
      add(g, 520, 380, 200, '#E2E1DA', 0, 30, 0); add(g, 480, 30, 160, '#8C9093', 0, 0, 0);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(135, 135, 8, 28), lam('#24272B')); fan.rotation.x = Math.PI / 2; fan.position.set(-70, 220, 102); g.add(fan);
      [110, 75, 40].forEach((r) => { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 4, 4, 28), lam('#8C9093')); t.position.set(-70, 220, 107); g.add(t); });
      add(g, 120, 170, 6, '#B9BBB8', 170, 130, 102); Ls.push(add(g, 40, 14, 6, lamp(), 170, 330, 104));
      return [0, 60, 100];
    },
    (g, Ls) => { // inverter
      add(g, 300, 400, 120, '#ECEBE5', 0, 110, 0);
      for (let i = 0; i < 4; i++) add(g, 10, 360, 110, '#B9BBB8', i < 2 ? -160 - i * 14 : 160 + (i - 2) * 14, 130, -5);
      add(g, 130, 60, 6, '#141518', 0, 400, 62); Ls.push(add(g, 20, 12, 6, lamp(), 100, 420, 62));
      add(g, 30, 110, 30, '#4A4E55', -60, 0, 0); add(g, 30, 110, 30, '#4A4E55', 60, 0, 0);
      return [0, 40, 40];
    },
    (g, Ls) => { // wallbox, with its cable coiled
      add(g, 260, 360, 110, '#8C9093', 0, 150, 0); add(g, 210, 300, 6, '#4A4E55', 0, 180, 56);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(52, 7, 4, 24), lamp()); ring.position.set(0, 380, 62); g.add(ring); Ls.push(ring);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(70, 11, 5, 22), lam('#141518')); coil.position.set(190, 240, -20); coil.rotation.y = Math.PI / 2; g.add(coil);
      add(g, 22, 150, 22, '#3B3F45', 0, 0, 40);
      return [0, 40, 40];
    },
    (g, Ls) => { // battery storage: three modules on a base
      add(g, 360, 40, 220, '#24272B', 0, 0, 0);
      for (let i = 0; i < 3; i++) { add(g, 330, 120, 200, '#6A6F77', 0, 44 + i * 126, 0); add(g, 330, 6, 202, '#4A4E55', 0, 160 + i * 126, 0); Ls.push(add(g, 110 - i * 30, 14, 6, lamp(), -90 + i * -15, 100 + i * 126, 102)); }
      add(g, 330, 90, 200, '#8C9093', 0, 422, 0); add(g, 80, 40, 6, '#141518', 100, 450, 102);
      return [0, 30, 110];
    },
    (g, Ls) => { // energy manager: cabinet with DIN-rail modules
      add(g, 380, 320, 110, '#E2E1DA', 0, 120, 0); add(g, 340, 14, 10, '#8C9093', 0, 270, 56);
      [[-130, '#F4F3EE'], [-50, '#F4F3EE'], [30, '#141518'], [110, '#F4F3EE']].forEach(([x, c]) => add(g, 70, 120, 40, c, x, 220, 60));
      Ls.push(add(g, 14, 14, 6, lamp(), 30, 320, 82));
      const ant = add(g, 10, 160, 10, '#24272B', 160, 440, 30); ant.rotation.z = -.2;
      return [0, 30, 40];
    },
  ];
  DEV.forEach((d, i) => {
    const g = new THREE.Group(), inner = new THREE.Group(); g.add(inner); d.lamps = [];
    d.port = new THREE.Vector3(...models[i](inner, d.lamps)); d.port.y += 200;
    g.position.copy(tp(d.x, d.y, 0)); g.rotation.y = (d.rot || 0) * D2R;
    g.scale.setScalar(.5); inner.scale.y = .001; roomIn.add(g);
    d.g = g; d.inner = inner; d.top = new THREE.Vector3(0, 560, 0); d.a = Math.atan2(d.y, d.x) / D2R;
  });
  scene.updateMatrixWorld(true);
  const portOf = (d) => d.port.clone().applyMatrix4(d.g.matrixWorld);

  /* a clean data link from the box to the active device: a dashed arc of pixels */
  const N = 44;
  const mk = (col) => { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(10, 10, 10), basic(col), N); m.count = 0; scene.add(m); return m; };
  const link = { out: mk('#2C9667'), back: mk('#B7D2C2'), k: 0, to: -1, N };

  /* retro pass: render small, then dither to the film's palette */
  const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true });
  const PAL = ['#F4F3EE', '#ECEBE5', '#E2E1DA', '#D6D5CE', '#B9BBB8', '#8C9093', '#6A6F77', '#4A4E55', '#3B3F45', '#2E3136', '#24272B', '#1C1E22', '#141518', '#0C0D0F', '#004225', '#B7D2C2', '#E3EBE6', '#FFFFFF', '#2C9667'].map((h) => C(h));
  const post = new THREE.ShaderMaterial({
    uniforms: { tex: { value: rt.texture }, pal: { value: PAL }, lo: { value: new THREE.Vector2() }, bgc: { value: new THREE.Vector2() }, bgr: { value: 300 }, dk: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D tex; uniform vec3 pal[19]; uniform vec2 lo; uniform vec2 bgc; uniform float bgr; uniform float dk; varying vec2 vUv;
      const float B[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
      void main(){
        vec2 p = vec2(floor(gl_FragCoord.x), lo.y - 1. - floor(gl_FragCoord.y));
        vec4 s = texture2D(tex, vUv);
        float d = length(p - bgc) / bgr;
        vec3 bg = d < .6 ? mix(vec3(.973,.969,.953), vec3(.957,.953,.933), d / .6) : mix(vec3(.957,.953,.933), vec3(.902,.898,.875), clamp((d - .6) / .4, 0., 1.));
        bool dot = mod(p.x, 8.) == 4. && mod(p.y, 8.) == 4.;
        if (dot) bg = vec3(.886,.882,.855);
        int i = int(mod(p.y, 4.)) * 4 + int(mod(p.x, 4.));
        if ((B[i] + .5) / 16. < dk) {   // the ground dissolves pixel by pixel into the dark
          bg = d < .6 ? mix(vec3(.110,.118,.133), vec3(.078,.082,.094), d / .6) : mix(vec3(.078,.082,.094), vec3(.047,.051,.059), clamp((d - .6) / .4, 0., 1.));
          if (dot) bg = vec3(.141,.153,.169);
        }
        vec3 c = s.rgb + bg * (1. - s.a);
        c += ((B[i] + .5) / 16. - .5) * 22. / 255.;
        float bd = 1e9; vec3 best = pal[0];
        for (int k = 0; k < 19; k++) { vec3 q = c - pal[k]; float dd = 2.*q.r*q.r + 4.*q.g*q.g + 3.*q.b*q.b; if (dd < bd) { bd = dd; best = pal[k]; } }
        gl_FragColor = vec4(best, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const pscene = new THREE.Scene(), pcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  pscene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post));

  function resize() {
    renderer.setSize(L.lw, L.lh, false);
    Object.assign(canvas.style, { left: L.ox + 'px', top: L.oy + 'px', width: L.lw * L.pix + 'px', height: L.lh * L.pix + 'px' });
    rt.setSize(L.lw, L.lh);
    post.uniforms.lo.value.set(L.lw, L.lh);
    post.uniforms.bgc.value.set(L.k + 800 / 3, L.kt + 450 / 3);
  }
  resize();

  canvas.style.opacity = '1';
  G = { THREE, renderer, scene, cam, box, room, roomIn, link, ledM, scrT, PORT, rt, post, pscene, pcam, resize, tp, portOf };
  setScreen(film ? film.CLIP_END : 0);
}
function fail() { body.classList.add('nogl'); G = null; }
function setScreen(u) {
  if (!G || !film) return false;
  const c = film.screen(u, 2); if (!c) return false;
  G.scrT.image = c; G.scrT.needsUpdate = true; return true;
}

/* ---------- camera states ---------- */
// th: turn (deg), el: elevation (deg), s: px per unit (times the film scale f), t: plan target, ax/ay: target position on screen
const TOP = () => ({ th: 0, el: 90, s: 2.42, t: [0, 0, 60], ax: .5, ay: .5 });
// the box is the focus: big in the foreground, the house as a model behind it
const boxSF = () => L.mobile ? Math.min(.7 * L.vw / 460, .4 * L.vh / 320) : Math.min(.32 * L.vw / 460, .38 * L.vh / 320);
function heroState() {
  return { th: 0, el: L.mobile ? 42 : 44, s: boxSF() / L.f, t: [0, L.mobile ? 230 : 0, 60], ax: .5, ay: L.mobile ? .56 : .8 };
}
function devState(i) {
  const d = DEV[i], h = hs(), wx = h.x + d.x * h.s, wy = h.y + d.y * h.s, k = L.mobile ? 1.05 : 1.2;
  const tx = L.mobile ? clamp(wx * .55, -40, 40) : wx * .55;
  return { th: 0, el: L.mobile ? 44 : 46, s: boxSF() * k / L.f, t: [tx, L.mobile ? wy * .5 : wy * .45, 60], ax: .5, ay: L.mobile ? .55 : .58 };
}
const STATES = {
  ov: () => ({ th: 0, el: L.mobile ? 46 : 52, s: boxSF() * .92 / L.f, t: [0, L.mobile ? 230 : 0, 60], ax: .5, ay: L.mobile ? .56 : .8 }),
  lock: () => STATES.how(),
  how: () => ({ th: 0, el: 64, s: boxSF() * (L.mobile ? 1.25 : 1.75) / L.f, t: [0, 0, 120], ax: .5, ay: .5 }),
  why: () => ({ th: 0, el: 64, s: boxSF() * (L.mobile ? 1.25 : 1.75) / L.f, t: [0, 0, 120], ax: .5, ay: .5 }),
  end: () => ({ th: 0, el: 90, s: boxSF() * (L.mobile ? 1.25 : 1.75) / L.f, t: [0, 0, 120], ax: .5, ay: .5 }),
};
const stateFor = (k) => k === 'hero' ? heroState() : k[0] === 'd' ? devState(+k[1]) : STATES[k]();

function mixState(a, b, k) {
  const dth = ((b.th - a.th) % 360 + 540) % 360 - 180;
  return { th: a.th + dth * k, el: lerp(a.el, b.el, k), s: lerp(a.s, b.s, k), t: a.t.map((v, i) => lerp(v, b.t[i], k)), ax: lerp(a.ax, b.ax, k), ay: lerp(a.ay, b.ay, k) };
}
function applyCam(st) {
  const { cam, tp } = G, th = st.th * D2R, el = Math.min(st.el, 89.98) * D2R;
  const T0 = tp(...st.t);
  cam.position.copy(T0).addScaledVector(tp(Math.sin(th) * Math.cos(el), -Math.cos(th) * Math.cos(el), Math.sin(el)), 4000);
  cam.up.copy(tp(-Math.sin(th) * Math.sin(el), Math.cos(th) * Math.sin(el), Math.cos(el)));
  cam.lookAt(T0);
  const sp = st.s * L.f, cx = st.ax * L.vw - L.ox, cy = st.ay * L.vh - L.oy, w = L.lw * L.pix, h = L.lh * L.pix;
  cam.left = -cx / sp; cam.right = (w - cx) / sp; cam.top = cy / sp; cam.bottom = -(h - cy) / sp; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
}

/* ---------- hero: turn the box, click devices ---------- */
const H = { align: false, sel: -1, vy: 0, vp: 0, drag: false, idle: 0, fault: -1, nextFault: 2.5, faultOrder: [2, 3, 0, 4, 1], fo: 0, work: 0 };
const yawQ = (deg) => new G.THREE.Quaternion().setFromAxisAngle(new G.THREE.Vector3(0, 1, 0), deg * D2R);
const hero = $('#hero');
let px0 = 0, py0 = 0, moved = 0, handStart = 0, handT = -1;
hero.addEventListener('pointerdown', (e) => {
  if (!G || !filmDone || handT >= 0 && handT < 2.6) return;
  H.drag = true; H.align = false; moved = 0; px0 = e.clientX; py0 = e.clientY; hero.classList.add('drag');
  if (e.pointerType === 'mouse') hero.setPointerCapture(e.pointerId);
});
hero.addEventListener('pointermove', (e) => {
  if (!H.drag) return;
  const dx = e.clientX - px0, dy = e.pointerType === 'mouse' ? e.clientY - py0 : 0; px0 = e.clientX; py0 = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
  rotateBy(dx * .45, dy * .45); H.vy = dx * .45 * 60; H.vp = dy * .45 * 60; H.idle = 0;
});
const endDrag = (e) => {
  if (!H.drag) return; H.drag = false; hero.classList.remove('drag');
  if (moved < 6 && e) { H.align = true; H.vy = H.vp = 0; clickAt(e.clientX, e.clientY); }
};
hero.addEventListener('pointerup', endDrag); hero.addEventListener('pointercancel', () => endDrag(null));

function rotateBy(dYaw, dPitch) {
  const { THREE, box, cam } = G;
  const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
  box.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dYaw * D2R).multiply(new THREE.Quaternion().setFromAxisAngle(right, dPitch * D2R))).normalize();
}
const disp = $('#disp'), dbody = $('#disp .body'), dtag = $('#disp .tag');
function inLang(x, y) {   // the EN/DE switch on the box's display
  if (!disp.classList.contains('on') || disp.style.visibility === 'hidden') return null;
  for (const s of $$('#disp .lang span')) { const r = s.getBoundingClientRect(); if (x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4) return s.dataset.lang; }
  return null;
}
function clickAt(x, y) {
  const l = inLang(x, y); if (l) { setLang(l); return; }
  const { THREE, cam, box } = G;
  const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(((x - L.ox) / (L.lw * L.pix)) * 2 - 1, -((y - L.oy) / (L.lh * L.pix)) * 2 + 1), cam);
  if (rc.intersectObject(box, true).length) return;   // a click on the box only straightens it
  const hit = DEV.findIndex((d) => d.inner.scale.y > .5 && rc.intersectObject(d.g, true).length);
  if (hit >= 0) pickDevice(hit);
}
// outside the hero the sections lie over the display; the language switch is found by position
document.addEventListener('click', (e) => { if (e.target.closest('#hero,a,button')) return; const l = inLang(e.clientX, e.clientY); if (l) setLang(l); });
document.addEventListener('pointermove', (e) => { if (!e.target.closest('a,button')) document.documentElement.style.cursor = inLang(e.clientX, e.clientY) ? 'pointer' : ''; });

let replayT = -1;
function replay() { if (replayT < 0 && film) replayT = 0; }
function pickDevice(i) {
  if (scrollY > innerHeight * .4) { if (!unlocked) return; $(`[data-k="d${i}"]`).scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'center' }); return; }
  H.sel = i; H.work = 0; H.idle = 0; H.align = true; H.vy = H.vp = 0;
  if (H.fault === i) H.fault = -1;
}

/* ---------- scroll ---------- */
const secs = [hero, ...$$('main .ch')];
let KS = [];
function keyframes() {
  const mid = (el) => { const r = el.getBoundingClientRect(); return r.top + scrollY + r.height / 2; };
  return secs.filter((el) => el.offsetHeight > 0).map((el, i) => ({ y: i === 0 ? innerHeight / 2 : mid(el), k: i === 0 ? 'hero' : el.dataset.k }));   // locked: hidden chapters drop out
}
function storyAt(y) {
  let i = 0; while (i < KS.length - 2 && y > KS[i + 1].y) i++;
  const a = KS[i], b = KS[i + 1], u = clamp((y - a.y) / (b.y - a.y));
  return { st: mixState(stateFor(a.k), stateFor(b.k), sm(clamp((u - .2) / .6))), k: u < .5 ? a.k : b.k, firm: 1 - Math.min(u, 1 - u) * 2 };
}

/* ---------- the display on the box ---------- */
let dispT = 0;
function showDisp(key) {
  disp.classList.remove('on'); if (!key) return;
  const big = key.endsWith('b'), k = key.slice(0, -1), ls = lines(k, big);
  if (!ls) return;
  disp.classList.toggle('big', big); disp.classList.toggle('ok', k === 'open');
  dbody.innerHTML = ls.map((x, i) => `<span class="l ${x[1]}" style="animation-delay:${(i * .36 + .15).toFixed(2)}s"></span>`).join('') +
    (k === 'lock' ? `<span class="l g pwl" style="animation-delay:${(ls.length * .36 + .15).toFixed(2)}s"></span>` : '') + '<span class="cur"></span>';
  $$('.l', dbody).forEach((el, i) => { el.textContent = ls[i] ? ls[i][0] || ' ' : ' '; });
  if (k === 'lock') pwShow();
  let fit = 1; dbody.style.setProperty('--k', 1);
  while (fit > .62 && dbody.scrollHeight > dbody.clientHeight + 1) { fit -= .04; dbody.style.setProperty('--k', fit.toFixed(2)); }
  dtag.textContent = k[0] === 'd' ? T[lang].ex : 'AMICITY';
  dispT = performance.now(); disp.dataset.n = ls.length;
  requestAnimationFrame(() => disp.classList.add('on'));
}
const solvedAfter = () => (+disp.dataset.n - 1) * .36 + .6;   // seconds until the last line has typed
const SC = [[-214, -144], [214, -144], [-214, 144]];
function placeDisp() {
  const { THREE, box, cam } = G;
  const n = new THREE.Vector3(0, 1, 0).applyQuaternion(box.quaternion), v = new THREE.Vector3(); cam.getWorldDirection(v);
  disp.style.visibility = -n.dot(v) > .25 ? 'visible' : 'hidden';
  const P = SC.map(([x, z]) => { const p = new THREE.Vector3(x, 120.8, z).applyMatrix4(box.matrixWorld).project(cam); return [L.ox + (p.x + 1) / 2 * L.lw * L.pix, L.oy + (1 - p.y) / 2 * L.lh * L.pix]; });
  const m = [(P[1][0] - P[0][0]) / 428, (P[1][1] - P[0][1]) / 428, (P[2][0] - P[0][0]) / 288, (P[2][1] - P[0][1]) / 288, P[0][0], P[0][1]];
  disp.style.transform = `matrix(${m.map((x) => x.toFixed(4)).join(',')})`;
}

/* ---------- the access code, typed on the display ---------- */
// a real (invisible) input lies over the display, so phones open their keyboard; the display shows the code as dots
const pw = $('#pw');
let pwMsg = 0, pwBusy = false;
function pwShow() {
  const el = $('.pwl', dbody); if (!el) return;
  el.textContent = performance.now() < pwMsg ? T[lang].wrong : '› ' + '•'.repeat(Math.min(pw.value.length, 16)) + (pwBusy ? ' …' : '');
  el.classList.toggle('w', performance.now() < pwMsg);
}
function placePw() {
  const on = !unlocked && dispKey.startsWith('lock') && disp.style.visibility !== 'hidden';
  pw.classList.toggle('on', on);
  if (!on) { if (document.activeElement === pw) pw.blur(); return; }
  const r = dbody.getBoundingClientRect();
  Object.assign(pw.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  if (!L.mobile && document.activeElement !== pw && performance.now() - dispT > 600) pw.focus({ preventScroll: true });
  if (pwMsg && performance.now() >= pwMsg) { pwMsg = 0; pwShow(); }
}
async function tryCode() {
  if (pwBusy || !pw.value.trim()) return;
  pwBusy = true; pwShow();
  try { await unlock(pw.value); pw.value = ''; pw.blur(); dispKey = ''; }
  catch (e) { pwMsg = performance.now() + 1600; pw.value = ''; }
  pwBusy = false; pwShow();
}
pw.addEventListener('input', () => { pwMsg = 0; pwShow(); });
pw.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); tryCode(); } });
$('#pwform').addEventListener('submit', (e) => { e.preventDefault(); tryCode(); });

/* ---------- the loop ---------- */
let t3 = 0, lastK = '';
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; t3 += dt;

  // 1. the film, faster than the original cut: 1.8x while the box is drawn, 2.4x while the logo plays
  if (!filmDone) {
    if (film) { if (film.frame(Math.min(ft, TT))) ft += dt * (ft < 11.5 ? 1.8 : 2.4); if (ft >= CLIP_DONE) ft = TT; }
    else ft = TT;
    if (ft >= TT && (!film || film.frame(TT))) {
      if (G && setScreen(film ? film.CLIP_END : 0)) { filmDone = true; handT = 0; handStart = now; }
      else if (G === null && body.classList.contains('nogl')) { filmDone = true; body.classList.remove('intro'); body.classList.add('live', 'dark'); }
    }
  }

  if (G) {
    const { box, link, ledM, THREE } = G;
    if (!KS.length) KS = keyframes();
    const story = storyAt(scrollY + innerHeight / 2), sk = story.k;
    const inHero = scrollY < innerHeight * .35;
    body.classList.toggle('scrolled', scrollY > 40);

    // 2. hand-over: the film's last frame, the 3D box in the same pose, the ground turns dark, the camera turns to the room
    let st;
    if (!filmDone) st = TOP();
    else {
      if (handT >= 0) {
        handT = (now - handStart) / 1000;
        if (handT > .05 && $('#film-wrap').style.opacity !== '0') $('#film-wrap').style.opacity = '0';
        if (handT > .5 && body.classList.contains('intro')) { body.classList.remove('intro'); body.classList.add('live'); KS = keyframes(); }
        if (handT > 1.1) body.classList.add('dark');
      }
      const h = RM || handT < 0 ? 1 : eio(clamp((handT - .7) / 2.2));
      st = h < 1 && scrollY < 4 ? mixState(TOP(), story.st, h) : story.st;
      if (handT > 3.2) handT = -1;
    }
    { const h = hs(); G.room.position.copy(G.tp(h.x, h.y, 0)); G.room.scale.setScalar(h.s); }
    applyCam(st);
    G.post.uniforms.dk.value = !filmDone ? 0 : handT < 0 ? 1.01 : Math.ceil(clamp((handT - .8) / 1.2) * 8) / 8 * 1.01;
    if (glowM) glowM.opacity = Math.min(1, G.post.uniforms.dk.value);

    // the room rises once the camera turns, and sinks again for the last chapters
    const rise = filmDone ? clamp((handT < 0 ? 9 : handT) - 1.2) : 0;
    const roomOn = inHero || sk === 'hero' || sk === 'lock' || sk === 'how' || sk === 'ov' || sk[0] === 'd';
    DEV.forEach((d, i) => {
      d.v = d.v === undefined ? 1 : clamp(d.v + (roomOn ? dt * 2.5 : -dt * 3));
      const k = Math.min(clamp(rise * 2.2 - i * .25), d.v);
      d.inner.scale.y = Math.max(.001, Math.ceil(eio(k) * 8) / 8); d.g.visible = k > 0;
    });
    G.room.userData.v = clamp((G.room.userData.v ?? 1) + (roomOn ? dt * 2.5 : -dt * 3));
    { const k = Math.min(clamp(rise * 1.6), G.room.userData.v); G.roomIn.scale.y = Math.max(.001, Math.ceil(eio(k) * 8) / 8); G.room.visible = k > 0; }

    // 3. hero: a device reports a fault now and then; clicking it, or turning the box to it, starts the troubleshooting
    let active = -1;
    if (filmDone && rise >= 1 && inHero) {
      H.nextFault -= dt;
      if (H.fault < 0 && H.sel < 0 && H.nextFault <= 0) { H.fault = H.faultOrder[H.fo++ % 5]; H.nextFault = 9; }
      if (!H.drag) H.idle += dt;
      if (H.sel >= 0) { H.work += dt; if (H.work > solvedAfter() + 4.5) { H.sel = -1; H.nextFault = 2; } }
      active = H.sel;
    } else if (!inHero) { active = sk[0] === 'd' ? +sk[1] : sk === 'ov' ? 99 : -1; }

    // device states for the labels and their lamps
    const solved = dispKey && (now - dispT) / 1000 > solvedAfter();
    DEV.forEach((d, i) => {
      d.s = active === i ? (solved && dispKey.startsWith('d' + i) ? 'ok' : 'work') : inHero && H.fault === i ? 'fault' : '';
      const blink = d.s === 'fault' && Math.floor(t3 * 2.5) % 2;
      d.lamps.forEach((m) => m.material.color.set(d.s === 'fault' ? (blink ? '#FFFFFF' : '#0C0D0F') : d.s === 'ok' ? '#2C9667' : '#004225'));
    });

    // 4. orientation
    if (!filmDone || handT >= 0 && handT < 1.2) box.quaternion.identity();
    else if (inHero) {
      if (!H.drag) {
        if (H.align) box.quaternion.slerp(yawQ(0), 1 - Math.exp(-dt * 6));   // a click anywhere straightens the box
        else if (Math.abs(H.vy) + Math.abs(H.vp) > 4) { rotateBy(H.vy * dt, H.vp * dt); const k = Math.exp(-dt * 7); H.vy *= k; H.vp *= k; }
      }
    } else { H.vy = H.vp = 0; box.quaternion.slerp(yawQ(0), 1 - Math.exp(-dt * 4)); }   // back to the front view once the page scrolls on
    box.updateMatrixWorld(true);

    // 5. one clean data link from the box to the active device (in the overview it visits each device in turn)
    G.scene.updateMatrixWorld(true);
    const to = active >= 0 && active < 5 ? active : active === 99 ? Math.floor(t3 / 1.6) % 5 : -1;
    if (to !== link.to) { link.to = to; link.k = 0; }
    if (to >= 0 && DEV[to].g.visible && DEV[to].inner.scale.y > .9) {
      link.k = clamp(link.k + dt * 1.8);
      const A = new THREE.Vector3(0, 128, 0).applyMatrix4(box.matrixWorld), B = G.portOf(DEV[to]);
      const n = Math.round(link.N * Math.ceil(eio(link.k) * 16) / 16), m4 = new THREE.Matrix4(), p = new THREE.Vector3();
      // two arcs: the box asks (upper, dashes run to the device), the device answers (lower, dashes run back)
      [[link.out, 240, 1], [link.back, 80, -1]].forEach(([mesh, lift, dir]) => {
        const M = A.clone().lerp(B, .5); M.y = Math.max(A.y, B.y) + lift;
        let c = 0;
        for (let j = 0; j < n; j++) {
          if (((j - dir * t3 * 10) % 4 + 4) % 4 >= 2.2) continue;
          const u = j / (link.N - 1), v = 1 - u;
          p.set(v * v * A.x + 2 * v * u * M.x + u * u * B.x, v * v * A.y + 2 * v * u * M.y + u * u * B.y, v * v * A.z + 2 * v * u * M.z + u * u * B.z);
          mesh.setMatrixAt(c++, m4.makeTranslation(p.x, p.y, p.z));
        }
        mesh.count = dir < 0 && link.k < 1 ? 0 : c; mesh.instanceMatrix.needsUpdate = true;
      });
    } else link.out.count = link.back.count = 0;

    // the box's LEDs pulse while it is connected
    const pulse = active >= 0 ? .5 + .5 * Math.sin(t3 * 6) : 1;
    ledM[0].color.set(pulse > .5 ? '#004225' : '#2C9667'); ledM[1].color.set(pulse > .25 ? '#004225' : '#2C9667');

    // the logo replays after a click on the box, and when the last chapter comes up
    if (sk === 'end' && lastK !== 'end') replay();
    lastK = sk;
    if (replayT >= 0) { replayT += dt * 1.8; setScreen(Math.min(replayT, film.CLIP_END)); if (replayT > film.CLIP_END + .6) replayT = -1; }

    // 6. the display
    const sf = st.s * L.f;
    let key = '';
    if (filmDone && (handT < 0 || handT > 2.6) && replayT < 0) {
      if (inHero) key = H.sel >= 0 && unlocked ? 'd' + H.sel : 'hero';   // locked: only the data link, no diagnosis
      else if (story.firm > .25) key = sk === 'lock' ? (unlocked ? 'open' : 'lock') : sk;
    }
    if (key) key += key === 'hero' || key === 'ov' || key === 'end' || sf < .6 ? 'b' : 'l';
    if (key !== dispKey) { dispKey = key; showDisp(key); }
    placeDisp(); placePw();

    // labels over the devices
    DEV.forEach((d, i) => {
      const v = d.top.clone().applyMatrix4(d.g.matrixWorld).project(G.cam);
      const hw = (d.label.offsetWidth || 120) / 2, x = clamp(L.ox + (v.x + 1) / 2 * L.lw * L.pix + d.lx, hw + 6, L.vw - hw - 6), y = L.oy + (1 - v.y) / 2 * L.lh * L.pix + d.ly;
      const vis = filmDone && d.inner.scale.y > .9 && v.x > -1.05 && v.x < 1.05 && v.y > -1 && v.y < 1.1 && (L.mobile ? d.s || sk === 'd' + i : inHero || sk === 'ov' || sk === 'd' + i || d.s);
      d.label.classList.toggle('off', !vis);
      d.label.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`;
      if (d.label.dataset.s !== d.s) d.label.dataset.s = d.s;
    });

    G.box.visible = filmDone; if (!filmDone) G.room.visible = false;   // during the film only the ground is drawn here
    // render small, dither, show
    G.renderer.setRenderTarget(G.rt); G.renderer.setClearColor(0x000000, 0); G.renderer.clear(); G.renderer.render(G.scene, G.cam);
    G.renderer.setRenderTarget(null); G.renderer.render(G.pscene, G.pcam);
  }
  requestAnimationFrame(frame);
}

addEventListener('resize', () => { layout(); if (G) G.resize(); KS = []; if (film && !filmDone) film.frame(Math.min(ft, TT)); });
setLang(lang);
try { const c = sessionStorage.getItem('amicity-code'); if (c) unlock(c).catch(() => sessionStorage.removeItem('amicity-code')); } catch (e) {}
boot3D().finally(() => { last = performance.now(); requestAnimationFrame(frame); });
