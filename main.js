(() => {
'use strict';
const T = THREE, $ = id => document.getElementById(id);
const R = (a, b) => a + Math.random() * (b - a), PICK = a => a[(Math.random() * a.length) | 0];
const CL = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const angLerp = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const H = 4.2; /* interior wall / ceiling height */

/* ================= AUDIO (all synthesized) ================= */
const SFX = (() => {
  let ctx, out, nb;
  function init() {
    if (!ctx) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ctx = new A(); out = ctx.createGain(); out.gain.value = .55; out.connect(ctx.destination);
      nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function tone(type, f0, f1, dur, vol, delay = 0) {
    if (!ctx) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .05);
  }
  function noise(ft, fq, dur, vol, delay = 0, q = 1) {
    if (!ctx) return; const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = nb; f.type = ft; f.frequency.value = fq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
  }
  return {
    init,
    step() { tone('sine', R(260, 340), R(110, 150), .1, .2); },
    scribble() { noise('bandpass', R(1800, 3600), .09, .3, 0, 4); },
    boing() { tone('sine', 140, 520, .5, .4); tone('triangle', 280, 1040, .45, .15); },
    poof() { noise('lowpass', 900, .45, .7); tone('sine', 500, 120, .3, .2); },
    chime() { [880, 1175, 1568].forEach((f, i) => tone('triangle', f, f * 1.001, .35, .22, i * .09)); },
    squeak() { tone('sawtooth', 700, 1500, .14, .07); tone('sawtooth', 1500, 900, .18, .07, .14); },
    whistle() { for (let i = 0; i < 3; i++) tone('sine', 2700, 3000, .16, .25, i * .2); },
    slam() { noise('lowpass', 600, .35, .9); tone('sine', 110, 40, .45, .9); tone('triangle', 2400, 2200, .9, .08); },
    shutter() { noise('highpass', 3500, .05, .6); noise('highpass', 2200, .07, .6, .09); },
    pop() { tone('square', 400, 900, .1, .12); },
    buzz() { tone('sawtooth', 220, 110, .35, .2); }
  };
})();

/* ================= SHARED GEOMETRY / MATERIALS ================= */
const G = {
  box: new T.BoxGeometry(1, 1, 1), sph: new T.SphereGeometry(.5, 16, 12), cap: new T.CapsuleGeometry(.14, .28, 4, 8),
  cyl: new T.CylinderGeometry(.5, .5, 1, 16), cone: new T.ConeGeometry(.5, 1, 16, 1, true), circ: new T.CircleGeometry(.45, 16),
  ring: new T.TorusGeometry(.12, .02, 6, 14), band: new T.TorusGeometry(.5, .06, 6, 18),
  crown: new T.SphereGeometry(.56, 16, 10, 0, Math.PI * 2, 0, Math.PI * .4), hair: new T.SphereGeometry(.52, 16, 10, 0, Math.PI * 2, 0, Math.PI * .46),
  oct: new T.OctahedronGeometry(.4), tor: new T.TorusGeometry(.5, .06, 8, 24), plane: new T.PlaneGeometry(1, 1)
};
const MC = {};
const M = (c, o) => { const k = c + (o ? JSON.stringify(o) : ''); return MC[k] || (MC[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .78, metalness: .025 }, o || {}))); };
const GOLD = M('#ffc83d', { emissive: '#5a3d00' });
const SHADOW = new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .22, depthWrite: false });
const TC = {};
function patTex(p, a, b) {
  const k = p + a + b; if (TC[k]) return TC[k];
  const c = cv(64, 64), x = c.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, 64, 64); x.fillStyle = b;
  if (p === 'stripes') for (let i = 0; i < 64; i += 16) x.fillRect(0, i + 4, 64, 8);
  else if (p === 'dots') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(8 + i * 16 + (j % 2) * 8, 8 + j * 16, 4, 0, 7); x.fill(); }
  else if (p === 'checks') for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) x.fillRect(i * 16, j * 16, 16, 16);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(2, 2); return TC[k] = t;
}
function checkerTex(a, b, n) {
  const c = cv(128, 128), x = c.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, 128, 128); x.fillStyle = b; x.fillRect(0, 0, 64, 64); x.fillRect(64, 64, 64, 64);
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(n[0], n[1]); return t;
}

/* ================= CHUBBY CHIBI BUILDER ================= */
const SH = ['#e53935', '#1e88e5', '#43a047', '#fdd835', '#fb8c00', '#8e24aa', '#00acc1', '#f06292', '#6d4c41', '#eceff1', '#7cb342', '#3949ab', '#26a69a', '#ff7043'];
const PA = ['#37474f', '#1565c0', '#5d4037', '#212121', '#6a8caf', '#8d6e63', '#455a64', '#a1887f', '#2e7d32'];
const HAIR = ['#2b1b12', '#5a3825', '#1b1918', '#b5651d', '#d9b44a', '#7a3b1e'];
const SKIN = ['#f4cfae', '#e8b890', '#c98f65', '#f7dcc4', '#a86f48'];
function randOutfit() {
  const pat = PICK(['solid', 'solid', 'stripes', 'stripes', 'dots', 'checks']); let s1 = PICK(SH), s2 = PICK(SH); if (s2 === s1) s2 = '#1b1918';
  return { police: false, skin: PICK(SKIN), shirt: s1, shirt2: s2, pat, type: PICK(['tee', 'tee', 'hoodie']), pants: PICK(PA), shorts: Math.random() < .3,
    shoe: PICK(['#e53935', '#eceff1', '#1b1918', '#795548', '#1e88e5']), hair: PICK(HAIR), hat: PICK(['none', 'none', 'beanie', 'capBack', 'capFront', 'bucket']), hatC: PICK(SH), glasses: Math.random() < .3 };
}
const POLICE = { police: true, skin: '#f1c9a5', shirt: '#1f2f56', pat: 'solid', pants: '#17233f', shoe: '#111111', hair: '#2b1b12', hat: 'none', type: 'tee' };
const MP = {};
function shirtMat(o) {
  if (o.police || o.pat === 'solid') return M(o.shirt);
  const k = o.pat + o.shirt + o.shirt2; return MP[k] || (MP[k] = new T.MeshLambertMaterial({ map: patTex(o.pat, o.shirt, o.shirt2) }));
}
function shadeOf(h) { const c = new T.Color(h); c.multiplyScalar(.8); return '#' + c.getHexString(); }
function buildChibi(c) {
  const g = c.g, o = c.o; while (g.children.length) g.remove(g.children[0]);
  const rig = new T.Group(); g.add(rig); c.rig = rig;
  const sh = new T.Mesh(G.circ, SHADOW); sh.rotation.x = -Math.PI / 2; sh.position.y = .03; sh.scale.set(1.5, 1.5, 1.5); g.add(sh);
  const add = (geo, mat, x, y, z, sx, sy, sz, par) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); (par || rig).add(m); return m; };
  const skin = M(o.skin), pm = M(o.pants), sm = shirtMat(o), hair = M(o.hair), dark = M('#1b1918'), hoodie = !o.police && o.type === 'hoodie';
  add(G.sph, sm, 0, .78, 0, 1, 1.05, .85); add(G.sph, pm, 0, .46, 0, .9, .5, .78); add(G.sph, skin, 0, 1.62, 0, 1, .9, .95);
  add(G.sph, M('#eab08e'), 0, 1.55, .48, .14, .12, .12); add(G.box, M('#7a3b2e'), 0, 1.47, .45, .1, .018, .02);
  [-1, 1].forEach(s => {
    add(G.sph, skin, s * .5, 1.6, 0, .14, .24, .2); add(G.sph, dark, s * .17, 1.65, .43, .12, .16, .1);
    const b = add(G.box, o.police ? dark : hair, s * .17, 1.76, .44, .15, .032, .03); b.rotation.z = o.police ? s * .3 : -s * .08;
  });
  const leg = s => {
    const p = new T.Group(); p.position.set(s * .2, .54, 0); rig.add(p);
    if (o.shorts && !o.police) { add(G.cap, pm, 0, -.14, 0, 1, .6, 1, p); add(G.cyl, skin, 0, -.34, 0, .22, .26, .22, p); } else add(G.cap, pm, 0, -.26, 0, 1, 1, 1, p);
    add(G.sph, M(o.shoe), 0, -.46, .07, .34, .22, .5, p); return p;
  };
  c.legL = leg(-1); c.legR = leg(1);
  const arm = s => {
    const p = new T.Group(); p.position.set(s * .55, 1.12, 0); p.rotation.z = -s * .12; rig.add(p);
    add(G.cap, hoodie ? sm : skin, 0, -.3, 0, .85, .95, .85, p); add(G.sph, skin, 0, -.58, 0, .26, .26, .26, p);
    if (!hoodie) add(G.sph, sm, 0, -.08, 0, .34, .3, .34, p); return p;
  };
  c.armL = arm(-1); c.armR = arm(1);
  if (hoodie) {
    const h = add(G.tor, sm, 0, 1.2, -.05, .72, .72, .5); h.rotation.x = Math.PI / 2; add(G.box, M(shadeOf(o.shirt)), 0, .7, .41, .5, .2, .08);
    add(G.box, M('#fff'), -.09, 1.02, .41, .03, .2, .02); add(G.box, M('#fff'), .09, 1.02, .41, .03, .2, .02);
  }
  if (o.police) {
    add(G.cyl, M('#0c1530'), 0, 1.8, 0, 1.04, .09, 1.0); add(G.cyl, M('#1f2f56'), 0, 1.97, 0, 1.16, .26, 1.1);
    const v = add(G.box, M('#111'), 0, 1.8, .52, .5, .035, .3); v.rotation.x = .15;
    add(G.box, GOLD, 0, 1.97, .56, .13, .15, .03); add(G.box, GOLD, .24, .98, .37, .1, .13, .03);
    add(G.cyl, M('#cfd8dc'), -.14, .9, .4, .06, .1, .06); add(G.box, M('#cfd8dc'), -.14, .98, .4, .01, .1, .01);
    const bt = add(G.tor, M('#111'), 0, .6, 0, .94, .94, .9); bt.rotation.x = Math.PI / 2; add(G.box, M('#cfd8dc'), 0, .6, .41, .12, .1, .03);
    add(G.box, dark, 0, 1.505, .47, .22, .05, .04); add(G.box, M('#27407a'), -.2, 1.05, .38, .16, .14, .05); add(G.box, M('#27407a'), .2, 1.05, .38, .16, .14, .05);
  } else {
    if (o.hat !== 'beanie') { const h = add(G.hair, hair, 0, 1.64, -.03, 1.02, .92, 1); h.rotation.x = -.3; }
    const hc = M(o.hatC || '#e53935');
    if (o.hat === 'beanie') { add(G.crown, hc, 0, 1.64, 0, 1, .9, 1); const b = add(G.band, hc, 0, 1.79, 0, 1, 1, .95); b.rotation.x = Math.PI / 2; }
    if (o.hat === 'capBack' || o.hat === 'capFront') { add(G.crown, hc, 0, 1.64, 0, 1, .9, 1); add(G.box, hc, 0, 1.8, o.hat === 'capFront' ? .5 : -.5, .5, .04, .34); }
    if (o.hat === 'bucket') { add(G.cyl, hc, 0, 1.92, 0, .92, .22, .92); add(G.cyl, hc, 0, 1.82, 0, 1.38, .04, 1.38); }
    if (o.glasses) { [-1, 1].forEach(s => add(G.ring, dark, s * .17, 1.65, .46, 1.7, 1.7, 1.7)); add(G.box, dark, 0, 1.66, .47, .1, .02, .02); }
  }
  c.sack = add(G.sph, M('#e6b422'), 0, .85, -.5, .5, .6, .4); c.sack.visible = !!c.hasLoot;
}
function mkChar(o, kind) { const c = { g: new T.Group(), o, kind, x: 0, z: 0, rot: 0, ph: Math.random() * 6, spd: 0, sit: false, hidden: false, jail: false, hasLoot: false, stun: 0, lastSg: 0 }; buildChibi(c); return c; }
function animChar(c, dt) {
  if (c.sit) { c.legL.rotation.x = c.legR.rotation.x = -1.4; c.armL.rotation.x = c.armR.rotation.x = -.5; c.rig.position.y = -.28; c.rig.rotation.z = 0; return; }
  const k = c.spd > .05 ? CL(c.spd / 3, .5, 1.7) : 0; c.ph += dt * c.spd * 3.6; const s = Math.sin(c.ph) * k;
  c.legL.rotation.x = s * .7; c.legR.rotation.x = -s * .7; c.armL.rotation.x = -s * .6; c.armR.rotation.x = s * .6;
  c.rig.position.y = Math.abs(Math.sin(c.ph)) * .09 * k; c.rig.rotation.z = Math.sin(c.ph) * .05 * k;
  if (c.grab > 0) { c.grab -= dt; c.armL.rotation.x = c.armR.rotation.x = -1.6; }
  if (c.scrib) c.armR.rotation.x = -1.3 + Math.sin(performance.now() * .025) * .5;
}

/* ================= RENDERER ================= */
const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
const cam = new T.PerspectiveCamera(45, 1, .1, 200);
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
function setCamMode(fov) { if (cam.fov !== fov) { cam.fov = fov; cam.near = fov > 50 ? .12 : .1; cam.clearViewOffset(); cam.updateProjectionMatrix(); } }

/* ================= POLICE LINEUP ROOM ================= */
const lineup = new T.Scene(), LU = { char: null, spin: 0, tspin: 0, red: null, blue: null, siren: null };
function buildLineup() {
  const L = lineup, m = (g, mat, x, y, z, sx, sy, sz) => { const o = new T.Mesh(g, mat); o.position.set(x, y, z); o.scale.set(sx || 1, sy || 1, sz || 1); L.add(o); return o; };
  const B = (w, h, d, col, x, y, z) => m(G.box, M(col), x, y, z, w, h, d);
  L.background = new T.Color('#241e1a'); L.add(new T.HemisphereLight('#ffe6bd', '#3a2a20', .95));
  const spot = new T.SpotLight('#ffd99a', 2.6, 60, .7, .6); spot.position.set(0, 12, 8); spot.target.position.set(0, 2, 2); L.add(spot, spot.target);
  /* height chart wall: 3ft sits at y=.5, 1ft = .95 units; the big game title is HTML, so the wall only carries a small precinct sign */
  const ct = cv(1024, 576), x = ct.getContext('2d'); x.fillStyle = '#e9d9b0'; x.fillRect(0, 0, 1024, 576);
  const gr = x.createRadialGradient(512, 300, 60, 512, 300, 560); gr.addColorStop(0, 'rgba(255,255,255,.4)'); gr.addColorStop(1, 'rgba(60,40,20,.35)'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 576);
  x.fillStyle = x.strokeStyle = '#4a3b2c'; x.textAlign = 'center'; x.font = 'bold 44px Arial'; x.fillText('\u2605 POLICE PRECINCT \u2605', 512, 255); x.font = 'bold 60px Arial'; x.fillText('LINEUP', 512, 318);
  x.textAlign = 'left';
  for (let f = 3; f <= 6; f += .5) {
    const yw = .5 + (f - 3) * .95, py = (9 - yw) / 9 * 576, maj = f % 1 === 0;
    x.fillRect(90, py - (maj ? 2 : 1), 844, maj ? 4 : 2); x.font = 'bold ' + (maj ? 24 : 18) + 'px Arial';
    const lab = maj ? f + 'ft' : Math.floor(f) + "'6\""; x.fillText(lab, 14, py + 8); x.fillText(lab, 944, py + 8);
  }
  m(new T.PlaneGeometry(16, 9), new T.MeshLambertMaterial({ map: new T.CanvasTexture(ct) }), 0, 4.5, -1);
  m(new T.PlaneGeometry(14, 9), M('#d9c79c'), -15, 4.5, -1); m(new T.PlaneGeometry(14, 9), M('#d9c79c'), 15, 4.5, -1);
  const wc = cv(256, 256), wx = wc.getContext('2d'); wx.fillStyle = '#a8743f'; wx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { wx.fillStyle = `rgba(${60 + i * 8},30,10,.${2 + (i % 3)})`; wx.fillRect(i * 32, 0, 30, 256); wx.fillStyle = '#5b3a1a'; wx.fillRect(i * 32 + 30, 0, 2, 256); }
  const wt = new T.CanvasTexture(wc); wt.wrapS = wt.wrapT = T.RepeatWrapping; wt.repeat.set(4, 2);
  const fl = m(G.plane, new T.MeshLambertMaterial({ map: wt }), 0, 0, 3.5, 30, 10, 1); fl.rotation.x = -Math.PI / 2;
  B(30, .3, 9, '#6b4a2a', 0, -.16, 3.5);
  const nc = cv(1024, 102), nx = nc.getContext('2d'); nx.fillStyle = '#fffbe8'; nx.font = 'bold 80px Arial'; nx.textAlign = 'center';
  for (let i = 0; i < 5; i++) nx.fillText(String(i + 1), 512 + (i - 2) * 204.8, 82);
  const nm = m(G.plane, new T.MeshBasicMaterial({ map: new T.CanvasTexture(nc), transparent: true }), 0, .03, 5.4, 15, 1.5, 1); nm.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 5; i++) { const e = m(G.circ, new T.MeshBasicMaterial({ color: '#2b1a0c', transparent: true, opacity: .5 }), (i - 2) * 3, .03, 2.2, 2.6, 1.3, 1); e.rotation.x = -Math.PI / 2; }
  for (let i = 0; i < 3; i++) { const lx = (i - 1) * 6.5; B(.05, 1.4, .05, '#222', lx, 7.6, .5); m(new T.ConeGeometry(.8, .5, 14), M('#2b2b2b'), lx, 6.9, .5); m(G.sph, new T.MeshBasicMaterial({ color: '#ffe9a8' }), lx, 6.7, .5, .45, .3, .45); }
  [-4, 0, 4].forEach(bz => B(30, .35, .5, '#3a3430', 0, 8.4, bz - 1));
  m(G.box, M('#333'), 2.4, 7.9, -.4, 1, .3, .6); LU.siren = new T.Group(); LU.siren.position.set(2.4, 8.2, -.4); L.add(LU.siren);
  const rs = new T.Mesh(G.sph, new T.MeshBasicMaterial({ color: '#ff3040' })), bs = new T.Mesh(G.sph, new T.MeshBasicMaterial({ color: '#3a6bff' }));
  rs.position.x = -.3; bs.position.x = .3; rs.scale.set(.5, .5, .5); bs.scale.set(.5, .5, .5); LU.siren.add(rs, bs);
  LU.red = new T.PointLight('#ff2030', 1.4, 16); LU.blue = new T.PointLight('#2a50ff', 1.4, 16); LU.red.position.set(1.5, 7, 1); LU.blue.position.set(3.3, 7, 1); L.add(LU.red, LU.blue);
  const bc = cv(256, 320), bxx = bc.getContext('2d'); bxx.fillStyle = '#b98a54'; bxx.fillRect(0, 0, 256, 320);
  bxx.fillStyle = '#fffbe8'; bxx.fillRect(40, 30, 100, 130); bxx.fillStyle = '#222'; bxx.font = 'bold 22px Arial'; bxx.fillText('WANTED', 48, 60); bxx.beginPath(); bxx.arc(90, 105, 26, 0, 7); bxx.fill();
  bxx.fillStyle = '#f7e36a'; bxx.fillRect(160, 40, 70, 70); bxx.fillStyle = '#fff'; bxx.fillRect(50, 190, 80, 90); bxx.fillRect(150, 170, 80, 110);
  m(G.plane, new T.MeshLambertMaterial({ map: new T.CanvasTexture(bc) }), 10.6, 4.4, -.95, 3, 3.75, 1); B(3.2, .15, .1, '#5b3a1a', 10.6, 6.35, -.9); B(3.2, .15, .1, '#5b3a1a', 10.6, 2.45, -.9);
  B(1.6, 2.6, 1, '#8a929a', 7.9, 1.3, -.3); [.6, 1.3, 2].forEach(y => B(1.2, .05, .05, '#333', 7.9, y, .22));
  m(G.cyl, M('#f2f2f2'), 9.3, .6, -.3, .9, 1.2, .9); m(G.sph, M('#8fc9ff'), 9.3, 1.6, -.3, .8, .9, .8);
  [[-9, 3], [9.5, 3.4]].forEach(p => { m(new T.ConeGeometry(.5, 1.4, 12), M('#ff7a18'), p[0], .8, p[1]); B(1.1, .1, 1.1, '#ff7a18', p[0], .05, p[1]); m(G.cyl, M('#fff'), p[0], .6, p[1], .62, .22, .62); });
  B(1.8, 1.2, 1.2, '#a97c47', -10, .6, .2); B(1.3, .6, .8, '#8a6b3a', -10.1, 1.5, .2); for (let i = 0; i < 4; i++) m(G.sph, GOLD, -9.4 + i * .3, 1.25, 1 + (i % 2) * .15, .22, .22, .22);
  const idc = cv(128, 170), ix = idc.getContext('2d'); ix.fillStyle = '#cfd4d8'; ix.fillRect(0, 0, 128, 170); ix.fillStyle = '#222'; ix.font = 'bold 18px Arial';
  ['125', '156', '178', '188'].forEach((n, i) => { ix.fillText((i + 1) + '# ' + n, 14, 34 + i * 38); });
  m(G.plane, new T.MeshLambertMaterial({ map: new T.CanvasTexture(idc) }), -7.6, 2.4, -.9, 1.8, 2.4, 1);
  B(.12, 1.2, .12, '#555', 11.5, .6, 1); m(G.box, M('#222'), 11.5, 1.45, 1, .8, .5, .6); [-.6, 0, .6].forEach(a => { const lg = B(.07, 1.3, .07, '#6b4a2a', 11.5 + a * .6, .6, 1 + (a ? -.3 : .3)); lg.rotation.z = a * .3; });
  LU.char = mkChar(S.role === 'guard' ? POLICE : S.outfit, 'lineup'); LU.char.g.position.set(0, 0, 2.2); LU.char.g.scale.set(1.3, 1.3, 1.3); L.add(LU.char.g);
}
/* The lineup camera frames the wall from the floor up to just above the 6ft line, then shifts the image so
   that window sits exactly between the HTML title bar and the bottom panel. Nothing 3D ever draws under the title. */
function updateLineup(dt, t) {
  setCamMode(45);
  const w = innerWidth, h = innerHeight; let hd, pt;
  if (S.state === 'ended') { hd = $('mugtop').getBoundingClientRect().bottom; pt = $('mugbot').getBoundingClientRect().top; }
  else { hd = $('menutitle').getBoundingClientRect().bottom; pt = $('menupanel').getBoundingClientRect().top; }
  const avail = Math.max(140, pt - hd - 16), UH = 5.8, dist = CL(UH * h / avail / (2 * Math.tan(T.MathUtils.degToRad(cam.fov / 2))), 6, 34);
  cam.position.set(0, UH / 2, 2.2 + dist); cam.lookAt(0, UH / 2, 2.2);
  cam.setViewOffset(w, h, 0, -((hd + 8 + avail / 2) - h / 2), w, h);
  LU.spin = angLerp(LU.spin, LU.tspin, Math.min(1, dt * 8)); LU.char.g.rotation.y = LU.spin; LU.char.spd = 0;
  LU.siren.rotation.y = t * 5; LU.red.intensity = 1.2 + Math.sin(t * 8) * 1.2; LU.blue.intensity = 1.2 - Math.sin(t * 8) * 1.2;
}

/* ================= GAME STATE ================= */
const S = { state: 'menu', map: 'supermarket', role: 'thief', outfit: randOutfit() };
let W = null, GS = null, P = null;
const gameScene = new T.Scene();
const NPC_V = 2.3, D2 = Math.PI * 2;

/* ---------- collision & nav ---------- */
function blocked(x, z, r) {
  for (const b of W.boxes) { const cx = CL(x, b.x0, b.x1), cz = CL(z, b.z0, b.z1); if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true; }
  for (const c of W.circles) if ((x - c.x) ** 2 + (z - c.z) ** 2 < (r + c.r) ** 2) return true;
  return false;
}
/* height-aware test used only by the camera: objects shorter than the camera never block it, headers over doorways do */
function blockedAt(x, y, z, r) {
  for (const b of W.boxes) { if (y > b.h + .15) continue; const cx = CL(x, b.x0, b.x1), cz = CL(z, b.z0, b.z1); if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true; }
  for (const c of W.circles) { if (y > c.h + .15) continue; if ((x - c.x) ** 2 + (z - c.z) ** 2 < (r + c.r) ** 2) return true; }
  for (const b of W.over) { if (y < b.y0 - .15 || y > b.y1 + .15) continue; const cx = CL(x, b.x0, b.x1), cz = CL(z, b.z0, b.z1); if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return true; }
  return false;
}
function camClip(px, py, pz, dx, dy, dz, len) {
  let t = 0;
  while (t < len) { const n = t + .1, x = px + dx * n, y = py + dy * n, z = pz + dz * n; if (y > H - .25 || y < .3 || blockedAt(x, y, z, .3)) break; t = n; }
  return t < len ? Math.max(.25, t - .18) : len;
}
function resolve(o, r) {
  for (let k = 0; k < 2; k++) {
    for (const b of W.boxes) {
      const cx = CL(o.x, b.x0, b.x1), cz = CL(o.z, b.z0, b.z1), dx = o.x - cx, dz = o.z - cz, d2 = dx * dx + dz * dz;
      if (d2 < r * r) {
        if (d2 > 1e-6) { const d = Math.sqrt(d2), p = (r - d) / d; o.x += dx * p; o.z += dz * p; }
        else { const l = o.x - b.x0, rr = b.x1 - o.x, t = o.z - b.z0, bt = b.z1 - o.z, mn = Math.min(l, rr, t, bt); if (mn === l) o.x = b.x0 - r; else if (mn === rr) o.x = b.x1 + r; else if (mn === t) o.z = b.z0 - r; else o.z = b.z1 + r; }
      }
    }
    for (const c of W.circles) {
      const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), mr = r + c.r;
      if (d < mr) { if (d > 1e-4) { o.x = c.x + dx / d * mr; o.z = c.z + dz / d * mr; } else o.x += mr; }
    }
  }
}
function clear(ax, az, bx, bz, r) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / .4);
  for (let i = 1; i < n; i++) { const t = i / n; if (blocked(ax + (bx - ax) * t, az + (bz - az) * t, r)) return false; }
  return true;
}
function buildNav() {
  const N = W.nodes, inStall = (x, z) => x < -16 && z > 11.1;
  for (const [x0, x1, z0, z1] of W.rects) for (let x = x0 + 1.4; x <= x1 - 1.2; x += 3.4) for (let z = z0 + 1.4; z <= z1 - 1.2; z += 3.4) if (!blocked(x, z, .8) && !inStall(x, z)) N.push({ x, z, n: [] });
  [[-10, -12.4], [-10, -15.6], [-4.5, -12.4], [-4.5, -15.6], [14.4, 0], [17.6, 0], [-14.4, 7], [-17.6, 7]].forEach(p => { if (!blocked(p[0], p[1], .6)) N.push({ x: p[0], z: p[1], n: [] }); });
  for (let i = 0; i < N.length; i++) for (let j = i + 1; j < N.length; j++) {
    const a = N[i], b = N[j]; if (Math.hypot(a.x - b.x, a.z - b.z) <= 5.2 && clear(a.x, a.z, b.x, b.z, .42)) { a.n.push(j); b.n.push(i); }
  }
}
function nearestNode(x, z) { let b = 0, bd = 1e9; W.nodes.forEach((n, i) => { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; }
function route(ax, az, bx, bz) {
  const N = W.nodes, s = nearestNode(ax, az), e = nearestNode(bx, bz), prev = new Array(N.length).fill(-2); prev[s] = -1; const q = [s];
  for (let h = 0; h < q.length; h++) { const u = q[h]; if (u === e) break; for (const v of N[u].n) if (prev[v] === -2) { prev[v] = u; q.push(v); } }
  if (prev[e] === -2) return [{ x: bx, z: bz }];
  const p = []; let u = e; while (u !== -1) { p.push(N[u]); u = prev[u]; } p.reverse(); return p;
}
function goTo(c, x, z) { c.path = route(c.x, c.z, x, z); c.path.push({ x, z }); c.pt = 0; }
function follow(c, dt, sp) {
  const p = c.path && c.path[0]; if (!p) return true;
  const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
  if (d < .35) { c.path.shift(); return c.path.length === 0; }
  const st = Math.min(d, sp * dt); c.x += dx / d * st; c.z += dz / d * st; c.rot = angLerp(c.rot, Math.atan2(dx, dz), Math.min(1, dt * 9)); resolve(c, .38); c.spd = sp; return false;
}
function moveToward(c, tx, tz, sp, dt) {
  const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz); if (d < .01) return;
  const st = Math.min(d, sp * dt); c.x += dx / d * st; c.z += dz / d * st; c.rot = angLerp(c.rot, Math.atan2(dx, dz), Math.min(1, dt * 10)); resolve(c, .38); c.spd = sp;
}

/* ---------- item & map builders ---------- */
function mkItem(name) {
  const g = new T.Group(), a = (geo, mat, x, y, z, sx, sy, sz) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m; };
  const DI = M('#7fe8ff', { emissive: '#1a6a80' });
  if (name === 'Golden Trophy') { a(G.cyl, GOLD, 0, .5, 0, .5, .4, .5); a(G.cyl, GOLD, 0, .2, 0, .12, .3, .12); a(G.box, GOLD, 0, .04, 0, .4, .08, .4); [-1, 1].forEach(s => a(new T.TorusGeometry(.13, .03, 6, 10), GOLD, s * .3, .5, 0, 1, 1, 1)); }
  else if (name === 'Diamond') a(G.oct, DI, 0, .5, 0, 1.2, 1.5, 1.2);
  else if (name === 'Diamond Necklace') { const t = a(new T.TorusGeometry(.3, .04, 6, 20), GOLD, 0, .5, 0, 1, 1, 1); t.rotation.x = Math.PI / 2; a(G.oct, DI, 0, .22, .3, .7, .9, .7); }
  else if (name === 'Golden Crown') { a(G.cyl, GOLD, 0, .22, 0, .7, .3, .7); for (let i = 0; i < 5; i++) { const an = i / 5 * D2; a(new T.ConeGeometry(.1, .3, 6), GOLD, Math.cos(an) * .3, .5, Math.sin(an) * .3, 1, 1, 1); } a(G.sph, M('#e53935'), 0, .42, 0, .22, .22, .22); }
  else if (name === 'Golden Banana') { const b = a(new T.TorusGeometry(.36, .1, 8, 16, Math.PI * .9), M('#ffe135', { emissive: '#665500' }), 0, .35, 0, 1, 1, 1); b.rotation.z = Math.PI * .55; a(G.sph, M('#5b3a1a'), -.3, .72, 0, .12, .12, .12); }
  else if (name === 'Golden Skull') { a(G.sph, GOLD, 0, .5, 0, .6, .55, .55); a(G.box, GOLD, 0, .22, .05, .3, .14, .3); a(G.sph, M('#222'), -.12, .52, .25, .14, .16, .1); a(G.sph, M('#222'), .12, .52, .25, .14, .16, .1); }
  else { a(G.cap, GOLD, 0, .5, 0, 1.4, 1.4, 1.4); a(G.sph, GOLD, 0, 1, 0, .32, .32, .32); }
  return g;
}
function buildMap(kind) {
  const sc = gameScene; while (sc.children.length) sc.remove(sc.children[0]);
  const mus = kind === 'museum';
  W = { kind, boxes: [], circles: [], over: [], rects: [[-16, 16, -14, 14], [-16, -2, -28, -14], [16, 30, -8, 8], [-28, -16, 2, 14]], ped: [], stalls: [], seats: [], nodes: [], cage: null, doorA: 1.5, doorT: 1.5, doorTimer: 0 };
  sc.background = new T.Color('#15120f'); sc.add(new T.HemisphereLight('#fff1d6', '#756b60', 1.25)); const sun = new T.DirectionalLight('#fff3dc', 1.35); sun.position.set(-8, 16, 10); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = -38; sun.shadow.camera.right = 38; sun.shadow.camera.top = 38; sun.shadow.camera.bottom = -38; sun.shadow.camera.near = .5; sun.shadow.camera.far = 55; sun.shadow.bias = -.00025; sun.shadow.normalBias = .025; sc.add(sun);
  const bx = (w, h, d, col, x, y, z, solid, mat) => { const m = new T.Mesh(G.box, mat || M(col)); m.scale.set(w, h, d); m.position.set(x, y, z); m.castShadow = !!solid; m.receiveShadow = true; sc.add(m); if (solid) W.boxes.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: y + h / 2 }); return m; };
  const cy = (r, h, col, x, y, z, solid, mat) => { const m = new T.Mesh(G.cyl, mat || M(col)); m.scale.set(r * 2, h, r * 2); m.position.set(x, y, z); m.castShadow = !!solid; m.receiveShadow = true; sc.add(m); if (solid) W.circles.push({ x, z, r: r + .05, h: y + h / 2 }); return m; };
  const sp = (d, col, x, y, z, mat) => { const m = new T.Mesh(G.sph, mat || M(col)); m.scale.set(d, d, d); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; sc.add(m); return m; };
  const floor = (r, mat) => { const m = new T.Mesh(G.plane, mat); m.rotation.x = -Math.PI / 2; m.scale.set(r[1] - r[0], r[3] - r[2], 1); m.position.set((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2); m.receiveShadow = true; sc.add(m); };
  floor(W.rects[0], new T.MeshLambertMaterial({ map: mus ? checkerTex('#efe6d6', '#cdbfa6', [16, 14]) : checkerTex('#f2e4c4', '#dcc08e', [16, 14]) }));
  floor(W.rects[1], M(mus ? '#5d6470' : '#9a948b')); floor(W.rects[2], mus ? M('#7fb08a') : new T.MeshLambertMaterial({ map: checkerTex('#3a3a80', '#5a4fa0', [7, 8]) }));
  floor(W.rects[3], new T.MeshLambertMaterial({ map: mus ? checkerTex('#c9805a', '#b8714c', [6, 6]) : checkerTex('#9fd3d0', '#8cc4c0', [6, 6]) }));
  /* full enclosed ceilings with recessed light panels (instanced: 3 draw calls for every lamp in the building) */
  const ceilM = new T.MeshLambertMaterial({ color: mus ? '#efe6d4' : '#f4efe4' });
  W.rects.forEach(r => { const m = new T.Mesh(G.plane, ceilM); m.rotation.x = Math.PI / 2; m.scale.set(r[1] - r[0], r[3] - r[2], 1); m.position.set((r[0] + r[1]) / 2, H, (r[2] + r[3]) / 2); sc.add(m); });
  const lp = []; W.rects.forEach(r => { const nx = Math.max(1, Math.round((r[1] - r[0]) / 6)), nz = Math.max(1, Math.round((r[3] - r[2]) / 6)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) lp.push([r[0] + (i + .5) * (r[1] - r[0]) / nx, r[2] + (j + .5) * (r[3] - r[2]) / nz]); });
  const inst = (geo, mat, fn) => {
    const im = new T.InstancedMesh(geo, mat, lp.length), mt = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), pos = new T.Vector3(), s3 = new T.Vector3();
    lp.forEach((p, i) => { fn(p, pos, e, s3); q.setFromEuler(e); mt.compose(pos, q, s3); im.setMatrixAt(i, mt); });
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; sc.add(im);
  };
  inst(G.plane, new T.MeshBasicMaterial({ color: '#fff4d0' }), (p, pos, e, s3) => { pos.set(p[0], H - .07, p[1]); e.set(Math.PI / 2, 0, 0); s3.set(1.4, 1.4, 1); });
  inst(G.box, M('#3a3632'), (p, pos, e, s3) => { pos.set(p[0], H - .03, p[1]); e.set(0, 0, 0); s3.set(1.8, .06, 1.8); });
  inst(G.circ, new T.MeshBasicMaterial({ color: '#ffe3a0', transparent: true, opacity: .09, blending: T.AdditiveBlending, depthWrite: false }), (p, pos, e, s3) => { pos.set(p[0], .04, p[1]); e.set(-Math.PI / 2, 0, 0); s3.set(5.4, 5.4, 1); });
  /* tall walls with baseboard + chair rail; doorways get a solid header so the room is sealed up to the ceiling */
  const trim = M(mus ? '#a88c66' : '#c79a5a'), rail = M(mus ? '#8a6f4a' : '#b5832e');
  const wall = (ax, f, a, b, mat) => {
    const t = .5, len = b - a, mid = (a + b) / 2, w = ax === 'x' ? len : t, d = ax === 'x' ? t : len, x = ax === 'x' ? mid : f, z = ax === 'x' ? f : mid;
    bx(w, H, d, 0, x, H / 2, z, true, mat); bx(w + .04, .45, d + .04, 0, x, .225, z, false, trim); bx(w + .04, .12, d + .04, 0, x, 1.25, z, false, rail);
  };
  const header = (ax, f, a, b, mat) => {
    const t = .5, len = b - a, mid = (a + b) / 2, w = ax === 'x' ? len : t, d = ax === 'x' ? t : len, x = ax === 'x' ? mid : f, z = ax === 'x' ? f : mid;
    bx(w, H - 3, d, 0, x, 3 + (H - 3) / 2, z, false, mat); W.over.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0: 3, y1: H });
  };
  const seg = (ax, f, a, b, gaps, mat) => { let s = a; for (const g of gaps.concat([[b, b]])) { if (g[0] > s) wall(ax, f, s, g[0], mat); s = g[1]; } gaps.forEach(g => header(ax, f, g[0], g[1], mat)); };
  const hallM = M(mus ? '#e8dcc4' : '#f3e7cf'), backM = M(mus ? '#8a93a3' : '#bdb5a8'), sideM = M(mus ? '#cfd8c8' : '#5a4fa0'), restM = M(mus ? '#d9967a' : '#bfe3e0');
  seg('x', -14, -16, 16, [[-12, -8], [-6, -3]], hallM); seg('x', 14, -16, 16, [], hallM); seg('z', 16, -14, 14, [[-2.5, 2.5]], hallM); seg('z', -16, -14, 14, [[5, 9]], hallM);
  seg('z', -16, -28, -14, [], backM); seg('z', -2, -28, -14, [], backM); seg('x', -28, -16, -2, [], backM);
  seg('x', -8, 16, 30, [], sideM); seg('x', 8, 16, 30, [], sideM); seg('z', 30, -8, 8, [], sideM);
  seg('x', 2, -28, -16, [], restM); seg('x', 14, -28, -16, [], restM); seg('z', -28, 2, 14, [], restM);
  bx(.55, .5, 3.6, '#2a9d8f', -16.3, 3.3, 7, false);
  /* pedestals */
  const names = mus ? ['Golden Statue', 'Golden Crown', 'Golden Skull', 'Diamond Necklace'] : ['Golden Trophy', 'Diamond', 'Golden Crown', 'Golden Banana'], pp = [[-7, -6], [7, -6], [-7, 6], [7, 6]];
  pp.forEach((p, i) => {
    const g = new T.Group(); g.position.set(p[0], 0, p[1]); sc.add(g);
    const a = (geo, mat, y, sx, sy, sz) => { const m = new T.Mesh(geo, mat); m.position.y = y; m.scale.set(sx, sy, sz); g.add(m); return m; };
    a(G.cyl, M('#a3202a'), .5, 1.7, 1, 1.7); const rm = a(G.tor, GOLD, 1, 1.7, 1.7, 1.7); rm.rotation.x = Math.PI / 2; a(G.cyl, M('#c8a24a'), 1.04, 1.8, .08, 1.8);
    a(G.cone, new T.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }), 2.5, 2.2, 3, 2.2);
    const ring = new T.Mesh(G.tor, new T.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: .8 })); ring.rotation.x = Math.PI / 2; ring.scale.set(2.8, 2.8, 2.8); ring.position.set(p[0], .06, p[1]); ring.visible = false; sc.add(ring);
    const item = mkItem(names[i]); item.position.set(p[0], 1.12, p[1]); item.scale.set(1.2, 1.2, 1.2); sc.add(item);
    W.circles.push({ x: p[0], z: p[1], r: 1, h: 1.2 }); W.ped.push({ x: p[0], z: p[1], name: names[i], item, ring, stolen: false, doodle: null });
    if (mus) { const rp = new T.Mesh(new T.TorusGeometry(1.6, .04, 6, 24), M('#b3261e')); rp.rotation.x = Math.PI / 2; rp.position.set(p[0], .5, p[1]); sc.add(rp); }
  });
  /* center jail cage */
  const cg = new T.Group(); sc.add(cg); const DK = M('#2b2b2f');
  const ca = (geo, mat, x, y, z, sx, sy, sz, par) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); (par || cg).add(m); return m; };
  ca(G.cyl, M('#6b5b4a'), 0, .05, 0, 4.8, .1, 4.8); ca(G.box, M('#8a5a2b'), 0, .3, -.5, 2.2, .35, .6);
  for (let i = 0; i < 20; i++) { const an = i / 20 * D2, a = Math.atan2(Math.sin(an), Math.cos(an)); if (Math.abs(a) < .42) continue; ca(G.cyl, DK, Math.cos(an) * 2.2, 1.25, Math.sin(an) * 2.2, .1, 2.5, .1); W.circles.push({ x: Math.cos(an) * 2.2, z: Math.sin(an) * 2.2, r: .16, h: 2.5 }); }
  [.15, 2.45].forEach(y => { const t = ca(G.tor, DK, 0, y, 0, 4.4, 4.4, 4.4); t.rotation.x = Math.PI / 2; }); ca(G.cyl, DK, 0, 2.55, 0, 4.7, .15, 4.7);
  const siren = ca(G.sph, new T.MeshBasicMaterial({ color: '#ff3040' }), 0, 2.95, 0, .7, .7, .7);
  const door = new T.Group(); door.position.set(Math.cos(-.42) * 2.2, 0, Math.sin(-.42) * 2.2); cg.add(door);
  [.25, .85, 1.45].forEach(z => ca(G.cyl, DK, 0, 1.25, z, .1, 2.5, .1, door)); ca(G.box, DK, 0, 2.4, .85, .08, .08, 1.8, door); ca(G.box, DK, 0, 1.2, .85, .08, .08, 1.8, door); ca(G.box, DK, 0, .2, .85, .08, .08, 1.8, door);
  W.circles.push({ x: 2.3, z: 0, r: .9, h: 2.5 }); W.cage = { door, siren };
  /* restroom stalls */
  const ST = M('#2fa39e'), WH = M('#f4f4f4');
  for (let i = 0; i <= 5; i++) { const xb = -27.6 + 2.2 * i; bx(.12, 1.9, 2.6, 0, xb, .95, 12.7, true, ST); }
  for (let i = 0; i < 5; i++) {
    const cx = -26.5 + 2.2 * i, xb = -27.6 + 2.2 * i, piv = new T.Group(); piv.position.set(xb + .06, 0, 11.4); sc.add(piv);
    const dm = new T.Mesh(G.box, M('#3cc0ba')); dm.scale.set(2, 1.8, .06); dm.position.set(1, .95, 0); piv.add(dm);
    cy(.3, .4, '#f4f4f4', cx, .25, 13.25, false, WH); bx(.55, .55, .2, 0, cx, .75, 13.8, false, WH); cy(.32, .06, '#ddd', cx, .47, 13.25, false);
    W.stalls.push({ i, cx, piv, ang: 0, hold: 0, occ: null, door: { x: cx, z: 10.7 } });
    W.seats.push({ type: 'stall', x: cx, z: 12.85, rot: Math.PI, stall: i, near: { x: cx, z: 10.7 }, exit: { x: cx, z: 10.3 }, rad: 1.9 });
  }
  [-26, -24, -22].forEach(x => { bx(.9, .9, .5, 0, x, .45, 2.6, true, WH); bx(.8, .9, .05, 0, x, 1.7, 2.27, false, M('#bfe9ff', { emissive: '#406070' })); });
  /* theme dressing */
  const goods = cv(256, 96), gx = goods.getContext('2d'); gx.fillStyle = '#d5d9dc'; gx.fillRect(0, 0, 256, 96);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 12; c++) { gx.fillStyle = PICK(SH); gx.fillRect(c * 21 + 2, r * 32 + 4, 17, 24); }
  const goodsM = new T.MeshLambertMaterial({ map: new T.CanvasTexture(goods) });
  const shelf = (x, z, w) => { bx(w, 1.9, 1.2, '#cfd3d6', x, .95, z, true); [1, -1].forEach(s => { const p = new T.Mesh(G.plane, goodsM); p.scale.set(w - .2, 1.6, 1); p.position.set(x, 1, z + s * .61); if (s < 0) p.rotation.y = Math.PI; sc.add(p); }); };
  const plant = (x, z) => { cy(.25, .4, '#8a5a2b', x, .2, z, true); sp(.8, '#2e8b3a', x, .85, z); };
  const crate = (x, z, s, c) => bx(s, s, s, c || '#c89b5e', x, s / 2, z, true);
  if (!mus) {
    shelf(-11, -8.5, 5); shelf(12, -9.5, 5); shelf(-10, 10.5, 5); shelf(12, 8.5, 4.5); shelf(0, -10.5, 5);
    bx(3, 1, 1.2, '#2a6fb0', 13.2, .5, 11.8, true); bx(.5, .5, .1, '#111', 13.2, 1.3, 11.8, false); [-4.5, -5.8, -7.1].forEach(z => bx(.9, 2, 1.2, PICK(['#e53935', '#1e88e5', '#fdd835']), -15.3, 1, z - 2, true)); plant(-13.5, -12.6); plant(14, -12.6);
    [[-14, -17], [-12, -16], [-8, -20], [-6, -23], [-11, -25], [-4, -17], [-13, -22], [-9, -26]].forEach(p => crate(p[0], p[1], R(1.2, 1.8)));
    bx(2.2, 1.4, 1.2, '#e6b422', -5, .7, -21, true); bx(.2, 2.4, .2, '#444', -3.6, 1.2, -21, false);
    for (let i = 0; i < 4; i++) { const z = -6.4 + i * 4.3; bx(.9, 2, 1.2, 0, 29.3, 1, z, true, M(['#e53935', '#1e88e5', '#43a047', '#fb8c00'][i])); bx(.05, .8, .8, 0, 28.82, 1.3, z, false, M('#99ffff', { emissive: '#33aa88' })); W.seats.push({ type: 'arcade', x: 27.9, z, rot: Math.PI / 2, near: { x: 27.9, z }, exit: { x: 26.6, z }, rad: 2.2 }); }
    [20, 23].forEach(x => bx(1.2, 2, .9, PICK(['#e53935', '#1e88e5']), x, 1, 7.3, true)); bx(2.8, .8, 1, '#c9b79c', 22, .4, -4, true); bx(2.8, .8, 1, '#c9b79c', 22, .4, 4, true);
  } else {
    [[-13, -10], [13, -10], [-13, 10], [13, 10]].forEach(p => cy(.5, H, '#f1eadb', p[0], H / 2, p[1], true));
    for (let i = 0; i < 5; i++) { const x = -11 + i * 5.5; bx(2, 1.3, .08, '#8a5a2b', x, 2.1, -13.7, false); bx(1.8, 1.1, .05, PICK(['#6a8caf', '#7aa65a', '#c97b4a', '#8a6fb0']), x, 2.1, -13.66, false); bx(2, 1.3, .08, '#8a5a2b', x, 2.1, 13.7, false); bx(1.8, 1.1, .05, PICK(['#6a8caf', '#7aa65a', '#c97b4a']), x, 2.1, 13.66, false); }
    bx(3, 1, 1.2, '#7a4a2a', 12, .5, 11.8, true);
    [[-12, -26], [-8, -26], [-4, -26]].forEach(p => { bx(1.2, 2.4, .9, '#555b66', p[0], 1.2, p[1], true); bx(.9, .5, .05, '#111', p[0], 1.6, p[1] + .46, false, M('#33ddff', { emissive: '#11aa77' })); });
    [[-12, -19], [-7, -19.5]].forEach(p => { bx(3, .8, 1.2, '#3a4150', p[0], .4, p[1], true); [-.9, 0, .9].forEach(o => bx(.7, .5, .06, 0, p[0] + o, 1.1, p[1] - .2, false, M('#33ddff', { emissive: '#11aa77' }))); });
    bx(1, 2, .8, '#8a93a3', -15.2, 1, -22, true); bx(1, 2, .8, '#8a93a3', -15.2, 1, -24, true);
    cy(1.7, .5, '#b9b2a0', 23, .25, 0, true); cy(1.4, .52, '#7fd0ff', 23, .26, 0, false); cy(.2, 1.2, '#b9b2a0', 23, .9, 0, false);
    [[20, -5], [26, 5]].forEach(p => { bx(.9, 1, .9, '#d9d2c3', p[0], .5, p[1], true); const m = new T.Mesh(G.cap, M('#efe9dd')); m.scale.set(2.2, 2.2, 2.2); m.position.set(p[0], 2, p[1]); sc.add(m); sp(.6, '#efe9dd', p[0], 3.2, p[1]); });
    [[23, -6.8], [23, 6.8]].forEach((p, i) => { bx(3, .5, .8, '#7a4a2a', p[0], .3, p[1], true); bx(3, .6, .1, '#7a4a2a', p[0], .8, p[1] + (i ? .4 : -.4), false); W.seats.push({ type: 'bench', x: p[0], z: p[1], rot: i ? Math.PI : 0, near: { x: p[0], z: p[1] + (i ? -1.2 : 1.2) }, exit: { x: p[0], z: p[1] + (i ? -1.4 : 1.4) }, rad: 2.2 }); });
    [[28, -6], [28, 6], [18, 6.2]].forEach(p => { cy(.25, 1, '#6b4a2a', p[0], .5, p[1], true); sp(1.6, '#3a8a4a', p[0], 1.8, p[1]); }); bx(1.2, 2, .9, '#e8a33a', 18.5, 1, -7.3, true);
  }

  /* supermarket world pass: fuller retail fixtures, stocked aisles and recognizable checkout/produce zones */
  if (!mus) {
    const steel = M('#59636b'), shelfTop = M('#d9dfe2'), shelfEdge = M('#8e999f');
    const packMats = ['#d94b3f','#e7b83e','#3e83bd','#62a66b','#a56ab3','#e58b3d'].map(c => M(c));
    const labelMat = M('#fff0c2'), darkGlass = M('#263c49', { emissive:'#142832' });
    const product = (x,y,z,w,h,d,mat,rot=0) => {
      const o = new T.Mesh(G.box, mat); o.scale.set(w,h,d); o.position.set(x,y,z); o.rotation.y=rot; sc.add(o); return o;
    };
    const stockedAisle = (x,z,len,seed=0) => {
      const depth=1.35, levels=[.38,.91,1.44];
      bx(1.25,2.15,len,0,x,1.075,z,true,steel);
      bx(1.32,.09,len+.12,0,x,2.13,z,false,shelfTop);
      [-1,1].forEach(side=>{
        bx(1.22,.075,len,0,x,.25,z+side*.42,false,shelfEdge);
        levels.forEach((y,li)=>{
          bx(1.18,.075,len,0,x,y,z+side*.43,false,shelfTop);
          const count=Math.floor(len/0.72);
          for(let k=0;k<count;k++){
            const pz=z-len/2+.42+k*.72;
            const mat=packMats[(k+li+seed)%packMats.length];
            const ph=.25+((k+seed)%3)*.045, pw=.28+((k+li)%2)*.06;
            product(x+side*.18,y+.12+ph/2,pz,pw,ph,.32,mat,((k%3)-1)*.035);
            if(k%2===0) product(x+side*.2,y+.12+ph+.035,pz,.16,.035,.34,labelMat);
          }
        });
      });
      [-1,1].forEach(side=>[-1,1].forEach(end=>{
        bx(.08,2.1,.08,0,x+side*.62,1.05,z+end*(len/2),false,shelfEdge);
      }));
    };
    // Four substantial grocery aisles; the valuable-display floor remains open in the center.
    stockedAisle(-13.1,-1.2,7.2,0);
    stockedAisle(-9.8,-1.2,7.2,1);
    stockedAisle(9.8,-1.2,7.2,2);
    stockedAisle(13.1,-1.2,7.2,3);
    // Branded aisle headers and suspended department signs.
    const aisleSign=(x,z,textColor,baseColor)=>{
      bx(2.5,.12,.16,baseColor,x,2.55,z,false);
      bx(2.15,.42,.08,textColor,x,2.82,z,false);
      bx(.08,.55,.08,0,x-1.05,2.82,z,false,steel);
      bx(.08,.55,.08,0,x+1.05,2.82,z,false,steel);
    };
    aisleSign(-13.1,-5.1,M('#fff4d6'),M('#b23b32'));
    aisleSign(-9.8,-5.1,M('#fff4d6'),M('#276b9d'));
    aisleSign(9.8,-5.1,M('#fff4d6'),M('#43834d'));
    aisleSign(13.1,-5.1,M('#fff4d6'),M('#a66a2a'));
    // Refrigerated wall: blue glass doors, metal frames, and stocked chilled goods.
    bx(.35,2.5,9.2,'#9aa8ad',-15.25,1.25,-7.2,true);
    for(let n=0;n<5;n++){
      const z=-11.0+n*1.85;
      bx(.07,2.12,1.62,0,-15.02,1.28,z,false,darkGlass);
      bx(.09,2.22,.07,0,-14.95,1.28,z-.84,false,shelfEdge);
      for(let k=0;k<3;k++){
        const cm=packMats[(n+k)%packMats.length];
        product(-14.75,.62+k*.57,z,.22,.32,.28,cm);
      }
      bx(.035,.5,.08,0,-14.91,1.25,z+.68,false,M('#d9edf0'));
    }
    // Produce island with visible fruit piles.
    bx(5.6,.72,2.0,'#8b552e',0,.36,11.7,true);
    bx(5.45,.12,1.88,'#d5b27a',0,.78,11.7,false);
    const fruitCols=['#d83b32','#e9b83e','#69a84f','#e98a35'];
    for(let row=0;row<3;row++) for(let col=0;col<7;col++){
      const x=-2.15+col*.7, z=11.15+row*.52;
      cy(.18,.3,fruitCols[(row+col)%fruitCols.length],x,.99,z,false);
      sp(.26,fruitCols[(row+col)%fruitCols.length],x,1.12,z);
    }
    // Checkout counters by the entrance side, with conveyor belts and POS screens.
    for(let n=0;n<3;n++){
      const x=-2.5+n*2.5, z=-12.6;
      bx(1.95,1.05,1.05,'#d5d9dc',x,.525,z,true);
      bx(1.55,.09,.72,'#30363b',x,.96,z-.08,false);
      bx(.55,.12,.42,'#242a30',x+.42,1.05,z+.18,false);
      bx(.34,.48,.08,'#242a30',x-.48,1.28,z-.2,false);
      bx(.29,.3,.035,'#46a9c7',x-.48,1.3,z-.15,false,M('#46a9c7',{emissive:'#174b60'}));
      bx(.22,.04,.18,'#f4efe4',x+.58,1.08,z-.2,false);
    }
    // Entrance welcome desk and branded feature display.
    bx(5.2,.85,.75,'#a64b31',0,.425,-15.1,true);
    bx(4.8,.12,.8,'#e5b85b',0,.91,-15.1,false);
    bx(2.6,.72,.08,'#f3d58b',0,1.35,-15.48,false);
    // Hanging lights and practical ceiling fixtures.
    for(let x=-12;x<=12;x+=6) for(let z=-10;z<=10;z+=10){
      bx(2.1,.08,.72,'#fff2c7',x,H-.18,z,false,M('#fff2c7',{emissive:'#bda66c'}));
    }
    // Extra store dressing: trolley bay, stacked cartons and wall-mounted department boards.
    for(let n=0;n<3;n++){
      const x=14.6, z=-12.0+n*1.25;
      bx(1.25,.08,.65,'#7f8b91',x,.55,z,true);
      bx(.08,.9,.08,'#7f8b91',x-.55,.98,z-.25,false);
      bx(.08,.9,.08,'#7f8b91',x+.55,.98,z-.25,false);
      cy(.12,.16,'#25292d',x-.42,.12,z-.2,false);
      cy(.12,.16,'#25292d',x+.42,.12,z-.2,false);
    }
    // Wall trim, posters and a large readable department board.
    bx(6.4,1.15,.12,'#344b57',0,3.15,14.55,false);
    bx(6.1,.82,.04,'#f2c15c',0,3.15,14.46,false);
    for(let n=0;n<4;n++) bx(1.15,.72,.05,0,-2.25+n*1.5,2.65,14.42,false,packMats[n]);
  }

  plant(-15, 12.8);
  buildNav(); return W;
}

/* ================= GAME LOGIC ================= */
const joy = { x: 0, y: 0, id: null, ox: 0, oy: 0 }, keys = {}; let sprintHeld = false;
const D = { on: false, t: 0, strokes: [], cur: null, col: '#111111', lastS: 0 };
const particles = [];
function toast(t, ms) { const e = $('toast'); e.textContent = t; e.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => e.style.opacity = 0, ms || 1800); }
function banner(h, s) { const b = $('banner'); b.innerHTML = h + '<small>' + s + '</small>'; b.style.opacity = 1; b.style.transform = 'scale(1)'; clearTimeout(banner.h); banner.h = setTimeout(() => { b.style.opacity = 0; b.style.transform = 'scale(1.2)'; }, 3600); }
function puff(x, z) {
  SFX.poof(); SFX.chime();
  for (let i = 0; i < 12; i++) { const m = new T.Mesh(G.sph, new T.MeshBasicMaterial({ color: PICK(['#ffffff', '#dddddd', '#cfd8dc']), transparent: true, opacity: .9, depthWrite: false })); const a = R(0, D2), r = R(.1, .6); m.position.set(x + Math.cos(a) * r, R(.5, 1.6), z + Math.sin(a) * r); m.scale.set(.5, .5, .5); gameScene.add(m); particles.push({ m, vx: Math.cos(a) * R(.5, 1.8), vz: Math.sin(a) * R(.5, 1.8), vy: R(.2, 1), life: .8, t: 0 }); }
}
function place(c, x, z, rot) { c.x = x; c.z = z; c.rot = rot || 0; }
function newNpc() { const c = mkChar(randOutfit(), 'npc'); const n = W.nodes[(Math.random() * W.nodes.length) | 0]; place(c, n.x, n.z, R(0, D2)); c.loop = [0, 1, 2, 3].map(() => (Math.random() * W.nodes.length) | 0); c.li = 0; c.wait = R(0, 2); return c; }
function exclaim() { const cc = cv(64, 64), x = cc.getContext('2d'); x.fillStyle = '#ff2a2a'; x.font = 'bold 60px Arial'; x.textAlign = 'center'; x.fillText('!', 32, 54); const s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cc), transparent: true, depthTest: false })); s.scale.set(1, 1, 1); s.position.y = 3.3; s.visible = false; return s; }
function defaultStrokes() {
  const cir = [], sm = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * D2; cir.push([.5 + Math.cos(a) * .36, .5 + Math.sin(a) * .36]); }
  for (let i = 0; i <= 8; i++) { const a = .2 + i / 8 * (Math.PI - .4); sm.push([.5 + Math.cos(a) * .2, .55 + Math.sin(a) * .16]); }
  const c = PICK(['#e53935', '#1e88e5', '#43a047', '#8e24aa']);
  return [{ c, w: .03, p: cir }, { c: '#111', w: .05, p: [[.38, .38], [.381, .381]] }, { c: '#111', w: .05, p: [[.62, .34], [.621, .341]] }, { c: '#111', w: .03, p: sm }, { c: '#e53935', w: .04, p: [[.5, .68], [.5, .78]] }];
}
function strokePath(ctx, st, size, extra) { ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = st.w * size + extra; ctx.strokeStyle = st.c; ctx.beginPath(); st.p.forEach((q, i) => i ? ctx.lineTo(q[0] * size, q[1] * size) : ctx.moveTo(q[0] * size, q[1] * size)); if (st.p.length === 1) ctx.lineTo(st.p[0][0] * size + .1, st.p[0][1] * size); ctx.stroke(); }
function cutoutTex(strokes) { const o = cv(256, 256), x = o.getContext('2d'); strokes.forEach(s => strokePath(x, Object.assign({}, s, { c: '#ffffff' }), 256, 16)); strokes.forEach(s => strokePath(x, s, 256, 0)); return new T.CanvasTexture(o); }
function plantDoodle(ped, strokes) {
  ped.item.visible = false; const m = new T.Mesh(G.plane, new T.MeshBasicMaterial({ map: cutoutTex(strokes), transparent: true, alphaTest: .05, side: T.DoubleSide }));
  m.scale.set(1.5, 1.5, 1); m.position.set(ped.x, 2.1, ped.z); m.rotation.order = 'YXZ'; m.rotation.x = -.25; gameScene.add(m); ped.doodle = m; ped.stolen = true; ped.ring.visible = false;
}

function startMatch() {
  SFX.init(); W = buildMap(S.map); particles.length = 0; setCamMode(62);
  GS = { t: 0, left: 120, over: false, endT: 0, chars: [], npcs: [], guards: [], thieves: [], jailN: 0, swapCh: 2, swapRegen: 0, stamina: 100, exhaust: false, grabCd: 0, target: null, yaw: Math.PI, pitch: .04, cd: 3.5, stats: { sprint: 0, hide: 0 }, alarm: null, ended: null, lastCaught: null };
  P = mkChar(S.role === 'guard' ? POLICE : S.outfit, 'player'); place(P, 0, 10.5, Math.PI); P.actNPC = false; GS.chars.push(P);
  for (let i = 0; i < 30; i++) { const n = newNpc(); GS.npcs.push(n); GS.chars.push(n); }
  if (S.role === 'thief') {
    for (let i = 0; i < 2; i++) { const g = mkChar(POLICE, 'guard'); const n = W.nodes[nearestNode(i ? 9 : -9, -2)]; place(g, n.x, n.z, 0); g.state = 'patrol'; g.alert = 0; g.path = null; g.wait = 0; g.mark = exclaim(); g.g.add(g.mark); GS.guards.push(g); GS.chars.push(g); }
    GS.target = W.ped[(Math.random() * 4) | 0]; GS.target.ring.visible = true;
    banner('MISSION: STEAL THE ' + GS.target.name.toUpperCase(), 'Look like a civilian. Drag the right side of the screen to look around!');
  } else {
    const ord = W.ped.slice().sort(() => Math.random() - .5);
    for (let i = 0; i < 3; i++) { const t = mkChar(randOutfit(), 'thief'); const n = W.nodes[(Math.random() * W.nodes.length) | 0]; place(t, n.x, n.z, 0); t.state = 'wait'; t.delay = R(3, 9) + i * 4; t.tgt = ord[i]; t.path = null; GS.thieves.push(t); GS.chars.push(t); }
    banner('CATCH THE 3 THIEVES!', 'Grab by hand. Wrong grab = -5 seconds. Drag the right side to look around!');
  }
  GS.chars.forEach(c => gameScene.add(c.g));
  $('menu').classList.add('hide'); $('mug').classList.add('hide'); $('hud').classList.remove('hide'); $('draw').classList.add('hide');
  const th = S.role === 'thief'; ['bAct', 'bSwap'].forEach(i => $(i).classList.toggle('hide', !th)); $('bMain').textContent = th ? 'STEAL' : 'GRAB BY HAND';
  S.state = 'play';
}

/* ---------- player ---------- */
function playerSus() {
  if (P.hidden) return 0; if (P.stealing) return 3; let s = 0;
  if (P.sprinting) s += 2; if (!P.actNPC && P.moving) s += 1; if (P.hasLoot && !P.actNPC) s += 1.5; if (P.sit && !P.hasLoot) s = 0; return s;
}
function nearSeat() { for (const s of W.seats) { if (Math.hypot(P.x - s.near.x, P.z - s.near.z) < s.rad) return s; } return null; }
function toggleAct() {
  if (GS.over || S.role !== 'thief' || P.stealing || P.jail) return; SFX.pop();
  if (P.sit) { const s = P.seat; P.sit = false; P.hidden = false; if (s.type === 'stall') { W.stalls[s.stall].occ = null; SFX.squeak(); } place(P, s.exit.x, s.exit.z, s.type === 'stall' ? 0 : P.rot); P.seat = null; return; }
  const s = nearSeat();
  if (s) {
    P.sit = true; P.seat = s; P.x = s.x; P.z = s.z; P.rot = s.rot; P.spd = 0;
    if (s.type === 'stall') { W.stalls[s.stall].occ = P; P.hidden = true; SFX.squeak(); toast('Hiding in the stall...'); } else toast('Playing it cool...');
    return;
  }
  P.actNPC = !P.actNPC; toast(P.actNPC ? 'Acting like an NPC (speed locked)' : 'Acting normal');
}
function doSwap() {
  if (GS.over || S.role !== 'thief' || P.sit || P.stealing) return;
  if (GS.swapCh <= 0) { toast('Swap recharging...'); SFX.buzz(); return; }
  GS.swapCh--; if (GS.swapRegen <= 0) GS.swapRegen = 20;
  puff(P.x, P.z); P.o = randOutfit(); buildChibi(P); P.sack.visible = P.hasLoot;
  GS.guards.forEach(g => { if (g.state === 'chase') { g.state = 'search'; g.search = 3; g.lx = P.x; g.lz = P.z; g.alert = 0; g.path = null; } else g.alert = 0; });
  toast('New look! Guards lost you.');
}
function openDraw() {
  D.on = true; D.t = 5; D.strokes = []; D.cur = null; $('draw').classList.remove('hide'); const s = Math.min(innerWidth * .86, innerHeight * .5, 380), dc = $('dc'); dc.width = dc.height = s; dc.style.width = dc.style.height = s + 'px'; redrawDraw();
  P.stealing = true; P.scrib = true; P.spd = 0; P.rot = Math.atan2(GS.target.x - P.x, GS.target.z - P.z);
}
function redrawDraw() { const dc = $('dc'), x = dc.getContext('2d'); x.clearRect(0, 0, dc.width, dc.height); D.strokes.forEach(s => strokePath(x, s, dc.width, 0)); }
function closeDraw() { D.on = false; $('draw').classList.add('hide'); P.stealing = false; P.scrib = false; }
function finishDraw() {
  closeDraw(); if (!D.strokes.length) D.strokes = defaultStrokes();
  plantDoodle(GS.target, D.strokes); P.hasLoot = true; P.sack.visible = true; SFX.boing(); toast('LOOT GRABBED! Survive until the timer ends!', 2600);
  $('mission').textContent = 'ESCAPE with the loot - don\'t get caught!';
}
function doMain() {
  if (GS.over) return; SFX.init();
  if (S.role === 'thief') {
    if (P.stealing || P.sit || GS.target.stolen) return;
    if (Math.hypot(P.x - GS.target.x, P.z - GS.target.z) > 2.8) { toast('Get next to the ' + GS.target.name + '!'); SFX.buzz(); return; }
    openDraw();
  } else {
    if (GS.grabCd > 0) return; GS.grabCd = .7; P.grab = .35; let best = null, bd = 1e9;
    for (const c of GS.chars) { if (c === P || c.jail || c.kind === 'guard') continue; const d = Math.hypot(c.x - P.x, c.z - P.z), lim = c.hidden ? 2.5 : 1.9; if (d < lim && d < bd) { bd = d; best = c; } }
    if (!best) { toast('Nobody in reach'); SFX.pop(); return; }
    if (best.kind === 'thief') { toast('BUSTED a thief!'); sendToJail(best); }
    else { GS.left = Math.max(1, GS.left - 5); best.stun = 2.5; SFX.buzz(); toast('Innocent civilian! -5 seconds'); }
  }
}
function sendToJail(c) {
  if (c.hidden) { c.hidden = false; const st = W.stalls.find(s => s.occ === c); if (st) st.occ = null; }
  c.jail = true; c.sit = true; c.path = null; c.hasLoot = false; c.sack.visible = false; c.spd = 0;
  const a = [2.4, 4.0, 5.4, 3.2][GS.jailN++ % 4], r = 1.0; c.x = Math.cos(a) * r; c.z = Math.sin(a) * r; c.rot = Math.atan2(-c.x, -c.z);
  SFX.whistle(); setTimeout(SFX.slam, 350); W.doorT = 0; W.doorTimer = 1.6;
  if (c === P) { closeDraw(); endRound('caught'); }
  else if (S.role === 'guard' && GS.thieves.every(t => t.jail)) { GS.lastCaught = c; endRound('allcaught'); } else GS.lastCaught = c;
}
function timeUp() { if (S.role === 'thief') endRound(P.hasLoot ? 'escaped' : 'timeout'); else endRound('timeoutG'); }

/* ---------- AI ---------- */
function npcUpdate(c, dt) {
  if (c.stun > 0) { c.stun -= dt; c.spd = 0; return; } if (c.wait > 0) { c.wait -= dt; c.spd = 0; return; }
  if (!c.path || !c.path.length) { const n = W.nodes[c.loop[c.li++ % c.loop.length]]; c.path = route(c.x, c.z, n.x, n.z); c.pt = 0; }
  c.pt += dt; if (follow(c, dt, NPC_V)) { c.path = null; c.wait = Math.random() < .5 ? R(.4, 2.5) : 0; } if (c.pt > 40) c.path = null;
}
function guardUpdate(g, dt) {
  g.spd = 0; if (P.jail) return;
  const dx = P.x - g.x, dz = P.z - g.z, d = Math.hypot(dx, dz) || .01, sus = playerSus();
  const inCone = (d < 11 && (dx * Math.sin(g.rot) + dz * Math.cos(g.rot)) / d > .2) || d < 2.5;
  const vis = inCone && !P.hidden && clear(g.x, g.z, P.x, P.z, .1);
  if (vis && (sus >= 2 || (sus >= 1 && d < 6))) g.alert += dt * (sus >= 2 ? 2.2 : 1); else g.alert = Math.max(0, g.alert - dt * (vis ? 1 : .7));
  if (g.state !== 'chase' && g.alert >= 1) { g.state = 'chase'; g.alert = 1; g.lost = 0; SFX.whistle(); toast('A guard spotted you!'); }
  g.mark.visible = g.state === 'chase' || g.alert > .35; g.mark.scale.setScalar(.6 + g.alert * .6);
  if (g.state === 'chase') {
    if (vis) { g.lost = 0; g.lx = P.x; g.lz = P.z; } else g.lost += dt;
    if (clear(g.x, g.z, P.x, P.z, .4)) moveToward(g, P.x, P.z, 4.6, dt); else { g.rt = (g.rt || 0) - dt; if (g.rt <= 0 || !g.path) { g.path = route(g.x, g.z, P.x, P.z); g.rt = .5; } follow(g, dt, 4.6); }
    /* AI guards may pursue and pressure the player, but capture is manual: only the player-controlled Guard can use Grab. */
    if (g.lost > 4) { g.state = 'search'; g.search = 3; g.path = null; }
  } else if (g.state === 'search') {
    g.search -= dt; if (g.lx !== undefined && Math.hypot(g.lx - g.x, g.lz - g.z) > .8) moveToward(g, g.lx, g.lz, 3, dt); if (g.search <= 0) { g.state = 'patrol'; g.path = null; }
  } else if (g.state === 'check') {
    if (g.path && g.path.length) { if (follow(g, dt, 2.8)) { g.path = null; g.wait = 1.5; g.rot = 0; const st = PICK(W.stalls); g.chk = st; st.hold = 1.6; if (Math.hypot(P.x - g.x, P.z - g.z) < 18) SFX.squeak(); if (st.occ === P) { P.hidden = false; P.sit = false; P.seat = null; st.occ = null; place(P, st.door.x + 1.15, st.door.z, P.rot); toast('The guard checked your stall! Run!'); } } }
    else { g.wait -= dt; if (g.wait <= 0) { g.state = 'patrol'; } }
  } else {
    if (g.wait > 0) { g.wait -= dt; return; }
    if (!g.path || !g.path.length) {
      if (Math.random() < .22) { const st = PICK(W.stalls); g.state = 'check'; goTo(g, st.door.x, st.door.z); return; }
      const n = PICK(W.nodes); g.path = route(g.x, g.z, n.x, n.z);
    }
    if (follow(g, dt, 2.6)) { g.path = null; g.wait = R(.3, 1.8); }
  }
}
function thiefUpdate(t, dt) {
  if (t.jail) return; t.spd = 0;
  if (t.state === 'wait') { t.delay -= dt; if (t.delay <= 0) { t.state = 'go'; goTo(t, t.tgt.x - Math.sign(t.tgt.x) * 1.5, t.tgt.z + (t.tgt.z > 0 ? -1.6 : 1.6)); } return; }
  if (t.state === 'go') { if (follow(t, dt, 2.5)) { t.state = 'steal'; t.st = 2.8; t.rot = Math.atan2(t.tgt.x - t.x, t.tgt.z - t.z); } return; }
  if (t.state === 'steal') {
    t.st -= dt; t.scrib = true; t.sc = (t.sc || 0) - dt; if (t.sc <= 0) { t.sc = .28; if (Math.hypot(P.x - t.x, P.z - t.z) < 14) SFX.scribble(); }
    if (t.st <= 0) { t.scrib = false; plantDoodle(t.tgt, defaultStrokes()); t.hasLoot = true; t.sack.visible = true; SFX.boing(); toast('ALARM! The ' + t.tgt.name + ' was stolen!', 2400); GS.alarm = t.tgt; t.state = 'flee'; t.fl = 4; const n = PICK(W.nodes); t.path = route(t.x, t.z, n.x, n.z); }
    return;
  }
  if (t.state === 'flee') { t.fl -= dt; follow(t, dt, 5); if (t.fl < 2.5 && !t.swapped) { t.swapped = true; puff(t.x, t.z); t.o = randOutfit(); buildChibi(t); t.sack.visible = true; } if (t.fl <= 0) { t.loop = [0, 1, 2, 3].map(() => (Math.random() * W.nodes.length) | 0); t.li = 0; t.path = null; if (Math.random() < .45) { const st = PICK(W.stalls.filter(s => !s.occ)); if (st) { t.state = 'tostall'; t.stl = st; goTo(t, st.door.x, st.door.z); return; } } t.state = 'blend'; } return; }
  if (t.state === 'tostall') { if (follow(t, dt, NPC_V)) { const st = t.stl; if (st.occ) { t.state = 'blend'; return; } st.occ = t; t.hidden = true; t.sit = true; t.x = st.cx; t.z = 12.85; t.rot = Math.PI; t.hideT = 14; t.state = 'hiding'; SFX.squeak(); } return; }
  if (t.state === 'hiding') { t.hideT -= dt; if (t.hideT <= 0) { t.stl.occ = null; t.hidden = false; t.sit = false; place(t, t.stl.cx, 10.3, 0); t.state = 'blend'; SFX.squeak(); } return; }
  if (t.state === 'blend') { if (t.wait > 0) { t.wait -= dt; return; } if (!t.path || !t.path.length) { const n = W.nodes[t.loop[t.li++ % 4]]; t.path = route(t.x, t.z, n.x, n.z); } if (follow(t, dt, NPC_V)) { t.path = null; t.wait = R(0, 2); } }
}

/* ---------- round end ---------- */
function endRound(kind) { if (GS.over) return; GS.over = true; GS.endT = 1.3; GS.ended = kind; closeDraw(); }
function showMug() {
  const kind = GS.ended, th = S.role === 'thief'; let o, head = 'WANTED', sub = '', charge = '';
  const nm = 'SUSPECT #' + (1000 + ((Math.random() * 8999) | 0));
  if (th) {
    o = P.o; const loot = GS.target.name.toUpperCase();
    const extra = GS.stats.sprint > 6 ? 'RUNNING INDOORS WITH SUSPICIOUS CONFIDENCE' : GS.stats.hide > 5 ? 'LOITERING IN A TOILET STALL' : 'WALKING LIKE A CIVILIAN (BADLY)';
    if (kind === 'caught') { head = 'BUSTED'; sub = 'Caught by the long arm of the law'; charge = P.hasLoot ? 'GRAND THEFT OF THE ' + loot + ' + FORGING A TERRIBLE DOODLE' : 'ATTEMPTED HEIST + ' + extra; }
    else if (kind === 'timeout') { head = 'WANTED'; sub = 'Time expired - heist failed'; charge = 'FAILED TO STEAL THE ' + loot + ' + ' + extra; }
    else { head = 'WANTED'; sub = 'Escaped with the loot!'; charge = 'GRAND THEFT OF THE ' + loot + ' + ARTISTIC FRAUD (WORST DOODLE EVER)'; }
  } else {
    const t = GS.lastCaught || GS.thieves.find(x => !x.jail) || GS.thieves[0]; o = t.o;
    if (kind === 'allcaught') { head = 'BUSTED'; sub = 'All thieves in the cage - you win!'; charge = 'THEFT OF A GOLDEN ' + (t.tgt ? t.tgt.name.toUpperCase().replace('GOLDEN ', '') : 'THING') + ' + RUNNING FROM A CHUBBY COP'; }
    else { head = 'WANTED'; sub = 'Time expired - thieves got away'; charge = 'STILL AT LARGE: ' + GS.thieves.filter(x => !x.jail).length + ' THIEVES WITH GOOFY DOODLES'; }
  }
  S.state = 'ended'; LU.char.o = o; LU.char.hasLoot = false; buildChibi(LU.char); LU.tspin = LU.spin = 0;
  $('hud').classList.add('hide'); $('mug').classList.remove('hide'); $('mugh').textContent = head; $('mugsub').textContent = sub; $('mugname').textContent = nm; $('mugcharge').textContent = charge;
  const f = $('flash'); f.style.transition = 'none'; f.style.opacity = 1; requestAnimationFrame(() => { f.style.transition = 'opacity .6s'; f.style.opacity = 0; }); SFX.shutter();
}
function backToMenu() { S.state = 'menu'; $('mug').classList.add('hide'); $('menu').classList.remove('hide'); sync(); }

/* ---------- main update ---------- */
function updateGame(dt) {
  GS.t += dt; GS.grabCd -= dt;
  if (GS.over) { GS.endT -= dt; if (GS.endT <= 0) { showMug(); return; } } else { GS.left -= dt; if (GS.left <= 0) { GS.left = 0; timeUp(); } }
  if (GS.swapCh < 2) { GS.swapRegen -= dt; if (GS.swapRegen <= 0) { GS.swapCh++; GS.swapRegen = GS.swapCh < 2 ? 20 : 0; SFX.pop(); } }
  /* keyboard look (desktop testing): arrow keys */
  GS.yaw += ((keys.ArrowLeft ? 1 : 0) - (keys.ArrowRight ? 1 : 0)) * dt * 2.2; GS.pitch = CL(GS.pitch + ((keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0)) * dt * 1.2, -.06, .16);
  /* player: joystick up = walk the way the camera looks */
  const jx = joy.x + (keys.d ? 1 : 0) - (keys.a ? 1 : 0), jy = joy.y + (keys.s ? 1 : 0) - (keys.w ? 1 : 0);
  const mag = Math.min(1, Math.hypot(jx, jy)); P.spd = 0; P.moving = false; P.sprinting = false;
  if (!GS.over && !P.sit && !P.stealing && !P.jail && mag > .12) {
    P.moving = true; const th = S.role === 'thief', wantSprint = (sprintHeld || keys.Shift) && !(th && P.actNPC) && !GS.exhaust && GS.stamina > 0; let sp;
    if (th && P.actNPC) sp = NPC_V; else { sp = 3.5 * Math.min(1, mag * 1.4); if (wantSprint) { sp = 6.1; P.sprinting = true; } }
    const sy = Math.sin(GS.yaw), cyw = Math.cos(GS.yaw); let nx = -sy * jy - cyw * jx, nz = -cyw * jy + sy * jx; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    P.x += nx * sp * dt; P.z += nz * sp * dt; P.rot = angLerp(P.rot, Math.atan2(nx, nz), Math.min(1, dt * 12)); resolve(P, .42); P.spd = sp;
    if (P.sprinting) GS.stats.sprint += dt;
  }
  if (P.sprinting) { GS.stamina -= 30 * dt; if (GS.stamina <= 0) { GS.stamina = 0; GS.exhaust = true; } } else { GS.stamina = Math.min(100, GS.stamina + 15 * dt); if (GS.exhaust && GS.stamina > 30) GS.exhaust = false; }
  if (P.hidden) GS.stats.hide += dt;
  const sg = Math.sign(Math.sin(P.ph)); if (P.spd > 0 && sg !== P.lastSg && sg !== 0) SFX.step(); P.lastSg = sg;
  if (P.sit && P.seat) { P.x = P.seat.x; P.z = P.seat.z; }
  if (D.on) { D.t -= dt; $('dfill').style.width = Math.max(0, D.t / 5 * 100) + '%'; if (D.t <= 0) finishDraw(); }
  /* AI */
  for (const c of GS.npcs) npcUpdate(c, dt);
  if (!GS.over) { GS.guards.forEach(g => guardUpdate(g, dt)); GS.thieves.forEach(t => thiefUpdate(t, dt)); }
  /* stall doors */
  for (const st of W.stalls) {
    st.hold = Math.max(0, st.hold - dt); const near = Math.hypot(P.x - st.door.x, P.z - st.door.z) < 2.2 && !P.sit;
    const tgt = st.occ ? 0 : (st.hold > 0 || near ? 1.7 : 0); st.ang = lerp(st.ang, tgt, Math.min(1, dt * 7)); st.piv.rotation.y = st.ang;
  }
  /* cage door */
  if (W.doorTimer > 0) { W.doorTimer -= dt; if (W.doorTimer <= 0) W.doorT = 1.5; } W.doorA = lerp(W.doorA, W.doorT, Math.min(1, dt * 9)); W.cage.door.rotation.y = W.doorA; W.cage.siren.scale.setScalar(.6 + Math.abs(Math.sin(GS.t * 5)) * .3);
  /* pedestals + billboarded doodles */
  for (const p of W.ped) {
    if (!p.stolen) { p.item.rotation.y += dt * 1.5; p.item.position.y = 1.12 + Math.sin(GS.t * 2 + p.x) * .06; }
    else if (p.doodle) { p.doodle.position.y = 2.1 + Math.sin(GS.t * 3) * .08; p.doodle.rotation.y = Math.atan2(cam.position.x - p.x, cam.position.z - p.z); }
    if (p.ring.visible) p.ring.scale.setScalar(2.6 + Math.sin(GS.t * 4) * .25);
  }
  /* smoke */
  for (let i = particles.length - 1; i >= 0; i--) { const q = particles[i]; q.t += dt; q.m.position.x += q.vx * dt; q.m.position.z += q.vz * dt; q.m.position.y += q.vy * dt; q.m.scale.setScalar(.5 + q.t * 2.2); q.m.material.opacity = Math.max(0, .9 * (1 - q.t / q.life)); if (q.t >= q.life) { gameScene.remove(q.m); q.m.material.dispose(); particles.splice(i, 1); } }
  /* sync meshes */
  for (const c of GS.chars) {
    if (c.jail) c.spd = 0;
    c.scrib = c.scrib && (c === P ? P.stealing : c.state === 'steal'); animChar(c, dt);
    c.g.position.set(c.x, 0, c.z); c.g.rotation.y = c.rot; c.g.visible = Math.hypot(c.x - P.x, c.z - P.z) < 30;
    if (c.sack) c.sack.visible = !!c.hasLoot;
  }
  hud();
}
function hud() {
  const m = Math.floor(GS.left / 60), s = Math.floor(GS.left % 60); $('timer').textContent = m + ':' + (s < 10 ? '0' : '') + s; $('timer').classList.toggle('low', GS.left < 10);
  $('stam').style.width = GS.stamina + '%'; $('stam').style.background = GS.exhaust ? '#ff5252' : '#7CFC00';
  const th = S.role === 'thief'; let tg = null;
  if (th) {
    const near = !GS.target.stolen && Math.hypot(P.x - GS.target.x, P.z - GS.target.z) <= 2.8; $('bMain').classList.toggle('off', !near || P.stealing || P.sit);
    if (!P.hasLoot) $('mission').textContent = 'STEAL: ' + GS.target.name.toUpperCase();
    $('info').textContent = P.hasLoot ? 'LOOT SECURED' : ''; const sCl = !P.sit && nearSeat();
    $('bAct').textContent = P.sit ? 'STAND UP' : sCl ? (sCl.type === 'stall' ? 'HIDE IN STALL' : 'SIT DOWN') : 'ACT LIKE NPC ' + (P.actNPC ? 'ON' : 'OFF'); $('bAct').classList.toggle('on', P.actNPC || P.sit);
    $('bSwap').textContent = 'SWAP ' + GS.swapCh + '/2' + (GS.swapCh < 2 ? ' ' + Math.ceil(GS.swapRegen) + 's' : ''); $('bSwap').classList.toggle('off', GS.swapCh <= 0);
    tg = P.hasLoot ? null : GS.target;
  } else {
    $('mission').textContent = 'JAILED ' + GS.thieves.filter(t => t.jail).length + ' / 3'; $('info').textContent = ''; tg = GS.alarm && GS.thieves.some(t => !t.jail) ? GS.alarm : null;
    const any = GS.chars.some(c => c !== P && !c.jail && c.kind !== 'guard' && Math.hypot(c.x - P.x, c.z - P.z) < (c.hidden ? 2.5 : 1.9)); $('bMain').classList.toggle('off', !any);
  }
  const ar = $('arrow'), ad = $('arrowd');
  if (tg) {
    const dx = tg.x - P.x, dz = tg.z - P.z, d = Math.hypot(dx, dz), rel = Math.atan2(dx, dz) - GS.yaw;
    ar.style.display = d > 4 ? 'block' : 'none'; ar.style.transform = 'rotate(' + (-Math.PI / 2 - rel) + 'rad)'; ad.textContent = d > 4 ? Math.round(d) + 'm' : '';
  } else { ar.style.display = 'none'; ad.textContent = ''; }
}
/* third-person over-the-shoulder follow camera: orbit around the player's head, shoulder offset to the right,
   ray-marched against walls, props, door headers, ceiling and floor so it can never leave the building */
function cameraGame(dt) {
  setCamMode(62);
  const dist = 3.55, sh = .18, cp = Math.cos(GS.pitch), sp = Math.sin(GS.pitch), sy = Math.sin(GS.yaw), cyw = Math.cos(GS.yaw);
  const lx = sy * cp, ly = -sp, lz = cyw * cp, rx = -cyw, rz = sy;
  const px = P.x, py = P.sit ? 1.35 : 1.52, pz = P.z;
  let dx = -lx * dist + rx * sh, dy = -ly * dist, dz = -lz * dist + rz * sh; const len = Math.hypot(dx, dy, dz); dx /= len; dy /= len; dz /= len;
  const t = camClip(px, py, pz, dx, dy, dz, len);
  GS.cd = t < GS.cd ? t : GS.cd + (t - GS.cd) * Math.min(1, dt * 7);
  cam.position.set(px + dx * GS.cd, py + dy * GS.cd, pz + dz * GS.cd);
  cam.lookAt(cam.position.x + lx * 10, cam.position.y + ly * 10, cam.position.z + lz * 10);
  P.g.visible = GS.cd > 1.0;
}

/* ================= MENU / UI ================= */
function sync() {
  $('mapSuper').classList.toggle('on', S.map === 'supermarket'); $('mapMuseum').classList.toggle('on', S.map === 'museum');
  $('roleThief').classList.toggle('on', S.role === 'thief'); $('roleGuard').classList.toggle('on', S.role === 'guard');
  if (LU.char) { LU.char.o = S.role === 'guard' ? POLICE : S.outfit; LU.char.hasLoot = false; buildChibi(LU.char); }
}
$('mapSuper').onclick = () => { S.map = 'supermarket'; SFX.init(); SFX.pop(); sync(); };
$('mapMuseum').onclick = () => { S.map = 'museum'; SFX.init(); SFX.pop(); sync(); };
$('roleThief').onclick = () => { S.role = 'thief'; SFX.init(); SFX.pop(); sync(); };
$('roleGuard').onclick = () => { S.role = 'guard'; SFX.init(); SFX.pop(); sync(); };
$('shuffle').onclick = () => { S.outfit = randOutfit(); SFX.init(); SFX.chime(); sync(); };
$('play').onclick = startMatch; $('again').onclick = startMatch; $('tomenu').onclick = backToMenu;
const press = (id, fn) => { $(id).addEventListener('pointerdown', ev => { ev.preventDefault(); SFX.init(); fn(); }); };
press('bMain', doMain); press('bAct', toggleAct); press('bSwap', doSwap);
{ const b = $('bSprint'); b.addEventListener('pointerdown', e => { e.preventDefault(); SFX.init(); sprintHeld = true; b.setPointerCapture(e.pointerId); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, () => sprintHeld = false)); }
/* floating left joystick */
{
  const z = $('joyzone'), base = $('joybase'), knob = $('joyknob'), R0 = 50;
  z.addEventListener('pointerdown', e => { if (joy.id !== null) return; e.preventDefault(); SFX.init(); joy.id = e.pointerId; z.setPointerCapture(e.pointerId); joy.ox = e.clientX; joy.oy = e.clientY; const r = z.getBoundingClientRect(); base.style.display = 'block'; base.style.left = (e.clientX - r.left - 55) + 'px'; base.style.top = (e.clientY - r.top - 55) + 'px'; knob.style.transform = 'translate(0,0)'; });
  z.addEventListener('pointermove', e => { if (e.pointerId !== joy.id) return; let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const l = Math.hypot(dx, dy); if (l > R0) { dx *= R0 / l; dy *= R0 / l; } joy.x = dx / R0; joy.y = dy / R0; knob.style.transform = `translate(${dx}px,${dy}px)`; });
  const up = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; base.style.display = 'none'; };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
}
/* swipe-to-look: drag anywhere outside the joystick and buttons to turn the camera 360 and tilt up/down */
{
  const z = $('lookzone'); let id = null, lx = 0, ly = 0;
  z.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); SFX.init(); id = e.pointerId; z.setPointerCapture(e.pointerId); lx = e.clientX; ly = e.clientY; });
  z.addEventListener('pointermove', e => { if (e.pointerId !== id || !GS) return; GS.yaw -= (e.clientX - lx) * .0055; GS.pitch = CL(GS.pitch + (e.clientY - ly) * .0018, -.06, .16); lx = e.clientX; ly = e.clientY; });
  const up = e => { if (e.pointerId === id) id = null; };
  z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up);
}
/* keyboard (desktop testing): WASD move, arrows look, Shift sprint, E/Space steal-grab, Q act, R swap */
addEventListener('keydown', e => { keys[e.key] = true; keys[e.key.toLowerCase()] = true; if (S.state === 'play') { if (e.key === 'e' || e.key === ' ') doMain(); if (e.key === 'q') toggleAct(); if (e.key === 'r') doSwap(); } });
addEventListener('keyup', e => { keys[e.key] = false; keys[e.key.toLowerCase()] = false; });
/* lineup drag-rotate */
{
  let drag = false, lx = 0; const c = $('c');
  c.addEventListener('pointerdown', e => { if (S.state === 'play') return; drag = true; lx = e.clientX; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', e => { if (!drag) return; LU.tspin += (e.clientX - lx) * .012; lx = e.clientX; });
  ['pointerup', 'pointercancel'].forEach(ev => c.addEventListener(ev, () => drag = false));
}
/* doodle canvas */
{
  const dc = $('dc'), colors = ['#111111', '#e53935', '#1e88e5', '#43a047', '#fdd835', '#8e24aa'];
  colors.forEach(col => { const i = document.createElement('i'); i.style.background = col; i.addEventListener('pointerdown', e => { e.preventDefault(); D.col = col; SFX.pop(); }); $('cols').appendChild(i); });
  const pt = e => { const r = dc.getBoundingClientRect(); return [CL((e.clientX - r.left) / r.width, 0, 1), CL((e.clientY - r.top) / r.height, 0, 1)]; };
  dc.addEventListener('pointerdown', e => { if (!D.on) return; e.preventDefault(); dc.setPointerCapture(e.pointerId); D.cur = { c: D.col, w: .035, p: [pt(e)] }; D.strokes.push(D.cur); redrawDraw(); SFX.scribble(); });
  dc.addEventListener('pointermove', e => { if (!D.on || !D.cur) return; D.cur.p.push(pt(e)); redrawDraw(); const n = performance.now(); if (n - D.lastS > 70) { D.lastS = n; SFX.scribble(); } });
  ['pointerup', 'pointercancel'].forEach(ev => dc.addEventListener(ev, () => D.cur = null));
}
document.addEventListener('contextmenu', e => e.preventDefault());

/* ================= LOOP ================= */
buildLineup(); sync();
let last = performance.now(), clock = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
  if (S.state === 'play') {
    updateGame(dt);
    if (S.state === 'play') { cameraGame(dt); renderer.render(gameScene, cam); } else { updateLineup(dt, clock); renderer.render(lineup, cam); }
  } else { updateLineup(dt, clock); animChar(LU.char, dt); LU.char.rig.position.y = Math.sin(clock * 2) * .02; renderer.render(lineup, cam); }
}
requestAnimationFrame(frame);
})();
