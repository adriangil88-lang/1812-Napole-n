// Segundo oráculo independiente: comprueba transiciones de estado (instantáneas antes/después) sin reutilizar código ni lógica de oracle.js.
// Uso: node audit/oracle2.js <partidas> <semilla>
var G = require(process.env.ENGINE || '../engine.js');
var D = G.D, N = G.N;
var TOT = { FR: { I: 112, C: 14, G: 4, P: 5, A: 6 }, RU: { I: 133, C: 14, K: 14 } };
var NG = +process.argv[2] || 100, SEED = +process.argv[3] || 1;
var viols = {}, oks = {};
function viol(id, msg, g) { (viols[id] = viols[id] || []).push(msg + ' [g' + g + ']'); }
function ok(id) { oks[id] = (oks[id] || 0) + 1; }
// grafo propio desde los datos
var nb = []; for (var i = 0; i < N; i++) nb.push({});
D.edges.forEach(function (e) { nb[e[0]][e[1]] = e[2] ? 'T' : 'R'; nb[e[1]][e[0]] = e[2] ? 'T' : 'R'; });
function snap(S) {
  var o = { u: {}, l: {}, vp: S.vp.n, vps: S.vp.side, init: S.init.side + S.init.n, dev: [], depot: [] };
  Object.keys(S.units).forEach(function (id) { var u = S.units[id]; o.u[id] = { a: u.a, f: u.f, t: u.t, s: u.side }; });
  Object.keys(S.leaders).forEach(function (l) { o.l[l] = S.leaders[l].a; });
  for (var a = 0; a < N; a++) { o.dev.push(S.areas[a].dev); o.depot.push(S.areas[a].depot); }
  return o;
}
function speed(S, ids, forced) {
  var sp = 9;
  ids.forEach(function (id) { var u = S.units[id]; var cav = (u.t === 'C' || u.t === 'K') && u.f; var v = forced ? (cav ? 3 : 2) : (cav ? 2 : 1); sp = Math.min(sp, v); });
  return sp;
}
var cur = 0, pending = null, turnKey = '';
function pol(S, r) {
  var side = r.side;
  // --- verificaciones en cada petición (estado estable entre pasos) ---
  checkState(S, r);
  if (r.k === 'moveForce') {
    pending = null; var ans = G.randomPolicy(S, r);
    if (ans && ans.path && ans.path.length && G.rngNext(S) < 0.35) {   // fuzz: alarga la ruta con un paso extra para comprobar que el motor rechaza velocidades ilegales
      var lastA = ans.path[ans.path.length - 1], ks = Object.keys(nb[lastA]); var nx = +ks[Math.floor(G.rngNext(S) * ks.length)];
      ans = { units: ans.units, leaders: ans.leaders, path: ans.path.concat([nx]), fuzz: true };
    }
    if (ans && ans.units && ans.units.length) {
      var us = ans.units.map(function (id) { return S.units[id]; });
      var legalSpeed = true, c = r.area;
      var sp = speed(S, ans.units, r.forced);
      if (S.turnFlags.maxMove1 || (S.turnFlags.maxMove1Side && S.turnFlags.maxMove1Side[side])) sp = Math.min(sp, 1);
      var fastBonus = !r.forced && S.turnFlags.fastMarch && S.turnFlags.fastMarch[side] ? 2 : 0;
      if (fastBonus) sp = Math.max(sp, 2);
      var edgesOK = true; ans.path.forEach(function (p) { if (!nb[c][p]) edgesOK = false; c = p; });
      var legalM = edgesOK && ans.path.length <= sp;
      if (legalM && !ans.fuzz) pending = { ans: ans, from: r.area, side: side, forced: r.forced, ids: ans.units.slice(), dest: ans.path[ans.path.length - 1], before: snap(S) };
      else if (!legalM && ans.units.length >= 2) pending = { engOK: G.checkMove(S, side, r.area, ans, r.forced), illegal: true, ids: ans.units.slice(), dest: ans.path[ans.path.length - 1], from: r.area, side: side, before: snap(S), why: (edgesOK ? 'ruta ' + ans.path.length + ' > ' + sp : 'sin conexión') + ' forced=' + r.forced + ' tipos=' + us.map(function (u) { return u.t + (u.f ? 'f' : 'x'); }).join('') + ' ldr=' + JSON.stringify(ans.leaders) + ' flags=' + Object.keys(S.turnFlags).filter(function (k) { return S.turnFlags[k] && typeof S.turnFlags[k] !== 'object'; }).join(',') + ' order=' + r.order };
    } else pending = null;
    return ans;
  }
  return pol0(S, r);
}
var evP = {};
function pol0(S, r) {
  if (r.k === 'playEvents') {
    var pl = r.hand.filter(function (id) { return G.CARD[id] && !G.CARD[id].must && (r.phase !== 'ops' || (G.CARD[id].m && G.CARD[id].m.indexOf('ops') >= 0)); });
    if (r.phase === 'ops') pl = pl.filter(function (id) { try { return G.CARD[id].can(S, r.side); } catch (e) { return false; } });
    if (pl.length && G.rngNext(S) < 0.6) return [pl[Math.floor(G.rngNext(S) * pl.length)]];
    return [];
  }
  return G.randomPolicy(S, r);
}
function prevSnapSet(S) { prevSnap = snap(S); }
var prevSnap = null, GN = 0, lastTurnLabel = '';
function checkState(S, r) {
  var g = GN;
  // 1) conservación de fichas
  var cnt = { FR: {}, RU: {} };
  Object.keys(S.units).forEach(function (id) { var u = S.units[id]; cnt[u.side][u.t] = (cnt[u.side][u.t] || 0) + 1; if (u.a < 0 || u.a >= N) viol('O2-POS', 'SP ' + id + ' en área inválida ' + u.a, g); });
  var bad = 0; ['FR', 'RU'].forEach(function (sd) { Object.keys(cnt[sd]).forEach(function (t) { if (cnt[sd][t] > (TOT[sd][t] || 0)) bad++; }); });
  if (bad) viol('O2-POOL', 'más SP en mapa que fichas existentes', g); else ok('O2-POOL');
  // 2) coherencia lista de área ↔ unidad; líderes
  var inc = 0; for (var a = 0; a < N; a++) { S.areas[a].u.forEach(function (id) { if (!S.units[id] || S.units[id].a !== a) inc++; }); S.areas[a].ld.forEach(function (l) { if (S.leaders[l].a !== a) inc++; }); }
  if (inc) viol('O2-LIST', 'listas de área incoherentes', g); else ok('O2-LIST');
  // 3) límites: devastación 0..3, depósitos FR≤7 RU≤14, PV 0..20, iniciativa 1..4
  var dp = { FR: 0, RU: 0 };
  for (a = 0; a < N; a++) { if (S.areas[a].dev < 0 || S.areas[a].dev > 3) viol('O2-DEV', 'devastación ' + S.areas[a].dev, g); if (S.areas[a].depot) dp[S.areas[a].depot]++; }
  if (dp.FR > 7 || dp.RU > 14) viol('O2-DEPOT', 'depósitos FR ' + dp.FR + ' RU ' + dp.RU, g); else ok('O2-DEPOT');
  if (S.vp.n < 0 || S.vp.n > 20 || S.init.n < 1 || S.init.n > 4) viol('O2-TRACK', 'marcadores fuera de rango', g); else ok('O2-TRACK');
  // 4) al empezar un turno nadie está mezclado con el enemigo (todas las batallas resueltas) y nadie tiene marca de movimiento
  var isTurnStart = r.k === 'info' && /Inicia el turno/.test(r.text || '');
  if (isTurnStart) {
    var mix = 0, mv = 0; for (a = 0; a < N; a++) { var f = 0, ru = 0; S.areas[a].u.forEach(function (id) { if (S.units[id].side === 'FR') f++; else ru++; if (S.units[id].mv) mv++; }); if (f && ru) mix++; }
    if (mix) viol('O2-MIX', mix + ' áreas con SP de ambos bandos al inicio de turno', g); else ok('O2-MIX');
    if (mv) viol('O2-MV', mv + ' SP con marca de movimiento al inicio de turno', g); else ok('O2-MV');
    // PV y devastación: la devastación no baja entre turnos salvo evento (FR40 «tierra quemada» no la baja)
    if (prevSnap) for (a = 0; a < N; a++) if (S.areas[a].dev < prevSnap.dev[a] && !S.ev.devDrop) { /* solo informativo */ }
  }
  // 5) tras responder a un movimiento: verificar el resultado
  if (pending && r.k !== 'moveForce') {
    var p = pending; pending = null;
    if (p.illegal) { var arrived = p.ids.filter(function (id) { return S.units[id] && S.units[id].a === p.dest && p.dest !== p.from; }).length; if (arrived === p.ids.length) viol('O2-SPEED', 'movimiento ilegal aceptado por el motor (' + p.why + ') checkMove=' + JSON.stringify(p.engOK && { ok: p.engOK.ok, why: p.engOK.why, speed: p.engOK.speed }), g); else ok('O2-SPEED'); return prevSnapSet(S); }
    var moved = 0, wrong = 0;
    p.ids.forEach(function (id) { var u = S.units[id]; if (!u) return; if (u.a === p.dest) moved++; else if (u.a !== p.from) wrong++; });
    // ninguna SP de la fuerza acaba fuera de origen/destino
    if (wrong) viol('O2-MOVE', 'SP de la fuerza acabaron fuera del origen y del destino', g); else ok('O2-MOVE');
    // las SP ajenas a la fuerza no cambian de área durante la orden
    var stray = 0; Object.keys(p.before.u).forEach(function (id) { if (p.ids.map(String).indexOf(id) >= 0) return; var b = p.before.u[id], u = S.units[id]; if (u && u.a !== b.a && b.s === p.side) stray++; });
    if (stray) viol('O2-STRAY', stray + ' SP aliadas fuera de la fuerza cambiaron de área tras un movimiento', g); else ok('O2-STRAY');
  }
  // 6) un SP agotado nunca se reagrupa a mitad de orden de movimiento/batalla (entre peticiones consecutivas no-recursos)
  if (prevSnap && r.k !== 'info') {
    // sin comprobación (hay cartas/reglas que reagrupan)
  }
  prevSnap = snap(S);
}
var t0 = Date.now(), done = 0, scnN = [1, 2, 3, 4, 5, 6];
for (var gi = 0; gi < NG; gi++) {
  GN = gi; var scn = scnN[gi % scnN.length];
  var S;
  try { S = G.newState(scn, { seed: SEED * 1000 + gi }); } catch (e) { continue; }
  try { G.runGame(S, { FR: pol, RU: pol }, 300000); checkState(S, { k: 'end' }); done++; }
  catch (e) { viol('O2-CRASH', e.message.slice(0, 120), gi); }
  pending = null; prevSnap = null;
}
var ids = Object.keys(viols);
console.log('Segundo oráculo: partidas ' + done + '/' + NG + ' (' + Math.round((Date.now() - t0) / 1000) + ' s)');
console.log('Comprobaciones superadas:', JSON.stringify(oks));
if (!ids.length) console.log('SIN VIOLACIONES (oráculo 2)');
else { console.log('VIOLACIONES:'); ids.forEach(function (k) { console.log('  ' + k + ' ×' + viols[k].length); viols[k].slice(0, 4).forEach(function (m) { console.log('      ' + m); }); }); }
