// Cuarto oráculo independiente: completitud y solidez del movimiento por enumeración exhaustiva.
// En cada petición de movimiento enumera fuerzas y rutas posibles y compara su veredicto (modelo propio escrito desde el reglamento: velocidad, fijación,
// detenerse al entrar en área enemiga, áreas fuera de mapa, conexión de entrada enemiga, máx. 4 SP sin líder) con el del motor (checkMove).
// Uso: node audit/oracle4.js <partidas> <semilla>
var G = require(process.env.ENGINE || '../engine.js');
var D = G.D, N = G.N, NG = +process.argv[2] || 50, SEED = +process.argv[3] || 1;
var nb = []; for (var i = 0; i < N; i++) nb.push([]);
D.edges.forEach(function (e) { nb[e[0]].push(e[1]); nb[e[1]].push(e[0]); });
var viols = {}, oks = {}, GN = 0, tested = 0;
function viol(id, msg) { (viols[id] = viols[id] || []).push(msg + ' [g' + GN + ']'); }
function ok(id) { oks[id] = (oks[id] || 0) + 1; }
var SPECIAL = ['disorderly', 'lethargic', 'evasive', 'infight', 'bag6', 'maxMove1', 'maxMove1Side', 'fastMarch', 'hardMarch', 'extremeWeather'];
function special(S) { var tf = S.turnFlags || {}; return SPECIAL.some(function (k) { var v = tf[k]; if (v == null || v === false) return false; if (typeof v === 'object') return Object.keys(v).some(function (x) { return v[x]; }); return true; }); }
function enemyOf(sd) { return sd === 'FR' ? 'RU' : 'FR'; }
function nUnits(S, a, sd) { var c = 0; S.areas[a].u.forEach(function (id) { if (S.units[id].side === sd) c++; }); return c; }
function mySpeed(S, us, forced) { var sp = 9; us.forEach(function (u) { var cav = (u.t === 'C' || u.t === 'K') && u.f; var v = forced ? (cav ? 3 : 2) : (cav ? 2 : 1); if (v < sp) sp = v; }); return sp; }
// veredicto propio; devuelve null si es legal o un texto con el motivo
function mine(S, side, a0, units, leaders, path, forced) {
  var en = nUnits(S, a0, enemyOf(side)), tot = nUnits(S, a0, side);
  if (!leaders.length && units.length > 4) return 'más de 4 SP sin líder';
  if (en > 0 && units.length > Math.max(0, tot - en)) return 'fijados';
  if (path.length > mySpeed(S, units, forced)) return 'velocidad';
  var cur = a0;
  for (var k = 0; k < path.length; k++) {
    var nx = path[k];
    if (nb[cur].indexOf(nx) < 0) return 'sin conexión';
    var off = D.nodes[nx].offmap; if (off && off !== side) return 'fuera de mapa enemigo';
    if (k === 0 && en > 0) { var used = (S.areas[a0].ent && S.areas[a0].ent[enemyOf(side)]) || []; if (used.indexOf(nx) >= 0) return 'conexión enemiga'; }
    if (nUnits(S, nx, enemyOf(side)) > 0 && k < path.length - 1) return 'debe detenerse';
    cur = nx;
  }
  return null;
}
function paths(a0, maxLen) { var out = []; (function dfs(c, p) { if (p.length) out.push(p.slice()); if (p.length >= maxLen) return; nb[c].forEach(function (n) { p.push(n); dfs(n, p); p.pop(); }); })(a0, []); return out; }
function sample(S, arr, k) { var a = arr.slice(), r = []; while (a.length && r.length < k) r.push(a.splice(Math.floor(G.rngNext(S) * a.length), 1)[0]); return r; }
function examine(S, r) {
  if (special(S)) return;
  var side = r.side, a0 = r.area, forced = !!r.forced;
  var av = (r.avail || []).filter(function (id) { return S.units[id] && !S.units[id].mv; });
  if (!av.length) return;
  var ldAll = S.areas[a0].ld.filter(function (l) { return S.leaders[l].side === side && !S.leaders[l].mv && l !== 'alexander' && l !== 'platov'; });
  var hasSpecialLdr = S.areas[a0].ld.some(function (l) { return l === 'alexander' || l === 'platov'; });
  if (hasSpecialLdr) return;
  var forces = [];
  av.forEach(function (id) { forces.push([id]); });
  for (var t = 0; t < 6; t++) { var k = 2 + Math.floor(G.rngNext(S) * Math.min(6, av.length)); if (k <= av.length) forces.push(sample(S, av, k)); }
  forces.push(av.slice(0, 5)); forces.push(av.slice(0, 4));
  var pa = paths(a0, 3);
  forces.forEach(function (ids) {
    var us = ids.map(function (id) { return S.units[id]; });
    var ldrOpts = [[]]; if (ldAll.length) ldrOpts.push(ldAll.slice(0, 1));
    ldrOpts.forEach(function (lds) {
      var extra = []; var usedC = (S.areas[a0].ent && S.areas[a0].ent[enemyOf(side)]) || [];
      if (usedC.length) extra = pa.filter(function (p) { return usedC.indexOf(p[0]) >= 0 && p.length <= 2; }).slice(0, 6);
      sample(S, pa, 14).concat(extra).forEach(function (p) {
        var mv = mine(S, side, a0, us, lds, p, forced);
        var eng = G.checkMove(S, side, a0, { units: ids.slice(), leaders: lds.slice(), path: p }, forced);
        tested++;
        if (mv === null && !eng.ok) viol('O4-ESTRICTO', 'el motor rechaza un movimiento legal (' + eng.why + ') uds ' + ids.length + ' ruta ' + p.length + ' forced ' + forced);
        else if (mv !== null && eng.ok) viol('O4-LAXO', 'el motor acepta un movimiento ilegal (' + mv + ') uds ' + ids.length + ' ruta ' + p.length + ' forced ' + forced);
        else ok('O4-MOV');
      });
    });
  });
}
function pol(S, r) { if (r.k === 'moveForce') examine(S, r);
  if (r.k === 'playEvents') { var pl = r.hand.filter(function (id) { return G.CARD[id] && !G.CARD[id].must && (r.phase !== 'ops' || (G.CARD[id].m && G.CARD[id].m.indexOf('ops') >= 0)); }); if (r.phase === 'ops') pl = pl.filter(function (id) { try { return G.CARD[id].can(S, r.side); } catch (e) { return false; } }); if (pl.length && G.rngNext(S) < 0.5) return [pl[Math.floor(G.rngNext(S) * pl.length)]]; return []; }
  return G.randomPolicy(S, r); }
var t0 = Date.now(), done = 0;
for (var gi = 0; gi < NG; gi++) { GN = gi; try { var S = G.newState([1, 2, 3, 4, 5, 6][gi % 6], { seed: SEED * 1000 + gi }); G.runGame(S, { FR: pol, RU: pol }, 300000); done++; } catch (e) { viol('O4-CRASH', e.message.slice(0, 100)); } }
var ids = Object.keys(viols);
console.log('Cuarto oráculo: partidas ' + done + '/' + NG + ' (' + Math.round((Date.now() - t0) / 1000) + ' s), movimientos evaluados ' + tested);
console.log('Comprobaciones superadas:', JSON.stringify(oks));
if (!ids.length) console.log('SIN VIOLACIONES (oráculo 4)'); else { console.log('VIOLACIONES:'); ids.forEach(function (k) { console.log('  ' + k + ' ×' + viols[k].length); viols[k].slice(0, 5).forEach(function (m) { console.log('      ' + m); }); }); }
