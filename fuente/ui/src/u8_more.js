// ===== Impacto de batalla, ajustes (texto, daltonismo, idioma), estadísticas y logros =====
// --- Impacto: sacudida de la vista + destello al abrirse la tabla de batalla
(function () {
  if (HUM.battleTable) { var _bt = HUM.battleTable; HUM.battleTable = function (r) { impactFx(); return _bt.apply(this, arguments); }; }
})();
function impactFx() {
  var c = document.querySelector('canvas'); if (!c) return;
  var f = el('div'); f.style.cssText = 'position:fixed;inset:0;z-index:60;pointer-events:none;background:radial-gradient(circle,rgba(255,200,120,.55),rgba(160,0,0,.25) 60%,transparent 80%);animation:imp .55s ease-out forwards'; document.body.appendChild(f);
  c.style.animation = 'shk .45s linear'; setTimeout(function () { c.style.animation = ''; if (f.parentNode) f.parentNode.removeChild(f); }, 600);
}
// --- Ajustes
var CFG = { tz: 0, cb: 0, offline: 0 };
try { var _c = JSON.parse(localStorage.getItem('n1812_cfg') || '{}'); Object.keys(_c).forEach(function (k) { CFG[k] = _c[k]; }); } catch (e) { }
function saveCfg() { try { localStorage.setItem('n1812_cfg', JSON.stringify(CFG)); } catch (e) { } }
function applyCfg() {
  document.documentElement.classList.remove('tz1', 'tz2'); if (CFG.tz) document.documentElement.classList.add('tz' + CFG.tz);
  UI.cb = !!CFG.cb; document.documentElement.classList.toggle('cb', !!CFG.cb);
  document.documentElement.lang = 'es'; document.documentElement.classList.toggle('offl', !!CFG.offline); var ob = document.querySelectorAll('.btn'); Array.prototype.forEach.call(ob, function (x) { if (x.textContent === 'Online (WebRTC)') x.style.display = CFG.offline ? 'none' : ''; });
}
var CBMAP = { 0xffe14d: 0x00bfff, 0x66ff99: 0xffa500, 0xff4040: 0xff00ff, 0x4dd2ff: 0xffffff };
(function () { var _sh = setHighlight; setHighlight = function (a, cb, color) { if (UI.cb && color === undefined) color = 0x00bfff; else if (UI.cb && CBMAP[color]) color = CBMAP[color]; return _sh.call(this, a, cb, color); }; })();
function showSettings() {
  var b = el('div');
  function row(label, opts, key) { var d = el('div', 'mrow'); d.appendChild(el('div', 'mlab', label)); opts.forEach(function (o) { var bt = el('button', 'btn small' + (CFG[key] === o.v ? ' prim' : ''), o.t); bt.addEventListener('click', function () { CFG[key] = o.v; saveCfg(); applyCfg(); Array.prototype.forEach.call(d.querySelectorAll('.btn'), function (x) { x.classList.remove('prim'); }); bt.classList.add('prim'); }); d.appendChild(bt); }); b.appendChild(d); }
  row('Tamaño de texto', [{ t: 'Normal', v: 0 }, { t: 'Grande', v: 1 }, { t: 'Muy grande', v: 2 }], 'tz');
  row('Modo daltónico', [{ t: 'No', v: 0 }, { t: 'Sí', v: 1 }], 'cb');
  row('Modo sin conexión (oculta lo online)', [{ t: 'No', v: 0 }, { t: 'Sí', v: 1 }], 'offline');
  var st = el('div', 'meta', (navigator.onLine ? 'Ahora hay conexión; ' : 'Sin conexión; ') + 'el juego funciona igual: todo está dentro del archivo.'); b.appendChild(st);
  var pb = el('button', 'btn small', 'Preparar para uso sin conexión'); pb.addEventListener('click', prepareOffline); b.appendChild(pb);
  popup({ title: 'Ajustes', body: b, width: 340 });
}
// --- Estadísticas y logros
var STK = 'n1812_stats_v1';
function getStats() { try { return JSON.parse(localStorage.getItem(STK) || '[]'); } catch (e) { return []; } }
function recordGame(S, side, lv, scn) { var a = getStats(); a.push({ t: Date.now(), scn: scn, side: side, lv: lv, win: S.winner === side ? 1 : 0, vp: (S.vp.side === side ? 1 : -1) * S.vp.n, turn: S.turn }); try { localStorage.setItem(STK, JSON.stringify(a.slice(-300))); } catch (e) { } return achievementsNew(a); }
var ACH = [
  ['Primera sangre', 'Gana tu primera partida', function (a) { return a.some(function (g) { return g.win; }); }],
  ['Veterano', 'Juega 10 partidas', function (a) { return a.length >= 10; }],
  ['Napoleón', 'Gana como Francia', function (a) { return a.some(function (g) { return g.win && g.side === 'FR'; }); }],
  ['General Kutuzov', 'Gana como Rusia', function (a) { return a.some(function (g) { return g.win && g.side === 'RU'; }); }],
  ['Sin piedad', 'Gana en dificultad Difícil', function (a) { return a.some(function (g) { return g.win && g.lv === 'hard'; }); }],
  ['Campaña completa', 'Gana en 3 escenarios distintos', function (a) { var s = {}; a.forEach(function (g) { if (g.win) s[g.scn] = 1; }); return Object.keys(s).length >= 3; }],
  ['Racha', 'Gana 3 partidas seguidas', function (a) { var r = 0, m = 0; a.forEach(function (g) { r = g.win ? r + 1 : 0; m = Math.max(m, r); }); return m >= 3; }]
];
function achievementsNew(a) { var seen = {}; try { seen = JSON.parse(localStorage.getItem('n1812_ach') || '{}'); } catch (e) { } var n = []; ACH.forEach(function (x) { if (!seen[x[0]] && x[2](a)) { seen[x[0]] = 1; n.push(x[0]); } }); try { localStorage.setItem('n1812_ach', JSON.stringify(seen)); } catch (e) { } return n; }
function showStats() {
  var a = getStats(), b = el('div'), w = a.filter(function (g) { return g.win; }).length;
  b.appendChild(el('div', 'txt', 'Partidas: ' + a.length + ' · Victorias: ' + w + (a.length ? ' (' + Math.round(100 * w / a.length) + ' %)' : '')));
  [['FR', 'Francia'], ['RU', 'Rusia']].forEach(function (s) { var g = a.filter(function (x) { return x.side === s[0]; }); if (g.length) b.appendChild(el('div', 'txt', 'Como ' + s[1] + ': ' + g.filter(function (x) { return x.win; }).length + '/' + g.length)); });
  if (a.length) { var avg = a.reduce(function (t, g) { return t + g.vp; }, 0) / a.length; b.appendChild(el('div', 'txt', 'PV medios al final: ' + avg.toFixed(1))); }
  b.appendChild(el('div', 'meta', 'Logros:')); var seen = {}; try { seen = JSON.parse(localStorage.getItem('n1812_ach') || '{}'); } catch (e) { }
  ACH.forEach(function (x) { b.appendChild(el('div', 'txt', (seen[x[0]] ? '🏆 ' : '🔒 ') + x[0] + ' — ' + x[1])); });
  popup({ title: 'Estadísticas y logros', body: b, width: 340 });
}
function trAll() { }
window.addEventListener('load', function () {
  applyCfg();
  var sel = document.getElementById('actSel'); if (sel) { [['bSet', '⚙ Ajustes'], ['bStat', '🏆 Estadísticas']].forEach(function (x) { var o = document.createElement('option'); o.value = x[0]; o.textContent = x[1]; sel.appendChild(o); }); }
  var tools = document.getElementById('tools');
  [['bSet', '⚙', 'Ajustes', showSettings], ['bStat', '🏆', 'Logros', showStats]].forEach(function (x) { var bt = document.createElement('button'); bt.id = x[0]; bt.innerHTML = '<b>' + x[1] + '</b><small>' + x[2] + '</small>'; bt.onclick = x[3]; if (tools) tools.appendChild(bt); });
});

// --- Modo sin conexión: pide almacenamiento persistente (para que no se borren partidas) y registra el service worker si se sirve por http(s)
async function prepareOffline() {
  var msg = [];
  try { if (navigator.storage && navigator.storage.persist) { var ok = await navigator.storage.persist(); msg.push(ok ? 'Almacenamiento persistente concedido.' : 'El navegador no garantiza el almacenamiento persistente.'); } } catch (e) { }
  try { if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) { await navigator.serviceWorker.register('sw.js'); msg.push('Copia sin conexión instalada.'); } else msg.push('Abierto como archivo local: ya funciona sin conexión; guarda el HTML en el dispositivo.'); } catch (e) { msg.push('No se pudo registrar la copia sin conexión.'); }
  floatText(msg.join(' '));
}
