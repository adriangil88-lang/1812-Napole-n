// ===== Arranque, menú y HUD =====
var WSTORE = 'napoleon1812_weights_v1';
function loadWeights() {
  var W = G.aiImport(window.WEIGHTS || {});
  try { var s = localStorage.getItem(WSTORE); if (s) { var o = G.aiImport(JSON.parse(s)); Object.keys(o).forEach(function (k) { W[k] = o[k]; }); } } catch (e) { }
  return W;
}
function saveWeights(W) { try { localStorage.setItem(WSTORE, JSON.stringify(G.aiExport(W))); } catch (e) { } }
function updateHud(S) {
  var h = document.getElementById('hud'); if (!S) return;
  h.innerHTML = '<b>' + G.MONTHNAME[S.month] + ' 1812</b> · T' + S.turn + ' · PV <b class="' + S.vp.side + '">' + G.SIDENAME[S.vp.side] + ' ' + S.vp.n + '</b> · Iniciativa <b class="' + S.init.side + '">' + G.SIDENAME[S.init.side] + ' ' + S.init.n + '</b>' + (S.winter ? ' · ❄' : '');
}
function showHand() {
  var S = UI.S; if (!S) return; var side = UI.human, hand = S.hand[side];
  var b = el('div'); b.appendChild(el('div', 'meta', 'Mano de ' + G.SIDENAME[side] + ': ' + hand.length + ' cartas · mazo ' + S.draw[side].length + ' · descarte ' + S.discard[side].length)); var row = el('div', 'crow'); hand.forEach(function (id) { row.appendChild(cardEl(id)); }); b.appendChild(row);
  popup({ title: 'Mi mano', body: b, width: Math.min(420, window.innerWidth - 12) });
}
function showLog() {
  var S = UI.S; if (!S) return; var b = el('div', 'logbox'); (S.log || []).slice(-60).forEach(function (l) { b.appendChild(el('div', 'txt', typeof l === 'string' ? l : JSON.stringify(l))); }); popup({ title: 'Registro', body: b, width: 360 });
}
function startMenu() {
  var b = el('div'); var scn = G.D.scenarios, selS = 0, selSide = 'FR', selLv = 'medium';
  function mk(label, opts, cur, cb) { var d = el('div', 'mrow'); d.appendChild(el('div', 'mlab', label)); opts.forEach(function (o) { var bt = el('button', 'btn' + (o.v === cur ? ' prim' : ''), o.t); bt.addEventListener('click', function () { cb(o.v); Array.prototype.forEach.call(d.querySelectorAll('button'), function (x) { x.classList.remove('prim'); }); bt.classList.add('prim'); }); d.appendChild(bt); }); return d; }
  var rt = el('div', 'mrow'); [['Tutorial', showTutorial], ['Ajustes', showSettings], ['Logros', showStats], ['Exportar datos', exportAll], ['Importar datos', importAll]].forEach(function (x) { var bt = el('button', 'btn small', x[0]); bt.addEventListener('click', x[1]); rt.appendChild(bt); }); b.appendChild(rt);
  var sv = listSaves();
  if (sv.length) {
    b.appendChild(el('div', 'meta', 'Partidas guardadas:'));
    sv.forEach(function (r) {
      var row = el('div', 'mrow'); var arr0 = Array.isArray(G.D.scenarios) ? G.D.scenarios : Object.values(G.D.scenarios); var sc0 = arr0.filter(function (x) { return x.id === r.scn; })[0] || G.D.scenarios[r.scn] || {}; var nm = sc0.name || ('Escenario ' + r.scn);
      row.appendChild(el('div', 'mlab', nm + ' — ' + G.SIDENAME[r.side] + ' · ' + r.label + ' · ' + new Date(r.t).toLocaleString()));
      var c = el('button', 'btn prim small', 'Continuar'); c.addEventListener('click', function () { popups.slice().forEach(function (p) { p.close(); }); beginGame(r.scn, r.side, r.level, r.rules, r); });
      var d = el('button', 'btn small', 'Borrar'); d.addEventListener('click', function () { deleteSave(r.id); row.parentNode.removeChild(row); });
      row.appendChild(c); row.appendChild(d); b.appendChild(row);
    });
  }
  b.appendChild(el('div', 'txt', '1812 — La marcha fatídica de Napoleón. Elige escenario, bando y dificultad de la IA.'));
  var sc = el('div', 'mrow'); sc.appendChild(el('div', 'mlab', 'Escenario')); var sel = el('select'); (Array.isArray(scn) ? scn : Object.values(scn)).forEach(function (s, i) { var o = el('option', '', s.id + '. ' + s.name); o.value = i; sel.appendChild(o); }); sel.addEventListener('change', function () { selS = +sel.value; }); sc.appendChild(sel); b.appendChild(sc);
  b.appendChild(mk('Tu bando', [{ v: 'FR', t: 'Francia' }, { v: 'RU', t: 'Rusia' }], 'FR', function (v) { selSide = v; }));
  b.appendChild(mk('IA', [{ v: 'easy', t: 'Fácil' }, { v: 'medium', t: 'Medio' }, { v: 'hard', t: 'Difícil' }], 'medium', function (v) { selLv = v; }));
  var rules = {};
  b.appendChild(el('div', 'meta', 'Reglas opcionales oficiales (desactivadas por defecto):'));
  [['noCard7', 'Sin «Desenganche fallido» (#7) en el turno 1 (despliegue de junio)'], ['frCP', 'Mando francés: orden gratuita de Patrullas de caballería en verano con Napoleón en suministro'], ['ruRally', 'Rusia: un solo bloque de Rally hasta jugar «Nombramiento de Kutuzov» (#16; no en el escenario 6)']].forEach(function (o) {
    var lb = el('label', 'optrule'), cb = el('input'); cb.type = 'checkbox'; cb.addEventListener('change', function () { rules[o[0]] = cb.checked; }); lb.appendChild(cb); lb.appendChild(document.createTextNode(' ' + o[1])); b.appendChild(lb);
  });
  b.appendChild(el('div', 'meta', 'La IA aprende de cada partida (se guarda en este dispositivo).'));
  var hsel = function () { var arr = Array.isArray(scn) ? scn : Object.values(scn); return arr[selS] ? arr[selS].id : selS; };
  b.appendChild(el('div', 'meta', 'Dos jugadores:'));
  var r2 = el('div', 'mrow');
  var bl = el('button', 'btn small', '2 jugadores (mismo dispositivo)'); bl.addEventListener('click', function () { popups.slice().forEach(function (p) { p.close(); }); beginGame(hsel(), selSide, 'medium', rules, null, { local2: true }); });
  var bo = el('button', 'btn small', 'Online (WebRTC)'); bo.addEventListener('click', function () { onlineMenu({ scn: hsel(), side: selSide, rules: rules }); });
  r2.appendChild(bl); if (!(typeof CFG !== 'undefined' && CFG.offline)) r2.appendChild(bo); b.appendChild(r2);
  popup({ title: 'Nueva partida', body: b, noClose: true, width: 360, buttons: [{ label: 'Empezar', primary: true, cb: function () { var arr = Array.isArray(scn) ? scn : Object.values(scn); beginGame(arr[selS].id, selSide, selLv, rules); } }] });
}
async function beginGame(scnId, side, lv, rules, resume, extra) {
  extra = extra || {};
  UI.human = side; UI.level = lv; var seed = resume ? resume.seed : (extra.seed || (Date.now() & 0xffffff) + 1); rules = rules || {};
  var S = G.newState(scnId, { seed: seed, rules: rules }); UI.S = S; UI.sigs = {};
  var W = loadWeights(); UI.W = W; UI.Hm = loadHm(); var ai = G.aiMakeAgent({ W: W, level: lv, seed: seed + 5 });
  if (!extra.local2 && !extra.net && !resume && (UI.hmN || 0) > 60) { await adaptTrain(W, UI.Hm, G.OTHER[side], scnId, 12, rules); }
  var aiSide = G.OTHER[side]; var st = (S.vp.side === aiSide ? 1 : -1) * S.vp.n;
  refreshTokens(S); updateHud(S);
  try { await runHuman(S, ai, { scn: scnId, seed: seed, rules: rules, id: resume ? resume.id : 'g' + Date.now(), resume: resume || null, local2: !!extra.local2, net: extra.net || null }); } catch (e) { var m = el('div', 'txt', 'Error del motor: ' + (e && e.message)); popup({ title: 'Error', body: m }); console.error(e); return; }
  S = UI.S;
  if (!extra.local2 && !extra.net) try { var R = G.aiReward(S, aiSide, st); var base = parseFloat(localStorage.getItem('n1812_base_' + aiSide) || '0'); G.aiLearn(W, ai.log, aiSide, R, base, 0.3, S); localStorage.setItem('n1812_base_' + aiSide, String(0.9 * base + 0.1 * R)); saveWeights(W); } catch (e) { }
  if (!extra.local2 && !extra.net && (UI.hmN || 0) > 30) { try { await adaptTrain(W, UI.Hm, aiSide, scnId, 30, rules); } catch (e) { } }
  try { saveHm(); } catch (e) { }
  try { deleteSave(UI.meta.id); } catch (e) { }
  SFX.play(S.winner === side ? 'win' : 'lose'); var newAch = []; try { if (!extra.local2 && !extra.net) newAch = recordGame(S, side, lv, scnId); } catch (e) { } newAch.forEach(function (n) { floatText('🏆 ' + n); });
  var again = el('div'); again.appendChild(el('div', 'txt', 'Ganador: ' + (S.winner ? G.SIDENAME[S.winner] : 'empate'))); popup({ title: 'Partida terminada', body: again, noClose: true, buttons: [{ label: 'Nueva partida', primary: true, cb: startMenu }] });
}
async function boot() {
  var ld = document.getElementById('loading');
  var man = window.ASSETS; var keys = Object.keys(man);
  await Promise.all(keys.map(function (k) { return loadImg(man[k]).then(function (im) { IMG[k] = im; }); }));
  var mapImg = IMG['__map'];
  var mx = 4096; var cvm = null;
  initScene(document.getElementById('c'), mapImg);
  document.getElementById('bHand').onclick = showHand; document.getElementById('bLog').onclick = showLog;
  document.getElementById('bHelp').onclick = function () { popup({ title: 'Controles', body: 'Móvil: un dedo arrastra el mapa; dos dedos zoom/rotar. PC: ratón arrastrar, rueda zoom, clic derecho rotar, WASD/flechas, Q/E rotar, R/F inclinar. Toca un área para ver sus piezas.', width: 320 }); };
  ld.style.display = 'none'; startMenu();
}
function downscale(img) {
  var max = renderer.capabilities.maxTextureSize || 4096; if (img.width <= max) return img;
  var c = document.createElement('canvas'), k = max / img.width; c.width = max; c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
}
window.addEventListener('load', function () { boot(); });
