// Quinto oráculo independiente: ejecución de órdenes (conjunto de opciones, secuencia de pasos, alternancia, consumo, limpieza).
// Modelo propio a partir de S.areas[a].orders y S.units (no usa funciones del motor para el cálculo esperado).
// Reglas (reglamento, "Order Placement"/"Execute orders"): orden de pasos FM→CP→MA→EV→batallas→RA→CR→PD→atrición; dentro de cada tipo se
// alternan las órdenes empezando por quien decide, y el que tiene más las ejecuta seguidas; toda orden sin hacer con SP amigos presentes
// debe poder elegirse; una orden se ejecuta una sola vez; las órdenes sin efecto se retiran al final del turno.
// Uso: node audit/oracle5.js <partidas> <semilla>
var G = require(process.env.ENGINE || '../engine.js');
var NG = +process.argv[2] || 100, SEED = +process.argv[3] || 1;
var viols = {}, oks = {}, GN = 0;
function viol(id, msg) { (viols[id] = viols[id] || []).push(msg + ' [g' + GN + ']'); }
function ok(id) { oks[id] = (oks[id] || 0) + 1; }
var RANK = { FM: 1, CP: 2, MA: 3, EV: 4, RA: 6, CR: 7, PD: 8 };
function spIn(S, a, side) { var n = 0; (S.areas[a].u || []).forEach(function (id) { var u = S.units[id]; if (u && u.side === side) n++; }); return n; }
function expected(S, type, side) {
  var out = [];
  Object.keys(S.areas).forEach(function (a) {
    (S.areas[a].orders || []).forEach(function (o) {
      if (o.side === side && o.type === type && !o.done) out.push(o.id);
    });
  });
  return out.sort(function (x, y) { return x - y; });
}
var st = null;
function newTurn() { st = { lastRank: 0, type: null, last: null, seenIds: {}, picks: 0 }; }
function allOrders(S) { var l = []; Object.keys(S.areas).forEach(function (a) { (S.areas[a].orders || []).forEach(function (o) { l.push({ a: +a, o: o }); }); }); return l; }
function check(S, r) {
  if (r.k === 'info' && /Inicia el turno|Turno \d/.test(r.text || r.title || '')) { newTurn(); }
  if (r.k === 'selectOrders') {
    newTurn();
    // al empezar la elección, no debe haber órdenes de turnos anteriores
    var left = allOrders(S).filter(function (x) { return !x.o.free || true; });
    if (left.length) viol('O5-CLEAN', 'quedan ' + left.length + ' órdenes del turno anterior al elegir órdenes (m' + S.month + ' t' + S.turn + ')'); else ok('O5-CLEAN');
  }
  if (r.k !== 'chooseOrder') return;
  if (!st) newTurn();
  var T = r.type, side = r.side, rk = RANK[T];
  if (rk == null) { viol('O5-TYPE', 'tipo de orden desconocido ' + T); return; }
  // secuencia de pasos
  if (st.type !== T) {
    if (rk < st.lastRank) viol('O5-SEQ', 'el paso ' + T + ' llega después de uno posterior (rango ' + st.lastRank + ') m' + S.month + ' t' + S.turn); else ok('O5-SEQ');
    st.lastRank = Math.max(st.lastRank, rk); st.type = T; st.last = null; st.picks = 0;
  }
  // soundness + completeness
  var exp = expected(S, T, side), got = r.options.map(function (o) { return o.id; }).sort(function (x, y) { return x - y; });
  if (JSON.stringify(exp) !== JSON.stringify(got)) viol('O5-OPT', side + ' ' + T + ': opciones ' + JSON.stringify(got) + ' ≠ esperadas ' + JSON.stringify(exp) + ' m' + S.month + ' t' + S.turn); else ok('O5-OPT');
  // las áreas de las opciones coinciden con el área real de la orden
  r.options.forEach(function (o) {
    var a = (S.areas[o.area].orders || []).filter(function (x) { return x.id === o.id; })[0];
    if (!a || a.type !== T || a.side !== side) viol('O5-AREA', 'opción ' + o.id + ' no está en el área ' + o.area + ' con tipo/lado correctos');
    else ok('O5-AREA');
  });
  // alternancia: si el mismo bando repite elección habiendo órdenes del otro del mismo tipo, es error (salvo orden de FR46/RU4 "todas primero")
  if (st.last && st.last === side) {
    var other = side === 'FR' ? 'RU' : 'FR';
    if (expected(S, T, other).length && !(S.turnFlags && (S.turnFlags.allFirst || S.turnFlags.ruAllFirst))) viol('O5-ALT', side + ' repite ' + T + ' habiendo órdenes de ' + other + ' m' + S.month + ' t' + S.turn + ' (turnFlags ' + Object.keys(S.turnFlags || {}).join(',') + ')'); else ok('O5-ALT');
  }
  r.options.forEach(function (o) { if (spIn(S, o.area, side) === 0) ok('O5-EMPTY(info: orden sin SP ofrecida como paso)'); });
  st.last = side; st.picks++;
  st.pendingPick = { T: T, side: side, ids: got };
}
function after(S, r, ans) {
  if (r.k !== 'chooseOrder') return;
  var id = ans && ans.id != null ? ans.id : r.options[0].id;
  if (r.options.every(function (o) { return o.id !== id; })) id = r.options[0].id;
  if (st.seenIds[id]) viol('O5-ONCE', 'orden ' + id + ' elegida dos veces'); else ok('O5-ONCE');
  st.seenIds[id] = 1;
}
function pol(S, r) {
  check(S, r);
  var ans;
  if (r.k === 'playEvents') { return []; }
  ans = G.randomPolicy(S, r);
  after(S, r, ans);
  return ans;
}
var t0 = Date.now(), done = 0;
for (var gi = 0; gi < NG; gi++) {
  GN = gi; st = null;
  var scn = [1, 2, 3, 4, 5, 6][gi % 6], seed = SEED * 1000 + gi;
  try { var S = G.newState(scn, { seed: seed }); G.runGame(S, { FR: pol, RU: pol }, 400000); done++; }
  catch (e) { viol('O5-CRASH', e.message.slice(0, 120)); }
}
var ids = Object.keys(viols), tot = 0;
console.log('Oráculo 5 — ejecución de órdenes. Partidas: ' + done + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + 's)');
Object.keys(oks).sort().forEach(function (k) { console.log('  OK ' + k + ': ' + oks[k]); });
if (!ids.length) console.log('SIN VIOLACIONES');
ids.forEach(function (k) { console.log('VIOLACIÓN ' + k + ' ×' + viols[k].length + ': ' + viols[k].slice(0, 4).join(' | ')); });
process.exit(ids.length ? 1 : 0);
