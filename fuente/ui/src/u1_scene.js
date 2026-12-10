// ===== Escena 3D =====
var G = GameEngine, D = G.D, ADJ = G.ADJ, NN = G.N;
var MAPW = 8200, MAPH = 6430, SC = 0.01;
var IMG = {};            // clave -> HTMLImageElement
function wx(x) { return (x - MAPW / 2) * SC; }
function wz(y) { return (y - MAPH / 2) * SC; }
var UI = { S: null, human: 'FR', level: 'medium', highlight: null, hlCb: null, hlMulti: false, sel: {}, tokens: {}, sigs: {}, pickCb: null, busy: false };

function loadImg(src) { return new Promise(function (res) { var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { res(null); }; im.src = src; }); }
function aimg(name) { return IMG[name.replace(/ /g, '_').replace(/[(),]/g, function (c) { return c === ',' ? '_' : ''; })] || null; }

var scene, camera, renderer, mapMesh, hlGroup, tokGroup, raycaster, camSt = { tx: 0, tz: 0, dist: 55, yaw: 0, pitch: 1.05 }, needRender = true;
function initScene(canvas, mapImg) {
  renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x1b1b1f);
  camera = new THREE.PerspectiveCamera(40, 1, 0.5, 400);
  mapImg = downscale(mapImg);
  var tex = new THREE.Texture(mapImg); tex.needsUpdate = true; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.encoding = THREE.sRGBEncoding; renderer.outputEncoding = THREE.sRGBEncoding;
  mapMesh = new THREE.Mesh(new THREE.PlaneGeometry(MAPW * SC, MAPH * SC), new THREE.MeshBasicMaterial({ map: tex }));
  mapMesh.rotation.x = -Math.PI / 2; scene.add(mapMesh);
  var table = new THREE.Mesh(new THREE.BoxGeometry(MAPW * SC + 6, 1.2, MAPH * SC + 6), new THREE.MeshLambertMaterial({ color: 0x3a2a1a }));
  table.position.y = -0.62; scene.add(table);
  scene.add(new THREE.AmbientLight(0xffffff, 0.75)); var dl = new THREE.DirectionalLight(0xffffff, 0.7); dl.position.set(-30, 60, 40); scene.add(dl);
  hlGroup = new THREE.Group(); scene.add(hlGroup); tokGroup = new THREE.Group(); scene.add(tokGroup);
  raycaster = new THREE.Raycaster();
  resize(); window.addEventListener('resize', resize);
  setupControls(canvas);
  (function loop() { requestAnimationFrame(loop); if (needRender) { needRender = false; updateCam(); renderer.render(scene, camera); } })();
}
function resize() { var w = window.innerWidth, h = window.innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); needRender = true; }
function updateCam() {
  var c = camSt, cp = Math.cos(c.pitch), sp = Math.sin(c.pitch);
  camera.position.set(c.tx + Math.sin(c.yaw) * cp * c.dist, sp * c.dist, c.tz + Math.cos(c.yaw) * cp * c.dist);
  camera.lookAt(c.tx, 0, c.tz);
}
function focusArea(a) { var n = D.nodes[a]; camSt.tx = wx(n.x); camSt.tz = wz(n.y); camSt.dist = Math.min(camSt.dist, 34); needRender = true; }
function screenToArea(px, py) {
  var r = renderer.domElement.getBoundingClientRect();
  var v = new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(v, camera);
  var hit = raycaster.intersectObject(mapMesh)[0]; if (!hit) return -1;
  var mx = hit.point.x / SC + MAPW / 2, my = hit.point.z / SC + MAPH / 2, best = -1, bd = 1e9;
  for (var i = 0; i < NN; i++) { var n = D.nodes[i], d = (n.x - mx) * (n.x - mx) + (n.y - my) * (n.y - my); if (d < bd) { bd = d; best = i; } }
  return bd < 190 * 190 ? best : -1;
}
function setupControls(cv) {
  var ptrs = {}, last = null, moved = 0, downAt = null;
  function pan(dx, dy) { var s = camSt.dist * 0.0016, cy = Math.cos(camSt.yaw), sy = Math.sin(camSt.yaw); camSt.tx -= (dx * cy + dy * sy) * s * 1; camSt.tz -= (-dx * sy + dy * cy) * s * 1; needRender = true; }
  cv.addEventListener('pointerdown', function (e) { cv.setPointerCapture(e.pointerId); ptrs[e.pointerId] = { x: e.clientX, y: e.clientY, b: e.button }; moved = 0; downAt = { x: e.clientX, y: e.clientY, t: Date.now() }; last = null; });
  cv.addEventListener('pointermove', function (e) {
    var p = ptrs[e.pointerId]; if (!p) return;
    var ids = Object.keys(ptrs), dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (ids.length === 1) {
      moved += Math.abs(dx) + Math.abs(dy);
      if (p.b === 2 || e.shiftKey) { camSt.yaw -= dx * 0.006; camSt.pitch = Math.max(0.25, Math.min(1.5, camSt.pitch + dy * 0.005)); needRender = true; } else pan(dx, dy);
    } else if (ids.length === 2) {
      var o = ptrs[ids.find(function (k) { return +k !== e.pointerId; })];
      var d0 = Math.hypot(p.x - o.x, p.y - o.y), a0 = Math.atan2(p.y - o.y, p.x - o.x);
      var nx = e.clientX, ny = e.clientY, d1 = Math.hypot(nx - o.x, ny - o.y), a1 = Math.atan2(ny - o.y, nx - o.x);
      camSt.dist = Math.max(8, Math.min(110, camSt.dist * d0 / Math.max(1, d1))); camSt.yaw -= (a1 - a0) * 1.0; camSt.pitch = Math.max(0.25, Math.min(1.5, camSt.pitch + dy * 0.002)); moved += 50; needRender = true;
    }
    p.x = e.clientX; p.y = e.clientY;
  });
  function up(e) {
    var p = ptrs[e.pointerId]; delete ptrs[e.pointerId];
    if (p && moved < 8 && downAt && Date.now() - downAt.t < 700 && e.type === 'pointerup') tapAt(e.clientX, e.clientY);
  }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  cv.addEventListener('wheel', function (e) { e.preventDefault(); camSt.dist = Math.max(8, Math.min(110, camSt.dist * (e.deltaY > 0 ? 1.12 : 0.89))); needRender = true; }, { passive: false });
  window.addEventListener('keydown', function (e) {
    if (/INPUT|TEXTAREA/.test((e.target.tagName || ''))) return;
    var k = e.key.toLowerCase(), st = camSt.dist * 0.05;
    if (k === 'w' || k === 'arrowup') { camSt.tz -= st * Math.cos(camSt.yaw); camSt.tx -= st * Math.sin(camSt.yaw); }
    else if (k === 's' || k === 'arrowdown') { camSt.tz += st * Math.cos(camSt.yaw); camSt.tx += st * Math.sin(camSt.yaw); }
    else if (k === 'a' || k === 'arrowleft') { camSt.tx -= st * Math.cos(camSt.yaw); camSt.tz += st * Math.sin(camSt.yaw); }
    else if (k === 'd' || k === 'arrowright') { camSt.tx += st * Math.cos(camSt.yaw); camSt.tz -= st * Math.sin(camSt.yaw); }
    else if (k === 'q') camSt.yaw += 0.08; else if (k === 'e') camSt.yaw -= 0.08;
    else if (k === '+' || k === '=') camSt.dist = Math.max(8, camSt.dist * 0.9); else if (k === '-') camSt.dist = Math.min(110, camSt.dist * 1.1);
    else if (k === 'r') { camSt.pitch = Math.min(1.5, camSt.pitch + 0.08); } else if (k === 'f') { camSt.pitch = Math.max(0.25, camSt.pitch - 0.08); }
    else return; needRender = true;
  });
}
var lastTap = { a: -1, t: 0 };
function tapAt(px, py) {
  var a = screenToArea(px, py); if (a < 0) return;
  var now = Date.now(), dbl = (lastTap.a === a && now - lastTap.t < 380); lastTap = { a: a, t: dbl ? 0 : now };
  if (dbl) { showAreaInfo(a); return; }
  if (UI.hlCb && UI.highlight && UI.highlight.indexOf(a) >= 0) { UI.hlCb(a); return; }
  if (UI.pickCb) { UI.pickCb(a); return; }
  showAreaInfo(a);
}
// ----- Resaltado de áreas -----
function setHighlight(areas, cb, color) {
  UI.highlight = areas; UI.hlCb = cb;
  while (hlGroup.children.length) hlGroup.remove(hlGroup.children[0]);
  (areas || []).forEach(function (a) {
    var n = D.nodes[a];
    var m = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.35, 36), new THREE.MeshBasicMaterial({ color: color || 0xffe14d, side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthTest: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(wx(n.x), 0.35, wz(n.y)); m.renderOrder = 10; hlGroup.add(m);
    var d = new THREE.Mesh(new THREE.CircleGeometry(1.0, 36), new THREE.MeshBasicMaterial({ color: color || 0xffe14d, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthTest: false }));
    d.rotation.x = -Math.PI / 2; d.position.set(wx(n.x), 0.34, wz(n.y)); d.renderOrder = 9; hlGroup.add(d);
  });
  needRender = true;
}
function clearHighlight() { setHighlight(null, null); }
function drawPath(path, color) {
  var g = new THREE.Group(); g.name = 'path';
  for (var i = 1; i < path.length; i++) {
    var a = D.nodes[path[i - 1]], b = D.nodes[path[i]];
    var pts = [new THREE.Vector3(wx(a.x), 0.5, wz(a.y)), new THREE.Vector3(wx(b.x), 0.5, wz(b.y))];
    var l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: color || 0xff3030, linewidth: 3, depthTest: false })); l.renderOrder = 11; g.add(l);
  }
  var old = scene.getObjectByName('path'); if (old) scene.remove(old); scene.add(g); needRender = true;
}
function clearPath() { var old = scene.getObjectByName('path'); if (old) scene.remove(old); needRender = true; }

// ----- Fichas 3D (un bloque por área y bando) -----
var UKEY = { FR: { I: 'French_Infantry', C: 'French_Cavalry', G: 'French_ImpGD', P: 'Prussian_Infantry', A: 'Austrian_Infantry' }, RU: { I: 'Russian_Infantry', C: 'Russian_Cavalry', K: 'Russian_Cossack' } };
var UKEYX = { FR: { I: 'French_infantry_backside_exhausted', C: 'French_cavalry_backside_exhausted', G: 'French_ImpGD_backside_exhausted', P: 'Prussian_infantry_backside_exhausted', A: 'Austrian_infantry_backside_exhausted' }, RU: { I: 'Russian_infantry_backside_exhausted', C: 'Russian_cavalry_backside_exhausted', K: 'Russian_cossack_backside_exhausted' } };
var LKEY = { alexander: 'Alexander_leader_counter', bagration: 'Bagration_leader_counter', chichagov: 'Chichagov_leader_counter', davout: 'Davout_leader_counter', barclay: 'De_Tolly_leader_counter', eugene: 'Eugene_leader_counter', jerome: 'Jerome_leader_counter', kutuzov: 'Kutuzov_leader_counter', murat: 'Murat_Leader_counter', napoleon: 'Napoleon_leader_counter', platov: 'Platov_leader_counter', schwarzenberg: 'Schwarzenberg_leader_counter', tormasov: 'Tormasov_Leader_counter', wittgenstein: 'Wittgenstein_leader_counter' };
var OKEY = { FR: { FM: 'Fr_Forced_March', MA: 'Fr_March', EV: 'Fr_Evade', DF: 'Fr_Defend', RA: 'Fr_Rally', CP: 'Fr_Cavalry_Patrolsa', PD: 'FR_Place_Depot', FG: 'FR_Forage', DM: 'Fr_dummy' }, RU: { FM: 'Ru_Force_March', MA: 'Ru_March', EV: 'Ru_Evade', DF: 'Ru_Defend', RA: 'Ru_Rally', CP: 'Ru_Cavalry_Patrols', CR: 'Ru_Cossack_Raid', PD: 'Ru_Place_Depot', FG: 'Ru_Forage', DM: 'Ru_Dummy' } };
function unitImgKey(u) { return (u.f ? UKEY : UKEYX)[u.side][u.t]; }
function areaSig(S, a) {
  var A = S.areas[a], s = a + ':' + (A.depot || '') + A.dev + (A.ctrl || '') + '|';
  Object.keys(S.units).forEach(function (i) { var u = S.units[i]; if (u.a === a) s += u.side + u.t + (u.f ? 1 : 0) + ','; });
  s += '|' + A.ld.join(',') + '|' + A.orders.map(function (o) { return o.side + o.type; }).join(',');
  return s;
}
function mkTokTex(S, a, side) {
  var cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; var g = cv.getContext('2d');
  g.fillStyle = side === 'FR' ? '#1d3f8f' : '#2d6b3a'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#f0e2a8'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 246);
  var us = unitsOf(S, a, side), cnt = { I: 0, C: 0, G: 0, K: 0, P: 0, A: 0 }, fr = 0, ex = 0;
  us.forEach(function (u) { cnt[u.t]++; if (u.f) fr++; else ex++; });
  var order = ['G', 'I', 'C', 'K', 'P', 'A'], types = order.filter(function (t) { return cnt[t]; });
  if (types.length) {
    var u0 = us.filter(function (x) { return x.t === types[0]; })[0], im0 = IMG[unitImgKey(u0)]; if (im0) g.drawImage(im0, 14, 18, 112, 112);
    if (types[1]) { var u1 = us.filter(function (x) { return x.t === types[1]; })[0], im1 = IMG[unitImgKey(u1)]; if (im1) g.drawImage(im1, 140, 18, 56, 56); }
    if (types[2]) { var u2 = us.filter(function (x) { return x.t === types[2]; })[0], im2 = IMG[unitImgKey(u2)]; if (im2) g.drawImage(im2, 196, 18, 52, 52); }
  }
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 96px sans-serif'; g.fillText(String(us.length), 128, 218);
  g.font = 'bold 30px sans-serif'; g.textAlign = 'left'; g.fillStyle = '#ffe9a0'; g.fillText(fr + 'F ' + ex + 'A', 138, 112);
  var lds = S.areas[a].ld.filter(function (l) { return S.leaders[l].side === side; });
  lds.slice(0, 3).forEach(function (l, i) { var im = IMG[LKEY[l]]; if (im) g.drawImage(im, 8 + i * 44, 168, 44, 44); });
  return cv;
}
function unitsOf(S, a, side) { var r = []; Object.keys(S.units).forEach(function (i) { var u = S.units[i]; if (u.a === a && u.side === side) r.push(u); }); return r; }
function mkMarkTex(img) { var t = new THREE.Texture(img); t.needsUpdate = true; t.encoding = THREE.sRGBEncoding; return t; }
function refreshTokens(S) {
  for (var a = 0; a < NN; a++) {
    var sig = areaSig(S, a); if (UI.sigs[a] === sig) continue; UI.sigs[a] = sig;
    (UI.tokens[a] || []).forEach(function (m) { tokGroup.remove(m); }); UI.tokens[a] = [];
    var n = D.nodes[a], sides = ['FR', 'RU'].filter(function (sd) { return unitsOf(S, a, sd).length || S.areas[a].ld.some(function (l) { return S.leaders[l].side === sd; }); });
    sides.forEach(function (sd, i) {
      var tex = new THREE.CanvasTexture(mkTokTex(S, a, sd)); tex.encoding = THREE.sRGBEncoding;
      var side = new THREE.MeshLambertMaterial({ color: sd === 'FR' ? 0x16306e : 0x1f5028 }), top = new THREE.MeshLambertMaterial({ map: tex });
      var m = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 1.9), [side, side, top, side, side, side]);
      var off = sides.length === 2 ? (i === 0 ? -1.1 : 1.1) : 0;
      m.position.set(wx(n.x) + off, 0.3, wz(n.y) - 0.0); m.userData = { side: sd, n: unitsOf(S, a, sd).length, a: a }; slideIn(m, a, sd, S); tokGroup.add(m); UI.tokens[a].push(m);
    });
    var A = S.areas[a];
    if (A.depot) { var im = IMG[A.depot === 'FR' ? 'Fr_Supply_Depot' : 'Ru_Supply_Depot']; if (im) { var d = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.2, 20), new THREE.MeshBasicMaterial({ map: mkMarkTex(im) })); d.position.set(wx(n.x) - 1.2, 0.12, wz(n.y) + 1.25); tokGroup.add(d); UI.tokens[a].push(d); } }
    if (A.dev > 0) { var di = IMG['Devastation_Level_' + A.dev]; if (di) { var dm = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ map: mkMarkTex(di), transparent: true })); dm.rotation.x = -Math.PI / 2; dm.position.set(wx(n.x) + 1.2, 0.08, wz(n.y) + 1.25); tokGroup.add(dm); UI.tokens[a].push(dm); } }
    // control
    if (A.ctrl && (D.nodes[a].keyCity || D.nodes[a].depotTown)) { var ci = IMG[A.ctrl === 'FR' ? 'French_controla' : 'Ru_ControlA']; if (ci) { var cm = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: mkMarkTex(ci), transparent: true })); cm.rotation.x = -Math.PI / 2; cm.position.set(wx(n.x) + 1.35, 0.07, wz(n.y) - 1.2); tokGroup.add(cm); UI.tokens[a].push(cm); } }
    // órdenes propias visibles
    var ords = A.orders.filter(function (o) { return o.side === UI.human; }); var ho = A.orders.filter(function (o) { return o.side !== UI.human; });
    ords.concat(ho).slice(0, 6).forEach(function (o, i) {
      var vis = o.side === UI.human, k = vis ? OKEY[o.side][o.type] : (o.side === 'FR' ? 'fr_order_back' : 'Ru_Dummy'), im = IMG[k]; if (!im) return;
      var p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.7), new THREE.MeshBasicMaterial({ map: mkMarkTex(im) })); p.position.set(wx(n.x) - 1.5 + i * 0.75, 0.2, wz(n.y) - 1.55); tokGroup.add(p); UI.tokens[a].push(p);
    });
  }
  snapCounts(S); needRender = true;
}

// ----- Deslizamiento animado: una ficha nueva parte de donde estaba una del mismo bando que ha perdido unidades -----
UI.prevCnt = {}; var sliding = [];
function slideIn(m, a, sd, S) {
  var from = null, cnt = unitsOf(S, a, sd).length, key = a + sd;
  // origen: otra área donde ese bando tenía más fichas que ahora (cambio reciente) y una ficha desaparecida
  var best = null;
  Object.keys(UI.prevCnt).forEach(function (k) {
    if (k.slice(-2) !== sd || +k.slice(0, -2) === a) return; var ar = +k.slice(0, -2), now = unitsOf(S, ar, sd).length;
    if (UI.prevCnt[k] > now && (!best || UI.prevCnt[k] - now > best.d)) best = { a: ar, d: UI.prevCnt[k] - now };
  });
  if (best && (UI.prevCnt[key] || 0) < cnt && D.nodes[best.a]) {
    var o = D.nodes[best.a], tx = m.position.x, tz = m.position.z; m.position.x = wx(o.x); m.position.z = wz(o.y);
    sliding.push({ m: m, tx: tx, tz: tz, t0: Date.now(), dur: 650 / (UI.aiSpeed === 0.5 ? 0.5 : 1) });
    if (sliding.length === 1) slideLoop();
  }
}
function slideLoop() {
  var now = Date.now(), keep = [];
  sliding.forEach(function (s) { var k = Math.min(1, (now - s.t0) / s.dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; var x0 = s.m.position.x; s.m.position.x = s.m.position.x + (s.tx - s.m.position.x) * (k >= 1 ? 1 : 0.18 + 0.0 * e); s.m.position.z = s.m.position.z + (s.tz - s.m.position.z) * (k >= 1 ? 1 : 0.18); s.m.position.y = 0.3 + Math.sin(Math.PI * k) * 0.9; if (k < 1) keep.push(s); else { s.m.position.x = s.tx; s.m.position.z = s.tz; s.m.position.y = 0.3; } });
  sliding = keep; needRender = true; if (sliding.length) requestAnimationFrame(slideLoop);
}
function snapCounts(S) { var r = {}; for (var a = 0; a < NN; a++) ['FR', 'RU'].forEach(function (sd) { var c = unitsOf(S, a, sd).length; if (c) r[a + sd] = c; }); UI.prevCnt = r; }
