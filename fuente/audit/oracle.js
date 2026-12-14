// ORÁCULO INDEPENDIENTE 1812 — recalcula desde el TEXTO del reglamento/Living Rules 1.1 (player aid) y compara con el motor.
// No reutiliza funciones de reglas del motor (solo datos del tablero D.nodes/D.edges y la API runGame/newState).
// Uso: node audit/oracle.js [partidas=60] [semilla=1000]   (ONLY=n para una partida; MUT=nombre para prueba de mutación)
var G = require(process.env.ENGINE || '../engine.js'), D = G.D;
var NG = +process.argv[2] || 60, SEED0 = +process.argv[3] || 1000, ONLY = process.env.ONLY ? +process.env.ONLY : null;
var V = {}, seenSteps = 0, checks = {};
var RING = [];
function viol(id, msg, ctx) { if (process.env.TRACE && (!V[id] || V[id].n < 1)) msg += '\n   --- traza ---\n   ' + RING.join('\n   '); var k = id; (V[k] = V[k] || { n: 0, ex: [] }).n++; if (V[k].ex.length < 3) V[k].ex.push(msg + (ctx ? ' [' + ctx + ']' : '')); }
function ok(id) { checks[id] = (checks[id] || 0) + 1; }

// ---------- TABLAS (transcritas del Player Aid Living Rules 1.1) ----------
var BT = [[0, 2, 0], [3, 5, 1], [6, 9, 2], [10, 13, 3], [14, 17, 4], [18, 22, 5], [23, 27, 6], [28, 33, 7], [34, 9e9, 8]];
function oBattle(v) { if (v < 0) return 0; for (var i = 0; i < BT.length; i++) if (v >= BT[i][0] && v <= BT[i][1]) return BT[i][2]; return 8; }
function oBattleV(v) { return v < 0 ? 0 : oBattle(v); }
function oVP(l) { return l <= 1 ? 0 : l <= 4 ? 1 : l <= 7 ? 2 : l <= 11 ? 3 : 5; }
// filas: tamaño modificado → [0,1,2,3,4,5,fuera]
var AT = [[1, '- - - - - -D -D'], [2, '- - - - -D 1D 1D'], [3, '- - - - 1D 1D 2D'], [4, '- - - -D 1D 2D 2DD'], [5, '- - - 1D 1D 2D 2DD'], [6, '- - -D 1D 1D 2DD 3DD'], [8, '- - 1D 1D 2D 2DD 4DD'], [11, '- -D 1D 1D 2DD 2DD 4DDD'], [14, '-D 1D 1D 2D 2DD 3DD 5DDD'], [20, '1D 1D 2D 2DD 3DD 4DDD 6DDD'], [1e9, '1D 2D 2DD 3DD 4DDD 5DDD 7DDD']];
function oAtt(size, dist) { var row; for (var i = 0; i < AT.length; i++) if (size <= AT[i][0]) { row = AT[i][1]; break; } var c = row.split(' ')[dist > 5 ? 6 : dist]; return { loss: c[0] === '-' ? 0 : +c[0], dev: (c.match(/D/g) || []).length, cell: c }; }
var MAXSP = { FR: { I: 112, C: 14, G: 4, P: 5, A: 6 }, RU: { I: 133, C: 14, K: 14 } };
var FRDIE = { summer: [-1, 2, 2, 3, 4], winter: [-1, -1, 2, 2, 3] };

// ---------- LÍDERES (transcritos de los tableros de líder: estrellas, PV si muere, dado, cartas máx.) ----------
var LD = { alexander: [4, 5, -1, 1], bagration: [2, 1, 0, 3], barclay: [2, 1, 0, 3], chichagov: [1, 1, 0, 2], kutuzov: [3, 2, 'fix1', 2], platov: [1, 0, 0, 1], tormasov: [2, 1, 0, 2], wittgenstein: [1, 1, 0, 2],
  davout: [2, 2, 1, 3], eugene: [3, 3, 0, 3], jerome: [3, 3, -1, 1], murat: [1, 2, 0, 1], napoleon: [4, 10, 1, 4], schwarzenberg: [1, 1, 0, 2] };
Object.keys(LD).forEach(function (k) { var l = D.leaders[k], e = LD[k], bt = l.battle || {};
  var die = bt.dieFixed !== undefined ? 'fix' + bt.dieFixed : (bt.dieMod || 0), mx = bt.maxCards || 1;
  if (l.stars !== e[0]) viol('LDR-DATA', k + ' estrellas ' + l.stars + ' ≠ ' + e[0]); if (l.vp !== e[1]) viol('LDR-DATA', k + ' PV ' + l.vp + ' ≠ ' + e[1]);
  if (die !== e[2] && !(k === 'bagration')) viol('LDR-DATA', k + ' dado ' + die + ' ≠ ' + e[2]); if (mx !== e[3]) viol('LDR-DATA', k + ' cartas ' + mx + ' ≠ ' + e[3]); else ok('LDR-DATA'); });
// ---------- tablas del motor vs tablas del oráculo (todas las celdas) ----------
for (var cv0 = 0; cv0 <= 60; cv0++) { if (G.battleLosses(cv0) !== oBattle(cv0)) viol('TAB-BATTLE', 'tabla de batalla en ' + cv0 + ': motor ' + G.battleLosses(cv0) + ' oráculo ' + oBattle(cv0)); else ok('TAB-BATTLE'); }
for (var el0 = 0; el0 <= 40; el0++) { if (G.vpShiftFor(el0) !== oVP(el0)) viol('TAB-VP', 'PV por ' + el0 + ' SP perdidos: motor ' + G.vpShiftFor(el0) + ' oráculo ' + oVP(el0)); else ok('TAB-VP'); }
for (var sz0 = 0; sz0 <= 30; sz0++) for (var ds0 = 0; ds0 <= 6; ds0++) { var ea = G.attritionCell(sz0, ds0), eb = oAtt(sz0, ds0); if (ea.loss !== eb.loss || ea.dev !== eb.dev) viol('TAB-ATT', 'tabla atrición tamaño ' + sz0 + ' dist ' + ds0 + ': motor ' + ea.loss + '/' + ea.dev + ' oráculo ' + eb.loss + '/' + eb.dev); else ok('TAB-ATT'); }
[['FR', 0], ['FR', 1], ['FR', 2], ['FR', 3], ['FR', 4], ['FR', 5], ['RU', 0], ['RU', 1], ['RU', 2], ['RU', 3], ['RU', 4], ['RU', 5]].forEach(function (f) { [true, false].forEach(function (w) { [true, false].forEach(function (df) { G.__w = w; var S0 = { winter: w }; if (G.dieValue(S0, f[0], f[1], df) !== oDie(f[0], f[1], df, w)) viol('TAB-DIE', 'dado ' + f[0] + ' cara ' + (f[1] + 1) + ' invierno=' + w + ' defensor=' + df); else ok('TAB-DIE'); }); }); });
// ---------- helpers independientes ----------
var adj = D.nodes.map(function () { return []; });
D.edges.forEach(function (e) { adj[e[0]].push({ to: e[1], w: e[2] ? 2 : 1, road: !e[2], track: e[2] }); adj[e[1]].push({ to: e[0], w: e[2] ? 2 : 1, road: !e[2], track: e[2] }); });
function units(S, a, side) { return S.areas[a].u.map(function (id) { return S.units[id]; }).filter(function (u) { return !side || u.side === side; }); }
function nSP(S, a, side) { return units(S, a, side).length; }
function oSupplyDist(S, side, from) {
  var dist = {}; dist[from] = 0; var open = [from], enemy = side === 'FR' ? 'RU' : 'FR';
  while (open.length) {
    open.sort(function (x, y) { return dist[x] - dist[y]; }); var a = open.shift(); var d = dist[a];
    var src = (S.areas[a].depot === side) || (D.nodes[a].supply === side);
    if (src && nSP(S, a, enemy) === 0) return d;
    if (a !== from && nSP(S, a, enemy) > 0) continue;
    adj[a].forEach(function (c) { if (D.nodes[c.to].offmap && D.nodes[c.to].offmap !== side) return; var nd = d + c.w; if (dist[c.to] === undefined || nd < dist[c.to]) { dist[c.to] = nd; open.push(c.to); } });
  }
  return 99;
}
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function nameToId(nm) { for (var i = 0; i < D.nodes.length; i++) if (D.nodes[i].name === nm) return i; return -1; }
var SIDE = { 'Francia': 'FR', 'Rusia': 'RU' };

// ---------- invariantes de estado ----------
function stateChecks(S, ctx) {
  var cnt = { FR: {}, RU: {} }, dep = { FR: 0, RU: 0 };
  Object.keys(S.units).forEach(function (id) { var u = S.units[id]; cnt[u.side][u.t] = (cnt[u.side][u.t] || 0) + 1; if (u.a < 0 || u.a >= D.nodes.length) viol('INV-AREA', 'unidad fuera de mapa', ctx); });
  ['FR', 'RU'].forEach(function (sd) { Object.keys(cnt[sd]).forEach(function (t) { if (cnt[sd][t] > (MAXSP[sd][t] || 0)) viol('INV-SPTOT', sd + t + ' ' + cnt[sd][t] + '>' + MAXSP[sd][t], ctx); }); });
  S.areas.forEach(function (A, a) {
    if (A.depot) dep[A.depot]++;
    if (A.dev < 0 || A.dev > 3) viol('INV-DEV', 'devastación ' + A.dev + ' en ' + D.nodes[a].name, ctx);
    var f = nSP(S, a, 'FR'), r = nSP(S, a, 'RU');
    if (f > 0 && r === 0 && A.ctrl !== 'FR') viol('CTRL', 'área solo FR no controlada por FR: ' + D.nodes[a].name, ctx);
    if (r > 0 && f === 0 && A.ctrl !== 'RU') viol('CTRL', 'área solo RU no controlada por RU: ' + D.nodes[a].name, ctx);
    A.ld.forEach(function (l) { if (S.leaders[l].a !== a) viol('INV-LEADER', 'líder ' + l + ' no coincide con su área', ctx); });
    if (A.depot && A.depot === 'FR' && r > 0 && f === 0 && false) viol('DEPOT', 'depósito FR con solo enemigos', ctx);
  });
  if (dep.FR > 7) viol('INV-DEPOT', 'depósitos FR ' + dep.FR + '>7 (7 marcadores en el juego)', ctx);
  if (dep.RU > 14) viol('INV-DEPOT', 'depósitos RU ' + dep.RU + '>14', ctx);
  if (S.vp.n < 0 || S.vp.n > 20) viol('INV-VP', 'PV fuera de la pista 0-20: ' + S.vp.n, ctx);
  if (S.init.n < 1 || S.init.n > 4) viol('INV-INIT', 'iniciativa fuera de 1-4: ' + S.init.n, ctx);
  ['FR', 'RU'].forEach(function (sd) { var tot = 0; Object.keys(S.blocks[sd]).forEach(function (k) { if (S.blocks[sd][k] < 0) viol('INV-ORD', 'bloques negativos ' + sd + k, ctx); }); });
  ok('INV');
}

// Línea de comunicación (reglamento paso 14): cada depósito traza ≤4 conexiones de CARRETERA (no senderos), sin SP enemigos, hasta otro depósito amigo
// que a su vez llegue a una fuente de suministro. Tras el paso, todo depósito restante debe cumplirlo.
function roadReach(S, side, from, maxd) {
  var enemy = side === 'FR' ? 'RU' : 'FR', dist = {}; dist[from] = 0; var q = [from], out = [];
  while (q.length) { var a = q.shift(); if (dist[a] >= maxd) continue; adj[a].forEach(function (c) { if (!c.road || dist[c.to] !== undefined || (D.nodes[c.to].offmap && D.nodes[c.to].offmap !== side)) return; if (nSP(S, c.to, enemy) > 0) return; dist[c.to] = dist[a] + 1; out.push(c.to); q.push(c.to); }); }
  return out;
}
function locCheck(S, ctx) {
  ['FR', 'RU'].forEach(function (sd) {
    var deps = []; S.areas.forEach(function (A, a) { if (A.depot === sd) deps.push(a); });
    var srcs = []; D.nodes.forEach(function (n, a) { if (n.supply === sd) srcs.push(a); });
    var okSet = {}; srcs.forEach(function (a) { okSet[a] = 1; });
    var changed = true; while (changed) { changed = false; deps.forEach(function (d) { if (okSet[d]) return; var r = roadReach(S, sd, d, 4); if (r.some(function (x) { return okSet[x]; })) { okSet[d] = 1; changed = true; } }); }
    deps.forEach(function (d) { if (!okSet[d]) viol('LOC', 'depósito ' + sd + ' en ' + D.nodes[d].name + ' sin línea de comunicación (≤4 carreteras hasta fuente)', ctx); else ok('LOC'); });
  });
}
function leaderElimCheck(S, ctx) {
  S.areas.forEach(function (A, a) { A.ld.forEach(function (l) { var sd = S.leaders[l].side, en = sd === 'FR' ? 'RU' : 'FR'; if (nSP(S, a, en) > 0 && !units(S, a, sd).some(function (u) { return u.f; })) viol('LDR-ELIM', 'líder ' + l + ' en ' + D.nodes[a].name + ' con SP enemigos y sin SP frescos propios', ctx); else ok('LDR-ELIM'); }); });
}
// ---------- reglas por mensaje ----------
var cur = { battle: null }; var lastState = null; var vpM = null, logSeen = 0, pendInit = null;
function oVPShift(m, side, n) { if (m.side === side) m.n += n; else { m.n -= n; if (m.n < 0) { m.side = side; m.n = -m.n; } } if (m.n >= 20) m.n = 20; }
var prevCtrl = null;
function keyCityCheck(S, newLines, ctx) {
  if (S.suddenDeath) { prevCtrl = S.areas.map(function (A) { return A.ctrl; }); return; }   // muerte súbita: el marcador ya no se mueve
  var now = S.areas.map(function (A) { return A.ctrl; });
  if (prevCtrl) D.nodes.forEach(function (n, a) {
    if (!n.keyCity || prevCtrl[a] === now[a]) return;
    var hit = newLines.some(function (l) { var m = /^PV: (Francia|Rusia) \+(\d+)/.exec(l); return m && SIDE[m[1]] === now[a] && (+m[2] === n.keyCity || n.nameEn === 'Moscow'); });
    if (!hit && n.nameEn === 'Moscow') hit = true;   // Moscú: reglas de escenario (campaña: una sola vez)
    if (!hit) viol('VP-KEYCITY', now[a] + ' gana el control de ' + D.nodes[a].name + ' (valor ' + n.keyCity + ') sin desplazar los PV | log: ' + S.log.slice(-5).join(' // ') + ' | nuevos: ' + newLines.length, ctx); else ok('VP-KEYCITY');
  });
  prevCtrl = now;
}
function vpModelStep(S, ctx) {
  var newLines = (vpM && S.log.length >= logSeen) ? S.log.slice(logSeen) : (vpM ? S.log.slice() : []);
  keyCityCheck(S, newLines, ctx);
  if (!vpM) { vpM = { side: S.vp.side, n: S.vp.n }; logSeen = S.log.length; return; }
  var L = S.log, from = logSeen; if (L.length < logSeen) from = 0;     // el log del motor se trunca a 400
  for (var i = from; i < L.length; i++) { var m = /^PV: (Francia|Rusia) \+(\d+) → (Francia|Rusia) (\d+)/.exec(L[i]); if (!m) continue;
    oVPShift(vpM, SIDE[m[1]], +m[2]); if (!(vpM.n === +m[4] && (vpM.n === 0 || vpM.side === SIDE[m[3]]))) viol('VP-TRACK', 'tras ' + L[i] + ': oráculo ' + vpM.side + ' ' + vpM.n, ctx); else ok('VP-TRACK'); }
  logSeen = L.length;
  if (vpM.n !== S.vp.n || (vpM.n > 0 && vpM.side !== S.vp.side)) { viol('VP-STATE', 'PV motor ' + S.vp.side + ' ' + S.vp.n + ' ≠ oráculo ' + vpM.side + ' ' + vpM.n, ctx); vpM = { side: S.vp.side, n: S.vp.n }; } else ok('VP-STATE');
}
function ruleInfo(S, r, ctx) {
  var t = r.title || '', x = String(r.text || ''); var xn = x.replace(/\n/g, ' / ');
  var m;
  // ATRICIÓN
  if ((m = /^Atrición en (.+)$/.exec(t))) {
    var tm = /^(Francia|Rusia): (\d+) SP, tamaño modificado (-?\d+), distancia (\d+|fuera de suministro) → «(.+)»/.exec(x);
    if (!tm) { viol('ATT-FMT', 'formato: ' + x.slice(0, 100), ctx); return; }
    var a = nameToId(m[1]); var sd = SIDE[tm[1]], sp = +tm[2], mod = +tm[3], dist = /fuera/.test(tm[4]) ? 6 : +tm[4], cell = tm[5];
    // distancia: se calcula en el estado ACTUAL (la atrición se aplica a todos a la vez; las pérdidas aún no se han ejecutado)
    var cellOr = oAtt(mod, dist); var cellTxt = cellOr.cell.replace('D', 'D');
    var norm = function (c) { return c.replace(/\s/g, ''); };
    if (norm(cell) !== norm(cellOr.cell)) viol('ATT-TABLE', 'tabla: tamaño ' + mod + ' dist ' + dist + ' → motor «' + cell + '» oráculo «' + cellOr.cell + '»', ctx);
    else ok('ATT-TABLE');
    var lm = /Pérdidas: (\d+), devastación \+(\d+)/.exec(x); if (!lm) { viol('ATT-FMT', x.slice(0, 120), ctx); return; }
    var loss = +lm[1], dv = +lm[2];
    var fg = /Forrajeo ×(\d+)/.exec(x); var nf = fg ? +fg[1] : 0;
    var exp = Math.max(0, cellOr.loss - 2 * nf); var cur0 = S.areas[a].dev; var room = 3 - cur0;
    var expDv = Math.min(cellOr.dev, Math.max(0, room)); var over = cellOr.dev > room ? 1 : 0;
    if (cellOr.dev === 0) over = 0;
    // si el resultado base es «-» (0) no hay devastación; si no se puede aplicar el total, +1 pérdida (en total)
    if (cellOr.dev > 0 && cell.indexOf('D') >= 0) { /* siempre */ }
    var expLoss = exp + over;                                  // lectura A: Forrajeo reduce la tabla, luego +1 por devastación
    var expLossB = Math.max(0, cellOr.loss + over - 2 * nf);   // lectura B: +1 y luego Forrajeo sobre el total
    if (loss !== expLoss && loss === expLossB) { ok('ATT-LOSS-AMBIG(B)'); expLoss = expLossB; }
    if (loss !== expLoss) viol('ATT-LOSS', 'pérdidas: motor ' + loss + ' oráculo ' + expLoss + ' (celda ' + cellOr.cell + ', forrajeo ' + nf + ', dev ' + cur0 + ')', ctx); else ok('ATT-LOSS');
    // devastación: el motor informa la subida real o la de la tabla; comprobamos coherencia con el estado posterior en otra regla
    // tamaño modificado: SP + dev(+1 por nivel) - 3 si ciudad clave  (+/- clima/cartas/líderes: rango)
    var SS = cur.attSnap || S, flags = SS.turnFlags || {};
    var wv = cur.wmod ? cur.wmod[sd] : 0;
    var lead = 0; if (sd === 'RU') { var ldsA = SS.areas[a].ld.filter(function (l) { return SS.leaders[l].side === 'RU'; }); var best = null, bs = -1; ldsA.forEach(function (l) { var st = D.leaders[l].stars; if (st > bs) { bs = st; best = l; } }); var tiedT = ldsA.filter(function (l) { return D.leaders[l].stars === bs; }); if (tiedT.indexOf('tormasov') >= 0 && (tiedT.length === 1 || (SS.areas[a].cmd && SS.areas[a].cmd.RU === 'tormasov'))) lead = -2; }
    else if (SS.areas[a].ld.indexOf('murat') >= 0) lead = +1;
    var dvm = ((SS.ev && SS.ev.devMult) || 1) * (flags.devMult || 1); var expSize = sp + SS.areas[a].dev * dvm - (D.nodes[a].keyCity ? 3 : 0) + wv + lead;
    var cardFx = (flags.attMod && flags.attMod[sd]);
    if (!cardFx && mod !== expSize) viol('ATT-SIZE', 'tamaño modificado: motor ' + mod + ' oráculo ' + expSize + ' (SP ' + sp + ', dev ' + SS.areas[a].dev + ', ciudad ' + (D.nodes[a].keyCity ? 1 : 0) + ', clima ' + wv + ', líder ' + lead + ') en ' + m[1], ctx); else if (!cardFx) ok('ATT-SIZE');
    // nº de SP
    if (sp !== nSP(S, a, sd)) viol('ATT-SP', 'SP informados ' + sp + ' ≠ presentes ' + nSP(S, a, sd) + ' en ' + m[1], ctx); else ok('ATT-SP');
    // distancia independiente
    var od = oSupplyDist(cur.attSnap || S, sd, a); var odd = od > 5 ? 6 : od;
    var sp2 = (S.turnFlags && S.turnFlags.supplyPlus && S.turnFlags.supplyPlus[sd]) || 0; if (odd + sp2 !== dist && !(odd > 5 && dist >= 6) && !(S.turnFlags && S.turnFlags.attMod && false)) viol('ATT-DIST', 'distancia: motor ' + (dist === 6 ? 'fuera' : dist) + ' oráculo ' + (odd === 6 ? 'fuera' : odd) + ' en ' + m[1] + ' (' + sd + ')', ctx); else ok('ATT-DIST');
    return;
  }
  // BATALLA: inicio
  if ((m = /^Batalla en (.+)$/.exec(t))) {
    var bm = /Atacante: (Francia|Rusia) \((\d+) SP\) \/ Defensor: (Francia|Rusia) \((\d+) SP\)/.exec(xn);
    if (bm) {
      var ba = nameToId(m[1]); cur.battle = { a: ba, atk: SIDE[bm[1]], def: SIDE[bm[3]], atkN: +bm[2], defN: +bm[4], snap: clone(S), fort: /fortaleza/.test(x) };
      var fortNode = D.nodes[ba].fortress ? true : false;
      if (fortNode !== cur.battle.fort) viol('BAT-FORT', 'fortaleza: motor ' + cur.battle.fort + ' mapa ' + fortNode + ' en ' + m[1], ctx); else ok('BAT-FORT');
      // el nº de SP del defensor debe ser el del área
      if (cur.battle.defN !== nSP(S, ba, cur.battle.def)) viol('BAT-DEFSP', 'defensor ' + cur.battle.defN + ' ≠ ' + nSP(S, ba, cur.battle.def) + ' en ' + m[1], ctx); else ok('BAT-DEFSP');
    }
    return;
  }
  if (t === 'Eventos de batalla revelados' && cur.battle) {
    cur.battle.cards = { FR: ((r.cards && r.cards.FR) || []).filter(function (c) { return c; }).map(String), RU: ((r.cards && r.cards.RU) || []).filter(function (c) { return c; }).map(String) };
    var cm = /Francia: (.+) \/ Rusia: (.+)/.exec(x.replace(/\n/g, ' / ')); cur.battle.plain = !!cm && /^(ninguna|Dummy)$/.test(cm[1].trim()) && /^(ninguna|Dummy)$/.test(cm[2].trim());
  }
  if (t === 'Pérdidas' && cur.battle) {
    var pm = /Pérdidas que sufre Francia: (\d+)\s*\/?\s*Pérdidas que sufre Rusia: (\d+)/.exec(x.replace(/\n/g, ' / '));
    var b = cur.battle; if (pm && b.plain && b.tab) {
      var snap = b.snap, fort = D.nodes[b.a].fortress, sufre = { FR: +pm[1], RU: +pm[2] };
      var inflictedOn = {}; inflictedOn[b.def] = b.tab[b.atk]; inflictedOn[b.atk] = b.tab[b.def];     // tabla: pérdidas que sufre cada uno
      var dfOrd = snap.areas[b.a].orders.filter(function (o) { return o.type === 'DF' && o.side === b.def; }).length > 0;
      var defInf = units(snap, b.a, b.def).some(function (u) { return u.t === 'I' || u.t === 'P' || u.t === 'A' || u.t === 'G'; });
      var defFreshInf = units(snap, b.a, b.def).some(function (u) { return u.f && (u.t === 'I' || u.t === 'P' || u.t === 'A' || u.t === 'G'); });
      var expD = inflictedOn[b.def] - (dfOrd && defInf ? 1 : 0) - ((D.nodes[b.a].nameEn === 'Riga' && b.def === 'RU') ? 1 : 0); if (expD < 0) expD = 0;   // Riga: pérdidas rusas −1 al defender (Living Rules)
      var expA = inflictedOn[b.atk] + (fort && defFreshInf ? 1 : 0);
      if (sufre[b.def] !== expD) viol('BAT-LOSS-DEF', 'pérdidas del defensor ' + sufre[b.def] + ' ≠ ' + expD + ' (tabla ' + inflictedOn[b.def] + ', Defender=' + dfOrd + ')', ctx); else ok('BAT-LOSS-DEF');
      if (sufre[b.atk] !== expA) viol('BAT-LOSS-ATK', 'pérdidas del atacante ' + sufre[b.atk] + ' ≠ ' + expA + ' (tabla ' + inflictedOn[b.atk] + ', fortaleza=' + fort + ')', ctx); else ok('BAT-LOSS-ATK');
      b.suf = sufre;
    }
    if (pm && !b.plain && b.tab && b.cards) {
      var allc2 = b.cards.FR.concat(b.cards.RU);
      if (!allc2.some(function (id) { return CANCEL[id] || BC_UNMODELED[id] || id === 'FR32' || id === 'RU40'; })) {
        var sn = b.snap, fort2 = D.nodes[b.a].fortress, suf2 = { FR: +pm[1], RU: +pm[2] };
        [b.atk, b.def].forEach(function (sdx) {
          var other = sdx === 'FR' ? 'RU' : 'FR', base = b.tab[other]; if (base === undefined) return;
          var dfO = sn.areas[b.a].orders.filter(function (o) { return o.type === 'DF' && o.side === b.def; }).length > 0;
          var dfI = units(sn, b.a, b.def).some(function (u) { return isInfT(u.t) || u.t === 'G'; });
          var defFI = units(sn, b.a, b.def).some(function (u) { return u.f && (isInfT(u.t) || u.t === 'G'); });
          var dfCard = (b.def === 'FR' && b.cards.FR.indexOf('FR28') >= 0) || (b.def === 'RU' && b.cards.RU.indexOf('RU33') >= 0); var dfAmt = (dfO || dfCard) && dfI ? ((b.def === 'RU' && b.cards.RU.indexOf('RU33') >= 0 && dfO) ? 2 : 1) : 0;
          var e = base + (sdx === b.def ? -dfAmt - ((D.nodes[b.a].nameEn === 'Riga' && sdx === 'RU') ? 1 : 0) : (fort2 && defFI ? 1 : 0)) + bcLossMods(sn, b, sdx, b.cards);
          if (e < 0) e = 0;
          var alt = e;   // la carta de recuperación (FR33/FR50) puede dejar un SP de infantería fresco que activa el +1 de fortaleza
          if (fort2 && sdx === b.atk && b.def === 'FR' && !defFI && (b.cards.FR.indexOf('FR33') >= 0 || b.cards.FR.indexOf('FR50') >= 0) && units(sn, b.a, 'FR').some(function (u) { return !u.f && (isInfT(u.t) || u.t === 'G'); })) alt = e + 1;
          if (suf2[sdx] !== e && suf2[sdx] !== alt) viol('BAT-LOSS-CARD', sdx + ' sufre ' + suf2[sdx] + ' ≠ ' + e + ' (tabla ' + base + ', cartas ' + allc2.join(',') + ')', ctx); else ok('BAT-LOSS-CARD');
        });
      }
    }
  }
  if (t === 'Batalla empatada' && cur.battle && cur.battle.plain) {
    var b2 = cur.battle, wm = /gana (Francia|Rusia) \((.+)\)/.exec(x), w = wm ? SIDE[wm[1]] : null;
    var bridge = /puentes/.test(x), fortt = /fortaleza/.test(x);
    var exw = (fortt || bridge) ? b2.def : S.init.side;
    if (b2.suf && b2.suf.FR !== b2.suf.RU) viol('BAT-TIE', 'empate declarado con pérdidas distintas', ctx);
    if (w && w !== exw) viol('BAT-TIE', 'empate: gana ' + w + ' pero la regla da ' + exw + ' (' + x.slice(0, 80) + ')', ctx); else ok('BAT-TIE');
    if (fortt !== !!D.nodes[b2.a].fortress && /fortaleza/.test(x)) viol('BAT-TIE', 'empate por fortaleza en área sin fortaleza', ctx);
  }
  if (t === 'Evento jugado' && cur.battle && /Retaguardia obstinada/.test(x)) cur.battle.rear = true;   // FR30/RU23 cancela persecución (carta posterior al resultado)
  if (t === 'Resultado de la batalla' && cur.battle && cur.battle.plain && cur.battle.suf) {
    var b3 = cur.battle, rm = /^(Francia|Rusia) gana/.exec(x), wn = rm ? SIDE[rm[1]] : null;
    var lossBy = b3.suf; var exw2 = lossBy.FR < lossBy.RU ? 'FR' : lossBy.RU < lossBy.FR ? 'RU' : null;
    if (wn && exw2 && wn !== exw2) viol('BAT-WIN', 'gana ' + wn + ' pero sufre más pérdidas (FR ' + lossBy.FR + ', RU ' + lossBy.RU + ')', ctx); else ok('BAT-WIN');
    b3.winner = wn;
  }
  if (t === 'Persecución de caballería' && cur.battle && cur.battle.winner) {
    var b4 = cur.battle, pu = /^(Francia|Rusia): (\d+)\s+\(.*?\) \/ (Francia|Rusia): (\d+)/.exec(x.replace(/\n/g, ' / '));
    if (pu) {
      var pv = {}; pv[SIDE[pu[1]]] = +pu[2]; pv[SIDE[pu[3]]] = +pu[4];
      var cavv = function (sd) { var v = (sd === 'FR' && S.areas[b4.a].ld.indexOf('murat') >= 0) ? 1 : 0; units(S, b4.a, sd).forEach(function (u) { if (u.f && u.t === 'C') v += 1; if (u.f && u.t === 'K') v += 2; }); return v; };
      var wv = cavv(b4.winner), lv = cavv(b4.winner === 'FR' ? 'RU' : 'FR');
      if (pv[b4.winner] !== wv || pv[b4.winner === 'FR' ? 'RU' : 'FR'] !== lv) viol('PURS-VAL', 'valores de persecución motor ' + JSON.stringify(pv) + ' oráculo ganador ' + wv + ' perdedor ' + lv, ctx); else ok('PURS-VAL');
      var exl = Math.max(0, wv - lv); var lm2 = /(\d+) SP|eliminar[áa]? (\d+)|sufre (\d+)/.exec(x.split('→')[1] || ''); var got = /sin pérdidas/.test(x) ? 0 : (lm2 ? +(lm2[1] || lm2[2] || lm2[3]) : null);
      if (got !== null && b4.plain && !b4.rear && got !== exl) viol('PURS-LOSS', 'pérdidas por persecución ' + got + ' ≠ ' + exl + ' | ' + x.replace(/\n/g, ' / ') + ' | estado ' + JSON.stringify(units(S, b4.a, b4.winner).map(function (u) { return u.t + (u.f ? 'f' : 'x'); })) + JSON.stringify(units(S, b4.a, b4.winner === 'FR' ? 'RU' : 'FR').map(function (u) { return u.t + (u.f ? 'f' : 'x'); })), ctx); else if (got !== null && b4.plain) ok('PURS-LOSS');
    }
  }
  // VP por baja
  if (t === 'Puntos de victoria') {
    var vm = /perdió (\d+) SP eliminados → (Francia|Rusia) avanza el marcador de PV (\d+)/.exec(x);
    if (vm && cur.battle && cur.battle.snap) {
      var bb = cur.battle, loserSd = /^Francia/.test(x) ? 'FR' : 'RU';
      var tot = function (St, sd) { return Object.keys(St.units).filter(function (id) { return St.units[id].side === sd; }).length; };
      var elimReal = tot(bb.snap, loserSd) - tot(S, loserSd);
      var exv = oVP(+vm[1]) + (((loserSd === 'FR' && bb.snap.areas[bb.a].ld.indexOf('napoleon') >= 0) || (loserSd === 'RU' && bb.snap.areas[bb.a].ld.indexOf('alexander') >= 0)) ? 1 : 0);
      if (+vm[1] !== elimReal) viol('VP-ELIM', 'SP eliminados informados ' + vm[1] + ' ≠ diferencia real ' + elimReal, ctx); else ok('VP-ELIM');
      if (+vm[3] !== exv) viol('VP-SHIFT', 'PV por ' + vm[1] + ' SP perdidos' + (exv > oVP(+vm[1]) ? ' + líder (Zar/Napoleón)' : '') + ': motor ' + vm[3] + ' oráculo ' + exv, ctx); else ok('VP-SHIFT');
    }
  }
}
function ruleBattleTable(S, r, ctx) {
  var x = String(r.text || '');
  x.split('\n').forEach(function (line) {
    var m = /^(Francia|Rusia): valor de combate ([\d.,]+) \+ dado (-?\d+) = (-?[\d.,]+) → inflige (\d+) pérdidas/.exec(line.trim()); if (!m) return;
    var cv = parseFloat(m[2].replace(',', '.')), die = +m[3], tot = parseFloat(m[4].replace(',', '.')), loss = +m[5], sd = SIDE[m[1]];
    if (Math.floor(cv + die + 1e-9) !== tot) viol('BAT-SUM', 'valor+dado ≠ total: ' + line.slice(0, 90), ctx); else ok('BAT-SUM');
    var el = oBattle(Math.floor(tot + 1e-9)); // el valor se redondea hacia abajo en la tabla
    // pérdidas "inflige" = columna de tabla ± modificadores de carta/defensa/fortaleza (se contrastan abajo)
    if (loss !== el) { /* puede haber modificadores: se registra aparte */ (checks['BAT-LOSSMOD'] = checks['BAT-LOSSMOD'] || 0); }
    else ok('BAT-TABLE');
    // dado válido
    var inv = (S.month >= 11 || S.month <= 3) ? 'winter' : null; // el invierno empieza en octubre (reglas especiales): se usa lista amplia
    if (sd === 'FR' && die === -1 && false) {}
    // CV recalculado con el estado de la batalla (solo si nadie jugó cartas y sin líderes con habilidad de CV)
    var b = cur.battle; if (b) { b.tab = b.tab || {}; b.tab[sd] = loss; }
    if (b && b.snap && b.plain) {
      var fortB = D.nodes[b.a].fortress, cvo = 0;
      units(b.snap, b.a, sd).forEach(function (u) {
        var v = 0; if (u.f) { v = (u.t === 'I' || u.t === 'P' || u.t === 'A') ? 1 : u.t === 'G' ? 1.5 : u.t === 'C' ? (fortB ? 0.5 : 1) : 0; }
        var tf = b.snap.turnFlags || {}; var fm1 = tf.fm1 && tf.fm1[sd];   // Marcha dura (FR1/FR2): las órdenes de Marcha forzada combaten ×1
        if (u.xf && !fm1) v *= 0.5; if (tf.fmAllFR && sd === 'FR' && u.mv && !u.xf) v *= 0.5;   // Clima gélido: todas las fuerzas FR en movimiento
        if (u.attacker && u.viaBridge && sd === b.atk) v *= 0.5; cvo += v;
      });
      if (Math.abs(cvo - cv) > 1e-9) viol('BAT-CV', sd + ' valor de combate motor ' + cv + ' oráculo ' + cvo, ctx); else ok('BAT-CV');
    }
    if (b && b.snap && !b.plain && b.cards) {
      var allc = b.cards.FR.concat(b.cards.RU); allc.forEach(function (id) { BCOV[id] = (BCOV[id] || 0) + 1; });
      var rg = bcRange(b.snap, b, sd, b.cards, b.snap.init);
      var unmod = allc.some(function (id) { return CANCEL[id] || id === 'FR32' || id === 'RU40'; });
      if (unmod) { allc.forEach(function (id) { BCSKIP[id] = (BCSKIP[id] || 0) + 1; }); }
      else if (cv < rg.lo - 1e-9 || cv > rg.hi + 1e-9) viol('BAT-CV-CARD', (process.env.DBGX ? JSON.stringify({dbg: rg.dbg, g: units(S, b.a, b.atk).map(function (u) { return [u.id, u.t, u.f, u.entFrom, u.attacker]; }), ent: S.areas[b.a].ent}) : '') + sd + ' valor de combate motor ' + cv + ' fuera del rango del oráculo [' + rg.lo + ', ' + rg.hi + '] con cartas ' + allc.join(','), ctx);
      else ok('BAT-CV-CARD');
    }
    if (b && b.snap && !b.cvDone) {
      var us = units(b.snap, b.a, sd).filter(function () { return true; });
      // atacante: unidades que entraron — el motor modifica la composición; solo se comprueba para el DEFENSOR (sus SP son los del área)
      if (sd === b.def) {
        var cvx = 0, fort = D.nodes[b.a].fortress;
        us.forEach(function (u) {
          if (!u.f) return; var v = 0;
          if (u.t === 'I' || u.t === 'P' || u.t === 'A') v = 1; else if (u.t === 'G') v = 1.5; else if (u.t === 'C') v = fort ? 0.5 : 1; else if (u.t === 'K') v = 0;
          cvx += v;
        });
        b.defCV = { got: cv, exp: cvx, side: sd };
      }
    }
  });
}
// Caras de dado (Player Aid / reglamento p.5): FR {-1,-1(invierno),2,2,3,4(verano)}, RU {-2,1,1,1(solo defensor),2,3}; condición no cumplida = 0
function oDie(side, face, defender, winter) {
  var t = side === 'FR' ? [[-1], [-1, 'w'], [2], [2], [3], [4, 's']] : [[-2], [1], [1], [1, 'd'], [2], [3]], f = t[face];
  if (f[1] === 'w' && !winter) return 0; if (f[1] === 's' && winter) return 0; if (f[1] === 'd' && !defender) return 0; return f[0];
}
var oWeather = { summer: [-2, -1, 'RU-1', 0, 1, 1], winter: [-1, 0, 'FR+1', 1, 2, 3] };
function ruleRoll(S, r, ctx) {
  var winterO = S.month >= 10;   // verano jun-sep, invierno oct-nov (reglamento)
  if (r.die === 'FR' || r.die === 'RU') {
    var b = cur.battle, def = b ? b.def === r.die : false;
    var ex = oDie(r.die, r.face, def, winterO);
    if (r.value !== ex) viol('BAT-DIE', r.die + ' cara ' + (r.face + 1) + ' defensor=' + def + ' invierno=' + winterO + ': motor ' + r.value + ' oráculo ' + ex, ctx); else ok('BAT-DIE');
  } else if (r.die === 'W') {
    cur.attSnap = clone(S); ok('WEATHER-ROLL'); var row = winterO ? oWeather.winter : oWeather.summer, v = row[r.value - 1];
    var mfr = v === 'RU-1' ? 0 : v === 'FR+1' ? 1 : v, mru = v === 'RU-1' ? -1 : v === 'FR+1' ? 0 : v; cur.wmod = { FR: mfr, RU: mru };
    var m = /Francia ([+-]?\d+), Rusia ([+-]?\d+)/.exec(String(r.text || ''));
    if (m && (+m[1] !== mfr || +m[2] !== mru)) viol('WEATHER', 'clima ' + r.value + ': motor FR ' + m[1] + '/RU ' + m[2] + ' oráculo FR ' + mfr + '/RU ' + mru, ctx); else if (m) ok('WEATHER');
    if (winterO !== S.winter) viol('WINTER', 'invierno motor ' + S.winter + ' vs mes ' + S.month, ctx);
  }
}
function ruleOps(S, r, ctx) { }

// Iniciativa (reglamento paso 7): +1 al jugador con iniciativa si gana y el perdedor sufrió MÁS pérdidas reales que el nivel; −1 si pierde (cualquier nº)
function ruleInitCheck(S, r, ctx) {
  var t = r.title || '';
  if (pendInit && (/^Batalla en /.test(t) || (/^Evento (jugado|obligatorio)$/.test(t) && !/Retaguardia/.test(String(r.text || ''))) || /^Incursión cosaca/.test(t) || /^Atrición en /.test(t) || /Inicia el turno/.test(t) || /Fase de recursos/.test(t))) {
    var e = pendInit; pendInit = null;
    if (/Fase de recursos/.test(t) && /reglas especiales de invierno/.test(String(r.text || ''))) {   // el texto ya refleja el desplazamiento de invierno (+1 a favor de Rusia)
      if (e.side === 'RU') { if (e.n < 4) e.n++; } else if (e.n > 1) e.n--; else { e.side = 'RU'; e.n = 1; }
    }
    if (S.init.side !== e.side || S.init.n !== e.n) viol('INIT', 'iniciativa tras batalla en ' + D.nodes[e.a].name + ': motor ' + S.init.side + ' ' + S.init.n + ' oráculo ' + e.side + ' ' + e.n + ' (ganador ' + e.w + ', pérdidas reales del perdedor ' + e.lossL + ')', ctx); else ok('INIT');
  }
  if (t === 'Resultado de la batalla' && cur.battle && cur.battle.plain && cur.battle.suf && cur.battle.winner) {
    var b = cur.battle, w = b.winner, lo = w === 'FR' ? 'RU' : 'FR', snap = b.snap, init = { side: snap.init.side, n: snap.init.n };
    var cap = 0; units(snap, b.a, lo).forEach(function (u) { cap += u.f ? 1 : 0; }); var lossL = Math.min(b.suf[lo], cap);
    var ex = { side: init.side, n: init.n };
    if (w === init.side && lossL > init.n) { if (ex.n < 4) ex.n++; }
    else if (lo === init.side) { if (ex.n > 1) ex.n--; else { ex.side = w; ex.n = 1; } }
    pendInit = { side: ex.side, n: ex.n, a: b.a, w: w, lossL: lossL };
  }
}
// Movimiento (reglamento paso 5/7): velocidad = la del SP más lento; Marcha: infantería/Guardia/agotados 1, Caballería/Cosacos 2; Marcha forzada: 2 y 3. Los líderes no se mueven solos.
function oMoveIllegal(S, r, ans) {
  if (!ans || !ans.units || !ans.units.length) return null;
  var side = r.side, a0 = r.area, us = ans.units.map(function (id) { return S.units[id]; });
  if (us.some(function (u) { return !u || u.side !== side || u.a !== a0; })) return 'SP no está en el área o no es del bando';
  if (!(ans.leaders && ans.leaders.length) && us.length > 4) return 'más de 4 SP sin líder';
  if (ans.leaders && ans.leaders.length && ans.leaders.every(function (l) { return l === 'platov'; }) && us.filter(function (u) { return u.t !== 'C' && u.t !== 'K'; }).length > 4) return 'Platov solo manda Caballería y Cosacos (máx. 4 SP de otro tipo)';
  var fast = S.turnFlags && S.turnFlags.fastMarch && S.turnFlags.fastMarch[side];
  var sp = 99; us.forEach(function (u) { var cav = (u.t === 'C' || u.t === 'K') && u.f; var v = r.forced ? (cav ? 3 : 2) : (cav ? 2 : 1); if (!r.forced && fast) v = Math.max(v, 2); sp = Math.min(sp, v); });
  if (S.turnFlags && S.turnFlags.maxMove1 && sp > 1) sp = 1;
  if (S.turnFlags && S.turnFlags.maxMove1Side && S.turnFlags.maxMove1Side[side] && sp > 1) sp = 1;
  if (ans.path.length > sp) return 'ruta ' + ans.path.length + ' > velocidad ' + sp;
  var enemy = side === 'FR' ? 'RU' : 'FR', cur = a0, enemyHere = nSP(S, a0, enemy);
  if (enemyHere > 0 && us.length > nSP(S, a0, side) - enemyHere) return 'SP fijados por el enemigo';
  for (var i = 0; i < ans.path.length; i++) {
    var nx = ans.path[i], ok2 = adj[cur].some(function (c) { return c.to === nx; });
    if (!ok2) return 'sin conexión ' + D.nodes[cur].name + '→' + D.nodes[nx].name;
    if (D.nodes[nx].offmap && D.nodes[nx].offmap !== side) return 'área fuera de mapa enemiga';
    if (nSP(S, nx, enemy) > 0 && i < ans.path.length - 1) return 'no se detuvo al entrar en área enemiga';
    cur = nx;
  }
  return null;
}
var lastFMo = null;
function ruleMove(S, r, ans, ctx) {
  if (r.forced && r.side === 'FR' && ans && ans.units && ans.path && ans.path.length && !r.join) {
    var tk = 0, cu = r.area; ans.path.forEach(function (p) { adj[cu].forEach(function (c) { if (c.to === p && c.track) tk = tk + 0; }); var c1 = adj[cu].filter(function (c) { return c.to === p; })[0]; if (c1 && c1.track) tk++; cu = p; });
    lastFMo = { ids: ans.units.slice(), dest: ans.path[ans.path.length - 1], tracks: tk };
  }
  var why = oMoveIllegal(S, r, ans); if (why === null) { ok('MOVE'); return; }
  var eng = G.checkMove(S, r.side, r.area, ans, r.forced);
  if (eng && eng.ok) viol('MOVE', 'el oráculo ve movimiento ilegal (' + why + ') pero el motor lo acepta', ctx);
  else ok('MOVE-REJ');
}

// ---------- ESCENARIOS (tabla independiente, transcrita del playbook) ----------
var SCN = {
  1: { start: [6, 5], last: [8, 4], vp: ['RU', 11], init: ['FR', 1], hand: { FR: 4, RU: 3 }, rem: { FR: [], RU: [] }, season: 'noWinter' },
  2: { start: [6, 5], last: [9, 5], vp: ['RU', 19], init: ['FR', 1], hand: { FR: 4, RU: 3 }, rem: { FR: [], RU: [] }, season: 'noWinter' },
  3: { start: [6, 5], last: [11, 5], vp: ['RU', 14], init: ['FR', 1], hand: { FR: 4, RU: 3 }, rem: { FR: [], RU: [] }, season: 'winterOct' },
  4: { start: [7, 5], last: [9, 5], vp: ['RU', 15], init: ['FR', 2], hand: { FR: 2, RU: 2 }, rem: { FR: [1, 9, 17, 24], RU: [2, 6, 19, 43] }, season: 'noWinter' },
  5: { start: [8, 3], last: [11, 5], vp: ['RU', 8], init: ['FR', 3], hand: { FR: 3, RU: 3 }, rem: { FR: [1, 5, 9, 17, 24], RU: [2, 6, 19, 43] }, season: 'winterOct' },
  6: { start: [10, 3], last: [11, 5], vp: ['FR', 16], init: ['RU', 1], hand: { FR: 3, RU: 3 }, rem: { FR: [15, 17, 19, 20, 24, 34], RU: [15, 16, 17, 18, 19, 40, 43, 52] }, season: 'winterOnly' }
};
var MOSC = D.nodes.findIndex(function (n) { return n.nameEn === 'Moscow'; });
var everHeld = {}; var oEverMosc = false, scnChecked = false, scnWinterChecked = false, oFrMoscowSeen = false;
function allCards(S, sd) { return [].concat(S.hand[sd], S.draw[sd], S.discard[sd], S.removed[sd]); }
function cardNum(id) { return +id.slice(2); }
function scnStartCheck(S, ctx, scn) {
  var T = SCN[scn];
  if (S.month !== T.start[0] || S.turn !== T.start[1]) viol('SCN-START', 'inicio ' + S.month + '/' + S.turn + ' ≠ playbook ' + T.start, ctx); else ok('SCN-START');
  if (S.scn.last[0] !== T.last[0] || S.scn.last[1] !== T.last[1]) viol('SCN-LAST', 'último turno ' + S.scn.last + ' ≠ ' + T.last, ctx); else ok('SCN-LAST');
}
function scnHandCheck(S, ctx, scn) {   // al primer "Inicia el turno" ya se han repartido las manos iniciales
  var T = SCN[scn];
  ['FR', 'RU'].forEach(function (sd) {
    var h = S.hand[sd].filter(function (id) { return !/DUMMY|Dummy/i.test(id) && D.cards[id] && D.cards[id].ops !== 0; });
    // el comienzo del turno ya pudo robar; se comprueba solo el tamaño inicial del reglamento (mano + descarte reciente ≥ T.hand)
    if (S.hand[sd].length < T.hand[sd] - 0) viol('SCN-HAND', sd + ' tiene ' + S.hand[sd].length + ' cartas < ' + T.hand[sd], ctx); else ok('SCN-HAND');
    T.rem[sd].forEach(function (n) { if (S.removed[sd].indexOf(sd + n) < 0) viol('SCN-REMOVED', sd + ' debería tener la carta #' + n + ' retirada', ctx); else ok('SCN-REMOVED'); });
    var all = allCards(S, sd);
    var dup = all.filter(function (id, i) { return all.indexOf(id) !== i; }); if (dup.length) viol('SCN-DECK', sd + ' cartas duplicadas ' + dup.join(','), ctx);
    var season = function (id) { return D.cards[id] && D.cards[id].season; };
    var live = [].concat(S.hand[sd], S.draw[sd], S.discard[sd]);
    var hasW = live.some(function (id) { return season(id) === 'winter'; }), hasS = live.some(function (id) { return season(id) === 'summer'; });
    if (T.season === 'noWinter' && hasW) viol('SCN-SEASON', sd + ' tiene cartas de invierno en la partida', ctx);
    else if (T.season === 'winterOct' && hasW && S.month < 10) viol('SCN-SEASON', sd + ' tiene cartas de invierno antes de octubre', ctx);
    else if (T.season === 'winterOnly' && hasS) viol('SCN-SEASON', sd + ' tiene cartas de verano en el escenario 6', ctx); else ok('SCN-SEASON');
    // mazo completo: todas las cartas del bando están en alguna pila, salvo las retiradas por estación
    var expectN = Object.keys(D.cards).filter(function (k) { return D.cards[k].side === sd; }).length; var have = all.length;
    var missing = Object.keys(D.cards).filter(function (k) { return D.cards[k].side === sd && D.cards[k].n > 0 && all.indexOf(k) < 0; });
    var wrongMissing = missing.filter(function (k) { var se = season(k); return !(T.season === 'winterOnly' ? se === 'summer' : se === 'winter'); });
    if (S.month < 10 || T.season !== 'winterOct') { if (wrongMissing.length) viol('SCN-DECK', sd + ' faltan cartas: ' + wrongMissing.join(','), ctx); else ok('SCN-DECK'); }
  });
}
function scnWinterDeckCheck(S, ctx, scn) {   // octubre en escenarios 3 y 5: fuera cartas de verano, dentro las de invierno
  var T = SCN[scn]; if (T.season !== 'winterOct' || S.month < 10) return;
  ['FR', 'RU'].forEach(function (sd) {
    var piles = [].concat(S.draw[sd], S.discard[sd]);
    var summerIn = piles.filter(function (id) { return D.cards[id].season === 'summer' && !everHeld[id]; }).map(function (id) { return id + (S.draw[sd].indexOf(id) >= 0 ? '(robo)' : '(descarte)'); });
    var winterAll = Object.keys(D.cards).filter(function (k) { return D.cards[k].side === sd && D.cards[k].season === 'winter'; });
    var winterOut = winterAll.filter(function (k) { return [].concat(S.hand[sd], S.draw[sd], S.discard[sd], S.removed[sd]).indexOf(k) < 0; });
    if (summerIn.length) viol('SCN-WINTER-DECK', sd + ' conserva cartas de verano en el mazo en invierno: ' + summerIn.join(','), ctx);
    else if (winterOut.length) viol('SCN-WINTER-DECK', sd + ' no añadió cartas de invierno: ' + winterOut.join(','), ctx); else ok('SCN-WINTER-DECK');
  });
}
function oMoscowOccSupplied(S) {
  var fr = nSP(S, MOSC, 'FR'), ru = nSP(S, MOSC, 'RU'); if (!fr || ru) return false;
  return oSupplyDist(S, 'FR', MOSC) <= 5;
}
function scnObjectives(S, ctx, scn, title, x) {
  var fr = 0, ru = 0, winter = S.month >= 10;
  var frLines = 0, ruLines = 0; x.split('\n').forEach(function (l) { var m = /\+(\d+) PV/.exec(l); if (!m) return; var v = +m[1]; if (/^(Francia ocupa|Infantería francesa)/.test(l)) fr += v; else ru += v; });
  var ef = 0, er = 0;
  if (title === 'Objetivos de fin de turno') {
    if (scn === 2 || scn === 4) { if (oMoscowOccSupplied(S)) ef = 1; }
    if (scn === 3 || scn === 5) { if (oMoscowOccSupplied(S)) ef = winter ? 2 : 1; }
    if (scn === 6) { if (oMoscowOccSupplied(S)) ef = 2; }
  } else {
    if (scn === 1) { // infantería FR en suministro a ≤2 áreas de Moscú
      var dist = {}; dist[MOSC] = 0; var q = [MOSC]; while (q.length) { var z = q.shift(); if (dist[z] >= 2) continue; adj[z].forEach(function (c) { if (dist[c.to] === undefined) { dist[c.to] = dist[z] + 1; q.push(c.to); } }); }
      var found = Object.keys(dist).some(function (a) { return units(S, +a, 'FR').some(function (u) { return u.t === 'I' || u.t === 'P' || u.t === 'A'; }) && oSupplyDist(S, 'FR', +a) <= 5; });
      ef = found ? 1 : 0;
    }
    var ad = {}; D.nodes.forEach(function (n) { if (n.offmap === 'FR') adj[n.id].forEach(function (c) { if (D.nodes[c.to].offmap !== 'FR' && nSP(S, c.to, 'RU') > 0 && nSP(S, c.to, 'FR') === 0) ad[c.to] = 1; }); });
    er += Object.keys(ad).length;
    if ((scn === 2 || scn === 4) && !oEverMosc) er += 3;
    if (scn === 3 || scn === 5 || scn === 6) { var tot = 0; for (var t in S.frCas) tot += S.frCas[t]; er += Math.floor(tot / 3); }
  }
  if (fr !== ef || ru !== er) viol('SCN-OBJ', title + ': motor FR+' + fr + ' RU+' + ru + ' ≠ oráculo FR+' + ef + ' RU+' + er + ' (esc ' + scn + ')', ctx); else ok('SCN-OBJ');
}
function scnEndCheck(S, ctx, scn) {
  var T = SCN[scn];
  if (!S.over) { viol('SCN-END', 'la partida no terminó', ctx); return; }
  if (S.vp.n >= 20 || S.suddenDeath) { if (S.vp.n !== 20 || S.winner !== S.vp.side) viol('SCN-SUDDEN', 'muerte súbita mal resuelta ' + S.vp.side + S.vp.n + ' ganador ' + S.winner, ctx); else ok('SCN-SUDDEN'); return; }
  if (S.month !== T.last[0] || S.turn !== T.last[1]) viol('SCN-END', 'terminó en ' + S.month + '/' + S.turn + ' en vez de ' + T.last, ctx); else ok('SCN-END');
  var exp = S.vp.n >= 1 ? S.vp.side : null; if (S.winner !== exp) viol('SCN-WINNER', 'ganador ' + S.winner + ' ≠ ' + exp + ' (PV ' + S.vp.side + ' ' + S.vp.n + ')', ctx); else ok('SCN-WINNER');
}


// ---------- FASE DE RECURSOS (reglamento, p. 8; tabla mensual transcrita) ----------
var MONTHCARD = { RU: { 7: [19, 10], 8: [17, 16], 9: [18, 26], 10: [15, 48], 11: [49, 25] }, FR: { 7: [17, 2], 8: [8, 4], 9: [15, 19], 10: [20, 53], 11: [50, 52] } };
var FREEREPL = { FR: [['Kovno', 'I']], RU: [['Moscow', 'I'], ['Smolensk', 'I'], ['Kiev', 'I'], ['Kaluga', 'I'], ['Voronezh', 'K']] };
var TYPEN = { 'Infantería': 'I', 'Caballería': 'C', 'Cosaco': 'K', 'Guardia': 'G', 'Prusiano': 'P', 'Austríaco': 'A' };
var logSeenRes = 0;
function resChecks(S, r, ctx) {
  var t = r.title || '', x = String(r.text || '');
  var m;
  if (t === 'Reemplazos gratuitos') {
    ['FR', 'RU'].forEach(function (sd) {
      var line = new RegExp('^' + (sd === 'FR' ? 'Francia' : 'Rusia') + ': (.*)$', 'm').exec(x); var got = line ? line[1].split(', ').filter(function (z) { return z && z !== 'ninguno'; }) : [];
      var placed = {}; got.forEach(function (z) { var mm = /^(\S+) en (.+)$/.exec(z); if (mm) placed[mm[2]] = mm[1]; });
      // reserva antes de colocar = reserva ahora + colocados
      FREEREPL[sd].forEach(function (f) {
        var a = D.nodes.findIndex(function (n) { return n.nameEn === f[0]; }), nm = D.nodes[a].name;
        var cntT = 0; for (var id in S.units) { var u = S.units[id]; if (u.side === sd && u.t === f[1]) cntT++; }
        var cas = sd === 'FR' ? (S.frCas[f[1]] || 0) : 0;
        var placedT = got.filter(function (z) { return /^(Infantería|Caballería|Cosaco)/.test(z) && TYPEN[z.split(' ')[0]] === f[1]; }).length;
        var poolBefore = MAXSP[sd][f[1]] - (cntT - placedT) - cas;
        var want = S.areas[a].ctrl === sd && poolBefore > 0;
        // el control se evalúa antes de colocar: si falta SP en la reserva o el área es enemiga no se coloca
        var has = placed[nm] !== undefined;
        if (want !== has) viol('RES-FREE', sd + ' reemplazo gratuito en ' + nm + ': motor ' + has + ' ≠ oráculo ' + want + ' (control ' + S.areas[a].ctrl + ', reserva previa ' + poolBefore + ')', ctx); else ok('RES-FREE');
        if (has && TYPEN[placed[nm]] !== f[1]) viol('RES-FREE', 'tipo erróneo en ' + nm + ': ' + placed[nm], ctx);
      });
      var extra = got.filter(function (z) { var mm = /^\S+ en (.+)$/.exec(z); return mm && !FREEREPL[sd].some(function (f) { return D.nodes.findIndex(function (n) { return n.nameEn === f[0]; }) >= 0 && D.nodes[D.nodes.findIndex(function (n) { return n.nameEn === f[0]; })].name === mm[1]; }); });
      if (extra.length) viol('RES-FREE', sd + ' recibe reemplazos gratuitos en lugares no listados: ' + extra.join(','), ctx);
    });
  }
  if ((m = /^(Francia|Rusia) toma «.*» \(#(\d+)\) a su mano/.exec(x))) {
    var sd2 = SIDE[m[1]]; var n = +m[2];
    if (MONTHCARD[sd2][S.month].indexOf(n) < 0) viol('RES-CARD', sd2 + ' toma la carta #' + n + ' que no figura en la tabla de ' + S.month, ctx); else ok('RES-CARD');
  }
}
function extraReplCheck(S, ctx) {
  var L = S.log; if (L.length < logSeenRes) logSeenRes = 0;
  for (var i = logSeenRes; i < L.length; i++) {
    var mm = /^(Francia|Rusia) descarta carta y recibe (.+)$/.exec(L[i]); if (!mm) continue;
    var sd = SIDE[mm[1]], parts = mm[2].split(' + ').map(function (z) { var q = /^(\S+) en (.+)$/.exec(z); return { t: q[1], a: nameToId(q[2]) }; });
    var types = parts.map(function (p) { return p.t; });
    var shapeOK = (types.length === 2 && types[0] === 'I' && types[1] === 'I') || (types.length === 1 && types[0] !== 'I');
    if (!shapeOK) viol('RES-EXTRA', sd + ' recibe ' + types.join('+') + ' por una carta (debe ser 2 infantería o 1 de otro tipo)', ctx);
    parts.forEach(function (p) {
      if (p.a < 0) { viol('RES-EXTRA', 'área desconocida', ctx); return; }
      var A = S.areas[p.a], N = D.nodes[p.a];
      var ldr = A.ld.some(function (l) { return S.leaders[l].side === sd; });
      var city = A.ctrl === sd && (N.keyCity || A.depot === sd);
      var sup = oSupplyDist(S, sd, p.a) <= 5;
      if (process.env.DBGX && !((ldr || city) && sup)) console.log('LOG', L.slice(Math.max(0, i - 3), i + 2).join(' || '), '| areas ld', JSON.stringify(A.ld), 'ctrl', A.ctrl, 'units', JSON.stringify(A.u.map(function (id) { return S.units[id].side + S.units[id].t; })));
      if (!((ldr || city) && sup)) viol('RES-EXTRA', sd + ' coloca reemplazo en ' + N.name + ' (líder ' + ldr + ', ciudad/depósito ' + !!city + ', suministro ' + sup + ')', ctx); else ok('RES-EXTRA');
    });
  }
  logSeenRes = L.length;
}


// ---------- CARTAS (efectos numéricos de PV/Iniciativa transcritos del texto; pilas de descarte/retirada) ----------
function oInitApply(ini, side, n) { var i = { side: ini.side, n: ini.n }; for (var k = 0; k < n; k++) { if (i.side === side) { if (i.n < 4) i.n++; } else if (i.n > 1) i.n--; else { i.side = side; i.n = 1; } } return i; }
var ctrlOf = function (S, nm) { var a = D.nodes.findIndex(function (n) { return n.nameEn === nm; }); return S.areas[a].ctrl; };
var occOf = function (S, nm) { var a = D.nodes.findIndex(function (n) { return n.nameEn === nm; }); return nSP(S, a, 'FR') > 0; };
// efecto esperado: función(S antes) -> {vp:[lado,n]|null, init:[lado,n]|null}
var CARDFX = {
  FR1: function () { return { init: ['FR', 1] }; }, FR2: function () { return { init: ['FR', 1] }; },
  FR3: function (S) { var n = ['Moscow', 'Torzhok', 'Bezhanitzy', 'Ostrov', 'Venden'].filter(function (z) { return ctrlOf(S, z) === 'FR'; }).length; var dead = Object.keys(S.leaders).filter(function (l) { return S.leaders[l].side === 'RU' && S.leaders[l].elim; }).length; return { vp: ['FR', n + dead], vpFuzzy: true }; },
  FR15: function (S) { var n = ['Kiev', 'Tver', 'Riga', 'Ostrov', 'Bezhanitzy'].filter(function (z) { return occOf(S, z); }).length; return { vp: ['FR', 1 + 2 * n], init: ['RU', 2] }; },
  RU2: function () { return { init: ['FR', 1] }; },
  RU15: function () { return { init: ['RU', 1] }; },
  RU20: function () { return { init: ['RU', 1] }; },
  RU22: function (S) { return { vp: ['RU', 1], init: S.init.side === 'FR' ? ['RU', 1] : null }; },
  RU48: function () { return { init: ['RU', 1] }; }
};
var BOOST = process.env.BOOST ? process.env.BOOST.split(',').reduce(function (m, k) { m[k] = 1; return m; }, {}) : null;
var pendCard = null, cardPlays = {}, everPlayed = {};
function cardCheckRequest(S, r, ctx) {
  if (pendCard && !CARDFXALLOW[r.k] && !(r.k === 'info' && (r.card === pendCard.id || (r.title === 'Evento obligatorio' && !CARDFX[r.card])))) {   // un robo dentro del efecto puede disparar un evento obligatorio antes de aplicar PV/iniciativa
    var p = pendCard; pendCard = null;
    var fx = p.fx; var vpE = vpModelCopy(p.vp), okv = true;
    if (fx.vp) { oVPShift(vpE, fx.vp[0], fx.vp[1]); }
    var got = { side: S.vp.side, n: S.vp.n };
    if (fx.vp && !fx.vpFuzzy && (vpE.n !== got.n || (vpE.n > 0 && vpE.side !== got.side))) viol('CARD-VP', p.id + ': PV motor ' + got.side + got.n + ' ≠ oráculo ' + vpE.side + vpE.n, ctx); else if (fx.vp) ok('CARD-VP');
    if (fx.init !== undefined) {
      var ie = fx.init ? oInitApply(p.init, fx.init[0], fx.init[1]) : p.init;
      if (ie.side !== S.init.side || ie.n !== S.init.n) viol('CARD-INIT', p.id + ': iniciativa motor ' + S.init.side + S.init.n + ' ≠ oráculo ' + ie.side + ie.n + ' (antes ' + p.init.side + p.init.n + ')', ctx); else ok('CARD-INIT');
    }
  }
  if (r.k === 'info' && r.card && /^Evento (jugado|obligatorio)$/.test(r.title || '')) {
    var id = r.card; everPlayed[id] = (everPlayed[id] || 0) + 1;
    if (CARDFX[id] && !/Retaguardia/.test(r.text)) pendCard = { id: id, fx: CARDFX[id](S), vp: { side: S.vp.side, n: S.vp.n }, init: { side: S.init.side, n: S.init.n } };
    pilePending.push({ id: id, side: id.slice(0, 2), ctx: ctx });
  }
}
function vpModelCopy(v) { return { side: v.side, n: v.n }; }
var pilePending = [];
function cardPileCheck(S, ctx) {   // al comenzar un turno, toda carta jugada está ya en su pila final
  pilePending.forEach(function (p) {
    var c = D.cards[p.id], sd = p.side; var rm = (c.icons || []).indexOf('rm') >= 0;
    var inRem = S.removed[sd].indexOf(p.id) >= 0, inDis = S.discard[sd].indexOf(p.id) >= 0, inDraw = S.draw[sd].indexOf(p.id) >= 0, inHand = S.hand[sd].indexOf(p.id) >= 0;
    if (inHand || inDraw) { ok('CARD-PILE-SKIP'); return; }   // robada de nuevo tras barajar
    if (rm && !inRem) viol('CARD-PILE', p.id + ' tiene el icono «retirar» pero no está en las cartas retiradas (descarte ' + inDis + ')', p.ctx); else if (!rm && inRem) viol('CARD-PILE', p.id + ' sin icono «retirar» fue retirada del juego', p.ctx); else ok('CARD-PILE');
  });
  pilePending = [];
}


// ---------- CARTAS NO DE BATALLA: diferencia de estado antes/después del efecto (transcrito del texto de la carta) ----------
var nmA = function (nm) { return D.nodes.findIndex(function (n) { return n.nameEn === nm; }); };
function fxSnap(S, sup) {
  var u = {}; for (var id in S.units) { var x = S.units[id]; u[id] = { side: x.side, t: x.t, f: x.f, a: x.a }; }
  var L = {}; for (var l in S.leaders) L[l] = { a: S.leaders[l].a, side: S.leaders[l].side };
  var dep = {}; S.areas.forEach(function (ar, i) { if (ar.depot) dep[i] = ar.depot; });
  return { u: u, L: L, dep: dep, vp: { side: S.vp.side, n: S.vp.n }, month: S.month, ctrl: S.areas.map(function (a) { return a.ctrl; }), frCas: clone(S.frCas || {}), dev: S.areas.map(function (a) { return a.dev; }), ord: S.areas.map(function (A) { return A.orders.map(function (o) { return o.side + o.type; }); }), hand: { FR: S.hand.FR.length, RU: S.hand.RU.length }, init: { side: S.init.side, n: S.init.n }, sup: sup ? S.areas.map(function (A, i) { return oSupplyDist(S, 'RU', i) <= 5; }) : null, ldr: S.areas.map(function (A) { return A.ld.slice(); }), sp: clone((S.turnFlags && S.turnFlags.supplyPlus) || {}), nOrd: S.areas.reduce(function (m, A) { A.orders.forEach(function (o) { m[o.side + o.type] = (m[o.side + o.type] || 0) + 1; }); return m; }, {}) };
}
function fxAdded(a0, a1) { var r = []; for (var id in a1.u) if (!a0.u[id]) r.push(a1.u[id]); return r; }
function fxPoolFree(s0, side, t) { var used = 0; for (var id in s0.u) if (s0.u[id].side === side && s0.u[id].t === t) used++; if (side === 'FR') used += (s0.frCas[t] || 0); return Math.max(0, (MAXSP[side][t] || 0) - used); }
function fxOcc(s0, a, side) { for (var id in s0.u) if (s0.u[id].a === a && s0.u[id].side === side) return true; return false; }
function fxCnt(s0, a, side) { var n = 0; for (var id in s0.u) if (s0.u[id].a === a && s0.u[id].side === side) n++; return n; }
function fxWithin1(a, list) { return list.some(function (b) { return a === b || adj[b].some(function (c) { return c.to === a; }); }); }
var offmapOf = function (a) { return D.nodes[a].offmap; };
// legalidad al jugarse (texto «Play …»): función(S) -> true si el texto lo permite
var CARDLEGAL = {
  FR5: function (S) { var l = S.leaders.napoleon; return !!l && ['Kovno', 'Vilna', 'Vitebsk'].some(function (n) { return l.a === nmA(n); }); },
  FR15: function (S) { return occOf(S, 'Moscow'); },
  FR19: function (S) { return S.month >= 8; }, FR20: function (S) { return S.month >= 9; },
  RU15: function (S) { return ctrlOf(S, 'Moscow') === 'FR'; },
  RU16: function (S) { return S.month >= 8; }, RU17: function (S) { return S.month >= 8; }, RU18: function (S) { return S.month >= 8; },
  FR48: function (S) { return true; }, RU52: function (S) { return true; }
};
// efecto: función(s0, s1) -> texto de violación o null
var CARDDIFF = {
  FR5: function (a, b) { var ad = fxAdded(a, b).filter(function (u) { return u.side === 'FR'; }); var want = Math.min(2, fxPoolFree(a, 'FR', 'I')); var nap = a.L.napoleon.a;
    if (ad.length !== want || ad.some(function (u) { return u.t !== 'I' || !u.f || u.a !== nap; })) return 'añade ' + ad.length + ' SP FR (' + ad.map(function (u) { return u.t + (u.f ? 'f' : 'a') + '@' + u.a; }).join(',') + ') ≠ ' + want + ' infantería frescos en el área de Napoleón (' + nap + ')'; },
  FR17: function (a, b) { var ad = fxAdded(a, b).filter(function (u) { return u.side === 'FR'; }); var want = Math.min(1, fxPoolFree(a, 'FR', 'I'));
    if (ad.length !== want || ad.some(function (u) { return u.t !== 'I' || !u.f; })) return 'añade ' + ad.length + ' SP ≠ ' + want + ' infantería fresca';
    if (ad.length) { var ar = ad[0].a; if (!fxOcc(a, ar, 'FR')) return 'SP colocado en área no ocupada por Francia (' + ar + ')'; if (a.L.davout.a !== -2 && b.L.davout.a !== ar) return 'Davout no está en el área del SP colocado'; } },
  FR19: function (a, b) { return fxCorps(a, b, 4); }, FR20: function (a, b) { return fxCorps(a, b, 5); },
  RU3: function (a, b) { var ad = fxAdded(a, b).filter(function (u) { return u.side === 'RU'; }); var want = 0, byA = {}; ad.forEach(function (u) { byA[u.a] = (byA[u.a] || 0) + 1; if (u.t !== 'I' || u.f) byA.bad = 1; });
    var free = fxPoolFree(a, 'RU', 'I'); ['Moscow', 'Kaluga', 'Smolensk', 'Pskov', 'Kiev'].forEach(function (z) { var i = nmA(z); if (a.ctrl[i] === 'RU') { var k = Math.min(2, free); free -= k; want += k; if ((byA[i] || 0) !== k) byA.mis = (byA.mis || '') + z + ':' + (byA[i] || 0) + '/' + k + ' '; } });
    if (byA.bad || byA.mis || ad.length !== want) return 'colocación incorrecta: ' + (byA.mis || '') + (byA.bad ? ' (tipo/estado)' : '') + ' total ' + ad.length + ' vs ' + want; },
  RU16: function (a, b) { var ad = fxAdded(a, b).filter(function (u) { return u.side === 'RU'; }); var best = 0, l = []; for (var i = 0; i < D.nodes.length; i++) { var c = fxCnt(a, i, 'RU'); if (c > best) { best = c; l = [i]; } else if (c === best && c > 0) l.push(i); }
    var k = b.L.kutuzov.a; if (l.indexOf(k) < 0) return 'Kutuzov en ' + k + ' que no es un área con más SP rusos ' + JSON.stringify(l);
    var wi = Math.min(1, fxPoolFree(a, 'RU', 'I')), wk = Math.min(1, fxPoolFree(a, 'RU', 'K')); var ni = ad.filter(function (u) { return u.t === 'I' && u.f && u.a === k; }).length, nk = ad.filter(function (u) { return u.t === 'K' && u.f && u.a === k; }).length;
    if (ni !== wi || nk !== wk || ad.length !== wi + wk) return 'SP colocados ' + ad.length + ' (I' + ni + ' K' + nk + ') ≠ 1 infantería + 1 cosaco con Kutuzov'; },
  RU17: function (a, b) { var ad = fxAdded(a, b).filter(function (u) { return u.side === 'RU'; }); var want = Math.min(3, fxPoolFree(a, 'RU', 'I')); var src = ['Riga', 'Livonia', 'Pskov'].map(nmA);
    var bad = ad.filter(function (u) { return u.t !== 'I' || !u.f || a.ctrl[u.a] !== 'RU' || !fxWithin1(u.a, src) || (offmapOf(u.a) === 'FR'); });
    if (ad.length !== want || bad.length) return 'colocados ' + ad.length + ' ≠ ' + want + ', fuera de regla: ' + bad.map(function (u) { return u.t + '@' + u.a; }).join(','); },
  RU18: function (a, b) { var ad = fxAdded(a, b).filter(function (u) { return u.side === 'RU'; }); var ok2 = [nmA('Ukraine'), nmA('Moldavia')]; var want = Math.min(3, fxPoolFree(a, 'RU', 'I'));
    if (ok2.indexOf(b.L.chichagov.a) < 0) return 'Chichagov en ' + b.L.chichagov.a + ' (no Ucrania/Moldavia)';
    if (ad.length !== want || ad.some(function (u) { return u.t !== 'I' || !u.f || ok2.indexOf(u.a) < 0; })) return 'colocados ' + ad.length + ' ≠ ' + want + ' infantería en Ucrania/Moldavia'; },
  RU19: function (a, b) { if (b.L.alexander.a !== -2) return 'Alejandro no eliminado'; if (fxAdded(a, b).length) return 'añade SP'; },
  FR24: function (a, b) { if (b.L.jerome.a !== -2) return 'Jerónimo no eliminado'; var n0 = Object.keys(a.u).length, n1 = Object.keys(b.u).length; if (n1 < n0) return 'los SP no deben retirarse'; },
  FR48: function (a, b) { if (b.L.napoleon.a !== -2) return 'Napoleón no eliminado'; },
  RU52: function (a, b) { if (a.L.kutuzov.a >= 0 && b.L.barclay.a !== -2) return 'Barclay no eliminado con Kutuzov en el mapa'; if (a.L.kutuzov.a < 0 && b.L.barclay.a !== a.L.barclay.a) return 'Barclay eliminado sin Kutuzov en el mapa'; }
};

// ----- 4.ª pasada: cartas de evento no de batalla restantes -----
function fxLoss(a, b, side, areaOk, typeOk) {   // pérdidas de atrición equivalentes: fresco→agotado = 1; agotado eliminado = 0,5 (2 agotados = 1 pérdida); fresco eliminado = 1,5 (agotado y luego eliminado)
  var loss = 0, bad = '';
  for (var id in a.u) { var x = a.u[id]; if (x.side !== side) continue; var y = b.u[id];
    var touched = !y || (x.f && !y.f);
    if (touched && (!areaOk(x.a) || !typeOk(x.t))) bad += 'SP ' + id + ' (' + x.t + '@' + x.a + ') fuera de lo permitido; ';
    if (!y) loss += x.f ? 1.5 : 0.5; else if (x.f && !y.f) loss += 1; else if (!x.f && y.f) bad += 'SP ' + id + ' reagrupado; ';
  }
  return { loss: loss, bad: bad };
}
function fxPossibleLoss(s, side, areaOk, typeOk, pooled) {   // máximo de pérdidas aplicables (voraz: agotar frescos primero, luego eliminar de 2 en 2)
  var by = {}; for (var id in s.u) { var x = s.u[id]; if (x.side === side && x.a >= 0 && areaOk(x.a) && typeOk(x.t)) { var k = pooled ? 'all' : x.a; by[k] = by[k] || { f: 0, e: 0 }; if (x.f) by[k].f++; else by[k].e++; } }
  var tot = 0; for (var k2 in by) tot += by[k2].f + Math.floor((by[k2].f + by[k2].e) / 2); return tot;
}
function fxFlipped(a, b, side) { var r = []; for (var id in a.u) { var x = a.u[id], y = b.u[id]; if (x.side === side && y && !x.f && y.f) r.push({ id: id, t: x.t, a: x.a }); } return r; }
function fxGone(a, b, side) { var r = []; for (var id in a.u) { if (a.u[id].side === side && !b.u[id]) r.push({ id: id, t: a.u[id].t, f: a.u[id].f, a: a.u[id].a }); } return r; }
function fxDepGone(a, b, side) { var r = []; for (var k in a.dep) if (a.dep[k] === side && b.dep[k] !== side) r.push(+k); return r; }
function fxDepNew(a, b) { var r = []; for (var k in b.dep) if (!a.dep[k]) r.push(+k); return r; }
function fxOrd(s, a, key) { return s.ord[a].filter(function (o) { return o === key; }).length; }
var isInfO = function (t) { return t === 'I' || t === 'P' || t === 'A'; };
CARDDIFF.FR39 = function (a, b) {
  var devOk = function (i) { return a.dev[i] > 0; }, any = function () { return true; };
  var r = fxLoss(a, b, 'FR', devOk, any);
  if (r.bad) return r.bad; var want = Math.min(2, fxPossibleLoss(a, 'FR', devOk, any, false));
  if (r.loss !== want) return (process.env.DBGX ? JSON.stringify(a.dev.map(function (d, i) { return d > 0 ? [i, d, Object.keys(a.u).filter(function (k) { return a.u[k].a === i && a.u[k].side === 'FR'; }).map(function (k) { return (a.u[k].f ? 'f' : 'e') + a.u[k].t; }), Object.keys(b.u).filter(function (k) { return b.u[k].a === i && b.u[k].side === 'FR'; }).map(function (k) { return (b.u[k].f ? 'f' : 'e') + b.u[k].t; })] : null; }).filter(Boolean)) : '') + 'pérdidas ' + r.loss + ' ≠ ' + want + ' (2 pérdidas de atrición en áreas con devastación)'; };
CARDDIFF.FR40 = function (a, b) {
  var n = Object.keys(a.dep).filter(function (k) { return a.dep[k] === 'FR'; }).length;
  var gone = fxDepGone(a, b, 'FR');
  if (n < 4) { if (gone.length) return 'retira depósitos con menos de 4'; return; }
  var exp = Object.keys(a.dep).filter(function (k) { return a.dep[k] === 'FR' && !fxOcc(a, +k, 'FR'); }).map(Number).sort(function (x, y) { return x - y; });
  if (JSON.stringify(gone.sort(function (x, y) { return x - y; })) !== JSON.stringify(exp)) return 'depósitos retirados ' + JSON.stringify(gone) + ' ≠ desocupados ' + JSON.stringify(exp);
};
CARDDIFF.FR44 = function (a, b) {
  var gone = fxDepGone(a, b, 'FR'), n = Object.keys(a.dep).filter(function (k) { return a.dep[k] === 'FR'; }).length;
  if (n === 0 ? gone.length !== 0 : gone.length !== 1) return 'depósitos retirados ' + gone.length + ' (había ' + n + ')';
  var fl = fxFlipped(a, b, 'FR');
  if (gone.length) { var ex = 0; for (var id in a.u) if (a.u[id].side === 'FR' && a.u[id].a === gone[0] && !a.u[id].f) ex++; if (fl.length !== Math.min(1, ex) || fl.some(function (u) { return u.a !== gone[0]; })) return 'reagrupados ' + fl.length + ' (agotados allí ' + ex + ')'; }
  else if (fl.length) return 'reagrupa sin depósito';
  if (b.hand.FR !== a.hand.FR + 1 && !(b.hand.FR >= a.hand.FR)) return 'no roba carta'; };
CARDDIFF.FR45 = function (a, b) {
  var gone = fxDepGone(a, b, 'FR'); if (gone.length !== 1) return 'depósitos retirados ' + gone.length + ' ≠ 1';
  var fl = fxFlipped(a, b, 'FR'), exI = 0; for (var id in a.u) if (a.u[id].side === 'FR' && a.u[id].a === gone[0] && !a.u[id].f && isInfO(a.u[id].t)) exI++;
  if (fl.length !== Math.min(2, exI) && fl.length > Math.min(2, exI)) return 'reagrupados ' + fl.length + ' > ' + Math.min(2, exI);
  if (fl.some(function (u) { return u.a !== gone[0] || !isInfO(u.t); })) return 'reagrupa SP que no es infantería o fuera del área del depósito'; };
CARDDIFF.RU10 = function (a, b) {
  var ie = a.init.side === 'FR' ? oInitApply(a.init, 'RU', 1) : a.init;
  if (ie.side !== b.init.side || ie.n !== b.init.n) return 'iniciativa ' + b.init.side + b.init.n + ' ≠ ' + ie.side + ie.n;
  var ch = 0; for (var i = 0; i < a.dev.length; i++) { var d = b.dev[i] - a.dev[i]; if (d < 0 || d > 1) return 'devastación de ' + D.nodes[i].name + ' cambia ' + d; if (d === 1) { ch++; var near = fxOcc(a, i, 'RU') || adj[i].some(function (c) { return fxOcc(a, c.to, 'RU'); }); if (!near) return 'devastación en ' + D.nodes[i].name + ' sin SP rusos ni adyacentes'; } }
  if (ch > 5) return 'devastación en ' + ch + ' áreas (máx. 5)'; };
CARDDIFF.RU13 = function (a, b) {
  var mv = []; for (var id in a.u) { var x = a.u[id], y = b.u[id]; if (x.side === 'RU' && y && x.a !== y.a) mv.push({ id: id, from: x.a, to: y.a }); }
  if (mv.length > 5) return 'mueve ' + mv.length + ' SP (máx. 5)';
  for (var q = 0; q < mv.length; q++) { var m = mv[q];
    if (a.ldr[m.from].some(function (l) { return a.L[l].side === 'RU'; })) return 'SP ' + m.id + ' estaba con un líder';
    if (!a.sup[m.from]) return 'SP ' + m.id + ' no estaba en suministro';
    if (!a.ldr[m.to].some(function (l) { return a.L[l].side === 'RU'; })) return 'destino sin líder ruso';
    if (!a.sup[m.to]) return 'destino fuera de suministro'; }
};
CARDDIFF.RU20 = function (a, b) {
  var ie = oInitApply(a.init, 'RU', 1); if (ie.side !== b.init.side || ie.n !== b.init.n) return 'iniciativa ' + b.init.side + b.init.n + ' ≠ ' + ie.side + ie.n;
  var added = 0; for (var i = 0; i < a.ord.length; i++) { var d = fxOrd(b, i, 'RUCR') - fxOrd(a, i, 'RUCR'); if (d < 0) return 'quita órdenes CR'; if (d > 0) { added += d; var k = 0; for (var id in a.u) if (a.u[id].side === 'RU' && a.u[id].t === 'K' && a.u[id].a === i) k++; if (!k) return 'orden CR en ' + D.nodes[i].name + ' sin cosaco'; } }
  if (added > 2) return 'coloca ' + added + ' órdenes CR (máx. 2)'; };
CARDDIFF.RU30 = function (a, b) {
  for (var i = 0; i < b.ord.length; i++) if (fxOrd(b, i, 'FRFG') || fxOrd(b, i, 'RUFG')) return 'quedan órdenes de Forrajeo en ' + D.nodes[i].name;
  for (var j = 0; j < a.ord.length; j++) if (b.ord[j].length !== a.ord[j].length - fxOrd(a, j, 'FRFG') - fxOrd(a, j, 'RUFG')) return 'retira otras órdenes en ' + D.nodes[j].name; };
CARDDIFF.RU43 = function (a, b) {
  var cav = function (t) { return t === 'C'; }, anyA = function () { return true; };
  var r = fxLoss(a, b, 'FR', anyA, cav); if (r.bad) return r.bad;
  var maxL = Math.min(2, fxPossibleLoss(a, 'FR', anyA, cav, true)); if (r.loss > 2 + 1e-9 || r.loss < maxL - 1e-9) return 'pérdidas de atrición ' + r.loss + ' ≠ ' + maxL + ' sobre caballería francesa'; };
CARDDIFF.RU44 = function (a, b) {
  var g = fxGone(a, b, 'FR'); if (g.length > 4) return 'elimina ' + g.length + ' SP (máx. 4)';
  if (g.some(function (u) { return u.f || a.dev[u.a] < 2; })) return 'elimina SP fresco o en área con devastación <2: ' + g.map(function (u) { return u.t + (u.f ? 'f' : 'a') + '@' + u.a + 'd' + a.dev[u.a]; }).join(','); };
CARDDIFF.RU48 = function (a, b) {
  var ie = oInitApply(a.init, 'RU', 1); if (ie.side !== b.init.side || ie.n !== b.init.n) return 'iniciativa ' + b.init.side + b.init.n + ' ≠ ' + ie.side + ie.n;
  var ch = []; for (var i = 0; i < a.ord.length; i++) if (a.ord[i].length !== b.ord[i].length) ch.push(i);
  if (ch.length > 1) return 'cambia órdenes en más de un área';
  if (ch.length === 1) { var i2 = ch[0], want = a.ord[i2].filter(function (o) { return !/^FR(DF|FG|PD)$/.test(o); }).length; if (b.ord[i2].length !== want) return 'quedan órdenes FR DF/FG/PD en ' + D.nodes[i2].name; } };
CARDDIFF.RU49 = function (a, b) {
  var seen = {}; for (var i = 0; i < a.ord.length; i++) if (Object.keys(a.u).some(function (id) { return a.u[id].side === 'RU' && a.u[id].t === 'K' && a.u[id].a === i; })) adj[i].forEach(function (c) { if (fxOcc(a, c.to, 'FR')) seen[c.to] = 1; });
  var gone = fxGone(a, b, 'FR'); var byA = {}; gone.forEach(function (u) { if (u.f) byA.badf = 1; byA[u.a] = (byA[u.a] || 0) + 1; });
  if (byA.badf) return 'elimina SP fresco';
  for (var k in byA) { if (k === 'badf') continue; if (!seen[k]) return 'elimina SP en área no adyacente a cosacos: ' + D.nodes[k].name; if (byA[k] > 1) return 'elimina más de 1 SP en ' + D.nodes[k].name; }
  for (var s2 in seen) { var exCnt = 0; for (var id in a.u) if (a.u[id].side === 'FR' && a.u[id].a === +s2 && !a.u[id].f) exCnt++; if (exCnt > 0 && byA[s2] !== 1) return 'no elimina 1 agotado en ' + D.nodes[s2].name; if (b.ord[+s2].indexOf('FRFG') >= 0) return 'no retira Forrajeo en ' + D.nodes[s2].name; } };

function fxNewOrd(a, b, key) { var r = []; for (var i = 0; i < a.ord.length; i++) { var d = fxOrd(b, i, key) - fxOrd(a, i, key); if (d < 0) r.push({ a: i, d: d }); else for (var k = 0; k < d; k++) r.push({ a: i, d: 1 }); } return r; }
CARDDIFF.RU2 = function (a, b) {
  var n = fxNewOrd(a, b, 'RUEV'); if (n.some(function (x) { return x.d < 0; })) return 'quita órdenes EV';
  var room = Math.max(0, (OCNT.RU.EV || 0) - (a.nOrd.RUEV || 0)); if (n.length > 2 || n.length < Math.min(2, room) && n.length > room) return 'coloca ' + n.length + ' órdenes de Evadir (máx. 2, disponibles ' + room + ')'; };
CARDDIFF.RU29 = function (a, b) {
  var n = fxNewOrd(a, b, 'RUEV'); if (n.some(function (x) { return x.d < 0; })) return 'quita órdenes EV'; if (n.length > 2) return 'coloca ' + n.length + ' órdenes de Evadir (máx. 2)';
  var bad = n.filter(function (x) { return !Object.keys(a.u).some(function (id) { var u = a.u[id]; return u.side === 'RU' && u.a === x.a && (u.t === 'C' || u.t === 'K'); }); });
  if (bad.length) return 'orden EV en ' + D.nodes[bad[0].a].name + ' sin caballería/cosacos rusos'; };
CARDDIFF.RU24 = function (a, b) {
  for (var id in a.u) if (!b.u[id] || a.u[id].a !== b.u[id].a) return 'los SP no deben moverse con los líderes';
  for (var l in a.L) if (a.L[l].side === 'RU' && a.L[l].a !== b.L[l].a && a.L[l].a >= 0) { if (!a.sup[a.L[l].a]) return l + ' sale de un área fuera de suministro'; if (b.L[l].a < 0 || !a.sup[b.L[l].a]) return l + ' termina fuera de suministro'; }
  for (var l2 in a.L) if (a.L[l2].side === 'FR' && a.L[l2].a !== b.L[l2].a) return 'mueve un líder francés'; };
CARDDIFF.RU21 = function (a, b) {
  var g = fxDepGone(a, b, 'FR'), spd = (b.sp.FR || 0) - (a.sp.FR || 0), n = Object.keys(a.dep).filter(function (k) { return a.dep[k] === 'FR'; }).length;
  if (g.length === 1 && spd === 0) return; if (g.length === 0 && spd === 1) return;
  return 'efecto: depósitos retirados ' + g.length + ', +distancia ' + spd + ' (debe ser exactamente uno de los dos; depósitos FR ' + n + ')'; };
CARDDIFF.FR37 = function (a, b) {
  var fl = fxFlipped(a, b, 'FR'); if (fl.length > 2) return 'reagrupa ' + fl.length + ' SP (máx. 2)'; if (fl.some(function (u) { return !isInfO(u.t); })) return 'reagrupa SP que no es infantería'; };
function fxCorps(a, b, n) { var ad = fxAdded(a, b).filter(function (u) { return u.side === 'FR'; }); var want = Math.min(n, fxPoolFree(a, 'FR', 'I')); if (ad.length !== want) return 'añade ' + ad.length + ' ≠ ' + want + ' infantería';
  if (ad.some(function (u) { return u.t !== 'I' || !u.f; })) return 'SP no frescos o no infantería'; if (ad.length) { var ar = ad[0].a; if (ad.some(function (u) { return u.a !== ar; })) return 'SP repartidos en varias áreas'; var nd = D.nodes[ar]; if (!(nd.offmap === 'FR' || (nd.keyCity && a.ctrl[ar] === 'FR'))) return 'área ' + ar + ' no es ciudad clave controlada por Francia ni fuera del mapa FR'; } }
var pendFx = null, CARDFXALLOW = { chooseArea: 1, chooseAreas: 1, chooseUnit: 1, rally: 1, removeDepots: 1, discardCard: 1, attLoss: 1, garrison: 1, choose2: 1 };
function fxCheckRequest(S, r, ctx) {
  if (pendFx && !CARDFXALLOW[r.k] && !(r.k === 'info' && (r.card === pendFx.id || /Recuperación|roba|Roba|carta/.test((r.title || '') + (r.text || '').slice(0, 60))))) {
    var p = pendFx; pendFx = null; var msg = CARDDIFF[p.id](p.s0, fxSnap(S));
    if (msg) viol('CARD-FX', p.id + ': ' + msg + (process.env.DBGX ? ' @' + r.k + ':' + (r.title || r.why || '') + ' RING=' + RING.slice(-5).join(' || ').slice(0, 900) : ''), ctx); else ok('CARD-FX');
  }
  if (r.k === 'info' && r.card && /^Evento (jugado|obligatorio)$/.test(r.title || '') && !/Retaguardia/.test(r.text)) {
    var id = r.card;
    if (CARDLEGAL[id]) { if (!CARDLEGAL[id](S)) viol('CARD-LEGAL', id + ' jugada cuando el texto de la carta no lo permite', ctx); else ok('CARD-LEGAL'); }
    if (CARDDIFF[id]) pendFx = { id: id, s0: fxSnap(S, id === 'RU13' || id === 'RU24') };
  }
}

// ---------- ÓRDENES: número, límites de marcadores, colocación (reglamento pasos 2-4; marcadores del módulo VASSAL) ----------
var OCNT = { FR: { CP: 1, DF: 1, DM: 4, EV: 3, FG: 3, FM: 5, MA: 5, PD: 1, RA: 2 }, RU: { DF: 2, CP: 2, CR: 2, DM: 4, EV: 4, FG: 2, FM: 4, MA: 5, PD: 1, RA: 2 } };
var ordT = { ops: { FR: 0, RU: 0 }, adj: { FR: 0, RU: 0 } };
function ordInfo(S, r, ctx) {
  var t = r.title || '', x = String(r.text || '');
  if (/Inicia el turno/.test(x)) ordT = { ops: { FR: 0, RU: 0 }, adj: { FR: 0, RU: 0 } };
  if (t === 'Cartas de OPS reveladas') {
    ['FR', 'RU'].forEach(function (sd) { var nm = sd === 'FR' ? 'Francia' : 'Rusia'; var m = new RegExp(nm + ': (.+?) \\((\\d+)( OPS\\)|\\))').exec(x); if (m) { ordT.ops[sd] = +m[2];
      var byName = Object.keys(D.cards).filter(function (k) { return D.cards[k].name === m[1] && D.cards[k].side === sd; }); if (byName.length && !byName.some(function (k) { return D.cards[k].ops === +m[2]; })) viol('ORD-OPS', 'OPS de «' + m[1] + '»: motor ' + m[2] + ' ≠ carta ' + D.cards[byName[0]].ops, ctx); else ok('ORD-OPS'); } });
  }
  if (r.card && /^Evento (jugado|obligatorio)$/.test(t)) {
    if (r.card === 'FR42') { ordT.adj.FR -= 2; ordT.adj.RU -= 2; }
    if (r.card === 'RU14') ordT.adj.FR -= 2;
    if (r.card === 'RU11') ordT.adj.RU += 2;
  }
}
function ordCheckRequest(S, r, ctx) {
  if (r.k === 'info' && /Inicia el turno/.test(r.text || '')) {   // «conexión usada por el enemigo para entrar» solo dura el turno en que se usó
    var stale = 0; S.areas.forEach(function (A) { if (A.ent) for (var sd in A.ent) stale += A.ent[sd].length; });
    if (stale) viol('ENT-STALE', 'quedan ' + stale + ' conexiones de entrada registradas de turnos anteriores (bloquean evasión/marcha sin motivo)', ctx); else ok('ENT-STALE');
  }
  if (r.k === 'selectOrders') {
    var want = Math.max(0, ordT.ops[r.side] + 2 + ordT.adj[r.side]);
    if (r.n !== want) viol('ORD-N', r.side + ': órdenes a elegir ' + r.n + ' ≠ OPS ' + ordT.ops[r.side] + ' + 2 libres + ajustes ' + ordT.adj[r.side] + ' = ' + want, ctx); else ok('ORD-N');
    var freeBase = r.side === 'FR' ? 'FG' : 'CP';
    if (!(r.free || []).length && !(r.side === 'FR' && r.noForage)) viol('ORD-FREE', r.side + ': sin orden gratuita de ' + freeBase, ctx);
    else if (r.side === 'FR' && !r.noForage && r.free.indexOf('FG') < 0) viol('ORD-FREE', 'Francia sin Forrajeo gratuito', ctx);
    else if (r.side === 'RU' && r.free.indexOf('CP') < 0) viol('ORD-FREE', 'Rusia sin Patrulla de caballería gratuita', ctx); else ok('ORD-FREE');
    Object.keys(r.avail).forEach(function (t) { if (r.avail[t] > (OCNT[r.side][t] || 0)) viol('ORD-LIMIT', r.side + ' ' + t + ' disponibles ' + r.avail[t] + ' > límite del módulo ' + (OCNT[r.side][t] || 0), ctx); else ok('ORD-LIMIT'); });
  }
  if (r.k === 'placeOrder') {
    var per = { FR: {}, RU: {} };
    S.areas.forEach(function (A, a) {
      var dfS = { FR: 0, RU: 0 };
      A.orders.forEach(function (o) {
        per[o.side][o.type] = (per[o.side][o.type] || 0) + 1; if (o.type === 'DF') dfS[o.side]++;
        if (!o.done && nSP(S, a, o.side) === 0) viol('ORD-PLACE', 'orden ' + o.type + ' de ' + o.side + ' en un área sin SP amigos (' + D.nodes[a].name + ')', ctx);
      });
    });
    ['FR', 'RU'].forEach(function (sd) { Object.keys(per[sd]).forEach(function (t) { if (per[sd][t] > OCNT[sd][t]) viol('ORD-LIMIT', sd + ' ' + t + ' colocadas ' + per[sd][t] + ' > límite ' + OCNT[sd][t], ctx); else ok('ORD-LIMIT'); }); });
    ok('ORD-PLACE');
    var pend = r.pending, dm = pend.filter(function (t) { return t === 'DM'; }).length;
    if (r.first && dm !== 4) viol('ORD-DUMMY', r.side + ': ' + dm + ' órdenes señuelo ≠ 4', ctx); else if (r.first) ok('ORD-DUMMY');
  }
}

// ---------- EVADIR (reglamento p.12-13): destino hacia el depósito más cercano, devastación +1, agotamiento ----------
var pendEv = null;
function oDepotDist(S, side, excl) {   // distancia por conexiones al depósito amigo más cercano (sin contar el del área evadida) o fuente de suministro
  var dist = {}, q = []; S.areas.forEach(function (A, i) { if ((A.depot === side && i !== excl) || (D.nodes[i].supply === side && i !== excl)) { dist[i] = 0; q.push(i); } });
  var h = 0; while (h < q.length) { var x = q[h++]; adj[x].forEach(function (c) { if (dist[c.to] === undefined) { dist[c.to] = dist[x] + 1; q.push(c.to); } }); } return dist;
}
function evadeCheck(S, r, ctx) {
  if (pendEv && !(r.k === 'chooseUnit' || (r.k === 'info' && /^Evadir — comparación|^Evasores eliminados|^Evadir sin efecto/.test(r.title || '')))) {
    var p = pendEv; pendEv = null; var d1 = S.areas[p.a].dev;
    var want = p.noEffect ? p.dev0 : Math.min(3, p.dev0 + 1);
    if (d1 !== want) viol('EV-DEV', 'devastación en ' + D.nodes[p.a].name + ' tras evadir: motor ' + d1 + ' oráculo ' + want + (p.noEffect ? ' (sin conexión válida: la orden no tiene efecto)' : ''), ctx); else ok('EV-DEV');
  }
  if (r.k === 'chooseUnit' && /Retaguardia tenaz/.test(r.why || '')) { if (r.side !== 'RU') viol('EV-FR49', 'Retaguardia tenaz (FR49): el SP agotado es ruso y lo elige Rusia, pero lo pide ' + r.side, ctx); else ok('EV-FR49'); }
  if (r.k === 'info' && /^Evadir sin efecto/.test(r.title || '') && pendEv) pendEv.noEffect = true;
  if (r.k === 'info' && /^Evadir sin efecto/.test(r.title || '') && !pendEv) { pendEv = { a: r.area, dev0: S.areas[r.area].dev, noEffect: true }; }
  if (r.k === 'evadeForce') {
    var a = r.area, side = r.side, en = side === 'FR' ? 'RU' : 'FR';
    var used = {}; units(S, a, en).forEach(function (u) { if (u.mv && u.entFrom !== undefined) used[u.entFrom] = 1; });
    var dist = oDepotDist(S, side, a), best = 1e9, out = [];
    adj[a].forEach(function (c) {
      var nd = D.nodes[c.to]; if (nd.offmap && nd.offmap !== side) return; if (nSP(S, c.to, en) > 0) return; if (used[c.to]) return;
      var d = dist[c.to] === undefined ? 999 : dist[c.to]; if (d < best) { best = d; out = [c.to]; } else if (d === best) out.push(c.to);
    });
    var got = (r.options || []).slice().sort(function (x, y) { return x - y; }), exp = out.slice().sort(function (x, y) { return x - y; });
    if (JSON.stringify(got) !== JSON.stringify(exp)) viol('EV-DEST', 'destinos de evasión desde ' + D.nodes[a].name + ': motor ' + JSON.stringify(got) + ' oráculo ' + JSON.stringify(exp), ctx); else ok('EV-DEST');
    if (nSP(S, a, en) === 0) viol('EV-ENEMY', 'se ejecuta Evadir en ' + D.nodes[a].name + ' sin SP enemigos', ctx);
    pendEv = { a: a, dev0: S.areas[a].dev };
  }
}

// ---------- RETIRADA (reglamento p.16-17, pasos 9-11) ----------
function retreatCheck(S, r, ctx) {
  if (r.k === 'retreatExhaust') { if (r.why) { ok('RET-EXH4'); return; } var frN = units(S, r.area, r.side).filter(function (u) { return u.f; }).length; if (r.n !== Math.ceil(frN / 2)) viol('RET-EXH', 'agotar ' + r.n + ' de ' + frN + ' SP frescos; reglas: mitad redondeada arriba', ctx); else ok('RET-EXH'); return; }
  if (r.k !== 'retreat') return;
  var b = cur.battle; var a = r.area, loser = r.side, winner = loser === 'FR' ? 'RU' : 'FR';
  if (b && b.cards && ((b.cards.FR || []).indexOf('FR52') >= 0)) return;   // FR52 permite retirarse libremente
  var isAtt = b ? (b.atk === loser) : null; if (isAtt === null) return;
  var entOf = function (sd) { var m = {}; var e = (S.areas[a].ent && S.areas[a].ent[sd]) || []; e.forEach(function (x) { m[x] = 1; }); units(S, a, sd).forEach(function (u) { if (u.mv && u.entFrom !== undefined) m[u.entFrom] = 1; }); return m; };
  var entL = entOf(loser), entW = entOf(winner);
  var dist = oDepotDist(S, loser, a), cands = [];
  adj[a].forEach(function (c) {
    var nd = D.nodes[c.to]; if (nd.offmap && nd.offmap !== loser) return; if (nSP(S, c.to, winner) > 0) return;
    if (isAtt) { if (!entL[c.to]) return; } else { if (entW[c.to] && !entL[c.to]) return; }
    cands.push({ to: c.to, d: dist[c.to] === undefined ? 999 : dist[c.to] });
  });
  var exp, noPath = false;
  if (cands.length) { var bd = Math.min.apply(null, cands.map(function (c) { return c.d; })); exp = cands.filter(function (c) { return c.d === bd; }).map(function (c) { return c.to; }); }
  else { noPath = true; var all = []; adj[a].forEach(function (c) { var nd = D.nodes[c.to]; if (nd.offmap && nd.offmap !== loser) return; all.push({ to: c.to, d: dist[c.to] === undefined ? 999 : dist[c.to] }); }); var bd2 = Math.min.apply(null, all.map(function (c) { return c.d; })); exp = all.filter(function (c) { return c.d === bd2; }).map(function (c) { return c.to; }); }
  var got = (r.options || []).slice().sort(function (x, y) { return x - y; }); exp.sort(function (x, y) { return x - y; });
  if (JSON.stringify(got) !== JSON.stringify(exp)) viol('RET-OPT', (isAtt ? 'atacante' : 'defensor') + ' derrotado en ' + D.nodes[a].name + ': destinos motor ' + JSON.stringify(got) + ' oráculo ' + JSON.stringify(exp), ctx); else ok('RET-OPT');
  if (!!r.noPath !== noPath) viol('RET-NOPATH', 'camino de retirada válido: motor ' + !r.noPath + ' oráculo ' + !noPath + ' en ' + D.nodes[a].name, ctx); else ok('RET-NOPATH');
}

// ---------- HABILIDADES DE LÍDER, REAGRUPAR, INCURSIÓN COSACA, DEPÓSITOS ----------
var STEPO = { FM: 5, CP: 6, MA: 7, EV: 8, DF: 9, RA: 10, CR: 11, PD: 12, FG: 13 };
var LCHG = { napoleon: 'ANY', davout: 'MA', bagration: 'DF', barclay: 'EV', kutuzov: 'RA' }, LPLC = { chichagov: 'FM', schwarzenberg: 'EV' };
var LSIDE = { napoleon: 'FR', davout: 'FR', schwarzenberg: 'FR', bagration: 'RU', barclay: 'RU', kutuzov: 'RU', chichagov: 'RU' };
var STARS = { alexander: 4, kutuzov: 3, bagration: 2, barclay: 2, tormasov: 2, chichagov: 1, platov: 1, wittgenstein: 1, napoleon: 4, eugene: 3, jerome: 3, davout: 2, murat: 1, schwarzenberg: 1 };
var miscPend = [], ldrUsedO = {};
function oCmd(S, a, sd) {   // comandante: más estrellas; si hay empate, el elegido por el jugador (se comprueba que sea de los empatados)
  var ls = S.areas[a].ld.filter(function (l) { return S.leaders[l].side === sd; }); if (!ls.length) return [];
  var mx = Math.max.apply(null, ls.map(function (l) { return STARS[l]; }));
  return ls.filter(function (l) { return STARS[l] === mx; });
}
function oOnMap(S, sd, t) { var n = 0; S.areas.forEach(function (A) { A.orders.forEach(function (o) { if (o.side === sd && o.type === t) n++; }); }); return n; }
var turnPlayedO = {}, altS = null, fastArmed = false;
function miscCheckRequest(S, r, ctx) {
  // comprobaciones pendientes (efectos que se aplican tras la respuesta anterior)
  var keep = [];
  miscPend.forEach(function (pc) { if (pc.until && pc.until(r)) keep.push(pc); else pc.run(S, r, ctx); });
  miscPend = keep;
  if (r.k === 'info' && /Inicia el turno/.test(r.text || '')) { ldrUsedO = {}; turnPlayedO = {}; altS = null; }
  if (r.k === 'info' && r.card && /^Evento (jugado|obligatorio)$/.test(r.title || '')) turnPlayedO[r.card] = 1;
  if (r.k === 'info' && r.card && /^FR(9|10)$/.test(r.card) && /Marcha rápida/.test(r.text || '')) fastArmed = true;
  if (r.k === 'moveForce' && !fastArmed && S.turnFlags.extremeWeather && !(S.turnFlags.hardMarch && S.turnFlags.hardMarch[r.side] && r.forced) && !(r.side === 'RU' && r.forced && false)) {
    var ew1 = S.turnFlags.extremeWeather, applies = ew1.exhaustForce || (ew1.exhaustMarch && !r.forced);
    if (applies) {
      var snapE = {}, aE = r.area, cavFirst = !!ew1.exhaustForce, sdE = r.side; units(S, aE, sdE).forEach(function (u) { snapE[u.id] = { f: u.f, t: u.t }; });
      miscPend.push({ until: function (q) { return q.k === 'chooseUnit' && /Clima extremo/.test(q.why || ''); }, run: function (S2, q, c2) {
        var mv = Object.keys(snapE).filter(function (id) { return S2.units[id] && S2.units[id].a !== aE && S2.units[id].mv; });
        if (!mv.length) return;
        var fr = mv.filter(function (id) { return snapE[id].f; }), exd = fr.filter(function (id) { return !S2.units[id].f; });
        var want = fr.length ? 1 : 0;
        var cavFresh = fr.filter(function (id) { return snapE[id].t === 'C' || snapE[id].t === 'K'; }).length > 0;
        if (exd.length !== want) viol('EW-EXH', 'Clima extremo: SP agotados en la fuerza ' + exd.length + ', esperado ' + want, c2);
        else if (cavFirst && cavFresh && exd.length && !(snapE[exd[0]].t === 'C' || snapE[exd[0]].t === 'K')) viol('EW-EXH', 'RU14: debía agotarse Caballería si la hay', c2);
        else ok('EW-EXH');
      } });
    }
  }
  if (r.k === 'moveForce' && fastArmed) {
    fastArmed = false;
    var snap9 = {}, a09 = r.area; units(S, a09, 'FR').forEach(function (u) { snap9[u.id] = u.f; });
    miscPend.push({ until: function (q) { return q.k === 'chooseUnit' && /Marcha rápida/.test(q.why || ''); }, run: function (S2, q, c2) {
      var mv = Object.keys(snap9).filter(function (id) { return S2.units[id] && S2.units[id].a !== a09 && S2.units[id].mv; });
      if (!mv.length) return;
      var hadFresh = mv.some(function (id) { return snap9[id]; });
      var nowEx = mv.filter(function (id) { return snap9[id] && !S2.units[id].f; }).length;
      var want = hadFresh ? 1 : 0, ew = S2.turnFlags.extremeWeather ? 1 : 0;
      if (nowEx < want || nowEx > want + ew) viol('FR9-EXH', 'Marcha rápida: SP frescos agotados en la fuerza ' + nowEx + ', esperado ' + want, c2); else ok('FR9-EXH');
    } });
  }
  if (r.k === 'info' && r.title === 'Marcha agotadora' && lastFMo) {
    var m25 = /sufre (\d+) pérdidas/.exec(r.text || ''), n25 = lastFMo.ids.filter(function (id) { return S.units[id] && S.units[id].a === lastFMo.dest; }).length;
    var w25 = Math.ceil(n25 / 5) + lastFMo.tracks;
    if (m25 && +m25[1] !== w25) viol('RU25-LOSS', 'Marcha agotadora: pérdidas motor ' + m25[1] + ', oráculo ' + w25 + ' (' + n25 + ' SP, ' + lastFMo.tracks + ' conexiones de camino)', ctx); else ok('RU25-LOSS');
  }
  if (r.k === 'whoFirst') {
    altS = { type: r.step, last: null, n: 0 };
    if (r.side !== S.init.side) { if (r.side === 'FR' && turnPlayedO.FR46) ok('ORD-ALT'); else viol('ORD-ALT', 'quién ejecuta primero (' + r.step + '): decide ' + r.side + ' pero la Iniciativa es de ' + S.init.side + ' y no se jugó FR46', ctx); }
    else ok('ORD-ALT');
  }
  if (r.k === 'chooseOrder' && altS && altS.type === r.type) {
    var rem = { FR: 0, RU: 0 }; S.areas.forEach(function (A) { A.orders.forEach(function (o) { if (o.type === r.type && !o.done) rem[o.side]++; }); });
    var other = r.side === 'FR' ? 'RU' : 'FR';
    if (r.type === 'FM' && turnPlayedO.RU4 && rem.RU > 0 && r.side !== 'RU') viol('ORD-ALT', 'RU4: Rusia debe ejecutar TODAS sus Marchas forzadas primero, pero actúa ' + r.side, ctx);
    else if (altS.last !== null && !(r.type === 'FM' && turnPlayedO.RU4)) {
      if (r.side === altS.last && rem[other] > 0) viol('ORD-ALT', 'alternancia rota en ' + r.type + ': actúa dos veces ' + r.side + ' habiendo órdenes del otro bando', ctx); else ok('ORD-ALT');
    } else ok('ORD-ALT');
    altS.last = r.side;
  }
  if (r.k === 'leaderAbility') {
    var sd = r.side, l = r.leader, step = r.step;
    var L = S.leaders[l], a = L.a, A = S.areas[a];
    var exp = {};
    var cmd = oCmd(S, a, sd);
    if (cmd.indexOf(l) >= 0 && (cmd.length === 1 || (A.cmd && A.cmd[sd] === l)) && !ldrUsedO[l]) {
      if (LCHG[l]) {
        var tg = LCHG[l] === 'ANY' ? Object.keys(STEPO) : [LCHG[l]];
        A.orders.forEach(function (o) {
          if (o.side !== sd || o.done || o.type === 'DM' || STEPO[o.type] === undefined) return;
          tg.forEach(function (t) {
            if (t === o.type) return;
            if (!(oOnMap(S, sd, t) < (OCNT[sd][t] || 0))) return;
            if (STEPO[t] < step || STEPO[o.type] < step) return;
            if (STEPO[t] !== step && STEPO[o.type] !== step) return;
            if (S.turnFlags && S.turnFlags.noForced && t === 'FM') return;
            if (S.turnFlags && S.turnFlags.noForage && t === 'FG' && sd === 'FR') return;
            if (S.turnFlags && S.turnFlags.noPD && S.turnFlags.noPD[sd] && t === 'PD') return;
            exp['c|' + o.id + '|' + t] = 1;
          });
        });
      }
      if (LPLC[l] && STEPO[LPLC[l]] === step && S.hand[sd].length && oOnMap(S, sd, LPLC[l]) < (OCNT[sd][LPLC[l]] || 0) && !(LPLC[l] === 'FM' && S.turnFlags && S.turnFlags.noForced)) exp['p|' + LPLC[l]] = 1;
    }
    var got = {};
    (r.options || []).forEach(function (o) { got[o.kind === 'change' ? 'c|' + o.id + '|' + o.to : 'p|' + o.to] = 1; });
    var ek = Object.keys(exp).sort().join(','), gk = Object.keys(got).sort().join(',');
    if (ek !== gk) viol('LDR-ABIL', l + ' paso ' + step + ': opciones del motor [' + gk + '] ≠ oráculo [' + ek + ']', ctx); else ok('LDR-ABIL');
    r._ldrO = l;
  }
  if (r.k === 'rally' && !r.why) {
    var a2 = r.area, sd2 = r.side;
    var ex = units(S, a2, sd2).filter(function (u) { return !u.f; });
    var exIds = ex.map(function (u) { return u.id; }).sort(function (x, y) { return x - y; });
    var gotIds = (r.options || []).slice().sort(function (x, y) { return x - y; });
    if (JSON.stringify(exIds) !== JSON.stringify(gotIds)) viol('RAL-OPT', 'agotados reagrupables en ' + D.nodes[a2].name + ': motor ' + JSON.stringify(gotIds) + ' oráculo ' + JSON.stringify(exIds), ctx); else ok('RAL-OPT');
    var bonus = S.areas[a2].depot === sd2 || D.nodes[a2].supply === sd2;
    var inf = ex.filter(function (u) { return u.t === 'I' || u.t === 'P' || u.t === 'A'; });
    var kut = sd2 === 'RU' && oCmd(S, a2, 'RU').indexOf('kutuzov') >= 0;
    var two = (bonus && inf.length >= 2) || kut;
    if (!!r.two !== !!two) viol('RAL-TWO', 'indicador de 2 SP: motor ' + !!r.two + ' oráculo ' + !!two, ctx); else ok('RAL-TWO');
    var infIds = inf.map(function (u) { return u.id; }).sort(function (x, y) { return x - y; });
    if (JSON.stringify((r.infOptions || []).slice().sort(function (x, y) { return x - y; })) !== JSON.stringify(infIds)) viol('RAL-INF', 'infantería agotada: motor ' + JSON.stringify(r.infOptions) + ' oráculo ' + JSON.stringify(infIds), ctx); else ok('RAL-INF');
    miscPend.push({ until: function (q) { return q.k === 'rally' && !q.why && false; }, run: function (S3, q3, c3) {
      var flipped = ex.filter(function (u) { var uu = S3.units[u.id]; return uu && uu.f && uu.a === a2; });
      var base = (bonus && flipped.filter(function (u) { return u.t === 'I' || u.t === 'P' || u.t === 'A'; }).length >= 2) ? 2 : 1;
      var allow = (bonus ? 2 : 1) + (kut ? 1 : 0);
      var nInf = flipped.filter(function (u) { return u.t === 'I' || u.t === 'P' || u.t === 'A'; }).length;
      var minN = Math.min(1, ex.length);
      if (flipped.length < minN || flipped.length > allow) viol('RAL-N', 'reagrupados ' + flipped.length + ' de ' + ex.length + ' agotados (máx. ' + allow + ')', c3);
      else if (flipped.length > 1 + (kut ? 1 : 0) && nInf < 2) viol('RAL-INF2', 'segundo SP reagrupado por depósito/fuente sin ser infantería', c3);
      else ok('RAL-N');
    } });
  }
  if (r.k === 'raidTarget') {
    var a3 = r.area;
    var tg2 = []; adj[a3].forEach(function (c) { var nd = D.nodes[c.to]; if (nd.offmap && nd.offmap !== 'RU') return; tg2.push(c.to); });
    var gt = (r.options || []).slice().sort(function (x, y) { return x - y; }); tg2.sort(function (x, y) { return x - y; });
    if (JSON.stringify(gt) !== JSON.stringify(tg2)) viol('RAID-OPT', 'objetivos de incursión desde ' + D.nodes[a3].name + ': motor ' + JSON.stringify(gt) + ' oráculo ' + JSON.stringify(tg2), ctx); else ok('RAID-OPT');
    if (!units(S, a3, 'RU').some(function (u) { return u.t === 'K'; })) viol('RAID-K', 'incursión ejecutada sin SP cosaco en la zona', ctx);
    miscPend.push({ raid: true, tgt: null, run: function () {}, until: function () { return false; } });
    miscPend.pop();
    r._raidA = a3;
  }
  if (r.k === 'info' && r.title === 'Incursión cosaca') {
    var t = r.area; var fgN = S.areas[t].orders.filter(function (o) { return o.type === 'FG' && o.side === 'FR'; }).length;
    var exN = units(S, t, 'FR').filter(function (u) { return !u.f; }).length, frTot = units(S, t, 'FR').length;
    miscPend.push({ until: function (q) { return q.k === 'chooseUnit' && /Incursi/.test(q.why || ''); }, run: function (S3, q3, c3) {
      var fgNow = S3.areas[t].orders.filter(function (o) { return o.type === 'FG' && o.side === 'FR'; }).length;
      var exNow = units(S3, t, 'FR').filter(function (u) { return !u.f; }).length, totNow = units(S3, t, 'FR').length;
      if (fgNow !== 0) viol('RAID-FG', 'la incursión no retiró el Forrajeo francés', c3);
      else if (exN > 0 && !(totNow === frTot - 1 && exNow === exN - 1)) viol('RAID-ELIM', 'incursión debía eliminar 1 SP agotado: SP ' + frTot + '→' + totNow + ', agotados ' + exN + '→' + exNow, c3);
      else if (exN === 0 && totNow !== frTot) viol('RAID-ELIM', 'incursión eliminó SP sin haber agotados', c3);
      else ok('RAID-ELIM');
    } });
  }
}

function oLineOK(S, sd, a) {   // hasta 4 conexiones de carretera, sin SP enemigos, hasta otro depósito amigo o fuente de suministro
  var dist = {}; dist[a] = 0; var q = [a];
  while (q.length) {
    var x = q.shift();
    if (x !== a && (S.areas[x].depot === sd || D.nodes[x].supply === sd)) return true;
    if (dist[x] >= 4) continue;
    adj[x].forEach(function (c) { if (c.track) return; var nd = D.nodes[c.to]; if (nd.offmap && nd.offmap !== sd) return; if (nSP(S, c.to, sd === 'FR' ? 'RU' : 'FR') > 0) return; if (dist[c.to] === undefined) { dist[c.to] = dist[x] + 1; q.push(c.to); } });
  }
  return false;
}
function oDepots(S, sd) { var n = 0; S.areas.forEach(function (A) { if (A.depot === sd) n++; }); return n; }

function pdExecExpect(S, sd, a) {
  var n = D.nodes[a], A = S.areas[a], tf = S.turnFlags || {};
  if (A.depot) return null;
  if (tf.noPD && tf.noPD[sd]) return false;
  if (S.ev && S.ev.pdCostCard && S.ev.pdCostCard[sd]) return null;
  if (tf.kovnoDepot && sd === 'FR' && n.nameEn === 'Kovno') return null;   // caso especial FR (orden gratuita)
  if (!n.depotTown || A.depot || oDepots(S, sd) >= (sd === 'FR' ? 7 : 14) || nSP(S, a, sd) === 0 || !oLineOK(S, sd, a)) return false;
  return true;
}
function pdAfterDecide(S, r, ans, ctx) {
  if (r.k !== 'chooseOrder' || r.type !== 'PD') return;
  var opt = (r.options || []).filter(function (x) { return ans && x.id === ans.id; })[0] || r.options[0]; if (!opt) return;
  var a = opt.area, sd = r.side, exp = pdExecExpect(S, sd, a); if (exp === null) return; var dbgS = process.env.DBGX ? JSON.stringify({dt: D.nodes[a].depotTown, dep: S.areas[a].depot, nd: oDepots(S, sd), sp: nSP(S, a, sd), lk: oLineOK(S, sd, a)}) : '';
  miscPend.push({ until: function () { return false; }, run: function (S3, q3, c3) {
    var placed = S3.areas[a].depot === sd;
    if (placed !== exp) viol('PD-EXEC', dbgS + sd + ' Colocar depósito en ' + D.nodes[a].name + ': motor ' + (placed ? 'coloca' : 'no coloca') + ', reglas ' + (exp ? 'sí' : 'no'), c3); else ok('PD-EXEC');
  } });
}
var locTxt = '';
function depotCheck(S, r, ctx) {
  if (r.k === 'info' && /Inicia el turno/.test(r.text || '')) locTxt = '';
  if (r.k === 'info' && r.title === 'Líneas de comunicación') locTxt += ' ' + r.text;
  if (r.k === 'info' && r.title === 'Colocar depósito' && /coloca un depósito/.test(r.text || '')) {
    var a = r.area, sd = /Francia/.test(r.text) ? 'FR' : 'RU', n = D.nodes[a];
    var special = sd === 'FR' && S.turnFlags && S.turnFlags.kovnoDepot && n.nameEn === 'Kovno';
    var lim = sd === 'FR' ? 7 : 14, why = null;
    if (!n.depotTown) why = 'no es población de depósito';
    else if (oDepots(S, sd) > lim) why = 'más de ' + lim + ' depósitos';
    else if (!special && nSP(S, a, sd) === 0) why = 'sin SP amigo en la zona';
    else if (!special) { S.areas[a].depot = null; var lk = oLineOK(S, sd, a); S.areas[a].depot = sd; if (!lk) why = 'sin línea de ≤4 carreteras libres hasta otro depósito/fuente'; }
    if (why) viol('PD-ILLEGAL', sd + ' coloca depósito en ' + n.name + ': ' + why, ctx); else ok('PD-LEGAL');
  }
}

// ---------- CARTAS DE BATALLA (modelo independiente del texto de las cartas) ----------
var BCOV = {}, BCSKIP = {};   // cobertura
var CANCEL = { FR21: 1, FR14: 1, RU47: 1 };   // cartas que anulan otras: el cálculo exacto depende de la elección, se omite
var isInfT = function (t) { return t === 'I' || t === 'P' || t === 'A'; };
function bcBase(snap, b, u, sd, cards) {
  var fort = D.nodes[b.a].fortress, v = 0;
  if (u.f) v = isInfT(u.t) ? 1 : u.t === 'G' ? 1.5 : u.t === 'C' ? (fort ? 0.5 : 1) : 0;
  var tf = snap.turnFlags || {}; var fm1 = tf.fm1 && tf.fm1[sd];
  if (u.f && u.xf && !fm1) v *= 0.5; if (tf.fmAllFR && sd === 'FR' && u.mv && !u.xf) v *= 0.5;
  if (u.attacker && u.viaBridge && sd === b.atk && !(cards.FR.indexOf('FR29') >= 0 && sd === 'FR')) v *= 0.5;
  return v;
}
function bcRange(snap, b, sd, cards, init) {
  var opp = sd === 'FR' ? 'RU' : 'FR', L = units(snap, b.a, sd), O = units(snap, b.a, opp);
  var mine = cards[sd], theirs = cards[opp], has = function (arr, id) { return arr.indexOf(id) >= 0; };
  var lo = [], hi = [];   // por unidad: [valor mínimo, valor máximo] antes de reducciones
  var per = L.map(function (u) { var v = bcBase(snap, b, u, sd, cards); return { u: u, v: v, lo: v, hi: v }; });
  var fresh = function (p) { return p.u.f; };
  // ceros / mitades impuestos por el rival
  per.forEach(function (p) {
    var u = p.u;
    if (sd === 'RU' && has(theirs, 'FR16') && u.t === 'C' && O.filter(function (q) { return q.f && (isInfT(q.t) || q.t === 'G'); }).length >= 2) { p.lo = p.hi = 0; }
    if (sd === 'FR' && has(theirs, 'RU36') && u.t === 'C' && O.filter(function (q) { return q.f && isInfT(q.t); }).length >= 4) { p.lo = p.hi = 0; }
    if (sd === 'FR' && has(theirs, 'RU5') && u.t === 'G' && !has(mine, 'FR31') && b.def === 'RU') { p.lo = p.hi = 0; }
    if (sd === 'RU' && has(theirs, 'FR38') && isInfT(u.t)) { p.lo = 0; p.hi = p.v; p.half = true; }   // hasta 8 SP: lo se afina abajo
    if (sd === 'RU' && has(theirs, 'RU51')) {}
    if (has(theirs, 'RU51') && sd === 'FR' && u.f && (isInfT(u.t) || u.t === 'C')) { p.lo = p.hi = p.v * 0.5; }
    if (has(theirs, 'RU51') && sd === 'FR' && (u.t === 'P' || u.t === 'A')) { p.lo = p.hi = 0; }
  });
  if (sd === 'RU' && has(theirs, 'FR38')) { var infs = per.filter(function (p) { return p.half; }).sort(function (x, y) { return y.v - x.v; }); infs.forEach(function (p, i) { p.lo = i < 8 ? p.v * 0.5 : p.v; p.hi = p.v; }); }
  if (sd === 'RU' && has(mine, 'RU51') || (sd === 'FR' && has(theirs, 'RU51'))) { /* arriba */ }
  if (sd === 'RU' && has(theirs, 'RU51')) {}
  // multiplicadores propios "hasta N"
  var up = function (pred, n, f) { var c = per.filter(function (p) { return pred(p) && p.hi > 0; }).sort(function (x, y) { return y.hi - x.hi; }).slice(0, n); c.forEach(function (p) { p.hi *= f; }); };
  var freshVal = function (u) { return isInfT(u.t) ? 1 : u.t === 'G' ? 1.5 : u.t === 'C' ? (D.nodes[b.a].fortress ? 0.5 : 1) : 0; };
  var upEx = function (n) { var c = per.filter(function (p) { return !p.u.f; }).sort(function (x, y) { return freshVal(y.u) - freshVal(x.u); }).slice(0, n + 1); c.forEach(function (p, i) { p.hi = freshVal(p.u) * (p.u.xf && i > 0 ? 0.5 : 1) * (((has(mine, 'FR36') || has(mine, 'FR28') || has(mine, 'FR35')) && isInfT(p.u.t)) || (has(mine, 'FR13') && p.u.t === 'C') ? 2 : 1); }); };   // 1 recuperado + hasta 4 agotados a X1
  mine.forEach(function (id) {
    if (id === 'FR12') up(function (p) { return p.u.t === 'C' && p.u.f; }, 2, 3);
    if (id === 'FR13') up(function (p) { return p.u.t === 'C' && p.u.f; }, 2, 2);
    if (id === 'FR26') { up(function (p) { return p.u.t === 'C' && p.u.f; }, 1, 2); up(function (p) { return isInfT(p.u.t) && p.u.f; }, 3, 2); }
    if (id === 'FR28') up(function (p) { return isInfT(p.u.t) && p.u.f; }, 2, 2);
    if (id === 'FR35' || id === 'FR36') up(function (p) { return isInfT(p.u.t) && p.u.f; }, 3, 2);
    if (id === 'FR36' && has(mine, 'FR50')) { var exI = per.filter(function (p) { return isInfT(p.u.t) && !p.u.f; })[0]; if (exI) exI.hi = Math.max(exI.hi, 2); }   // FR50 recupera un SP antes del CV: puede duplicarse
    if (id === 'FR31') per.forEach(function (p) { if (p.u.t === 'G' && p.u.f && p.hi > 0) { p.hi = 3 * (p.hi / 1.5); p.lo = Math.min(p.lo, p.hi); } });
    if (id === 'FR51') per.forEach(function (p) { if (p.u.t === 'G' && p.u.f && p.hi > 0) { p.hi = 2 * (p.hi / 1.5); } });
    if (id === 'FR50') upEx(4);
    if (id === 'RU38') up(function (p) { return isInfT(p.u.t) && p.u.f; }, 3, 2);
    if (id === 'RU39') up(function (p) { return p.u.t === 'C' && p.u.f; }, 2, 2);
    if (id === 'RU53') per.forEach(function (p) { if (p.u.t === 'K' && p.u.f) p.hi = 2 * (p.u.xf ? 0.5 : 1); });
    if (id === 'RU50') per.forEach(function (p) { var i2 = oInitApply(init, 'RU', 1); if (p.u.t === 'K' && p.u.f) p.hi = (i2.side === 'RU' ? i2.n : 0) * (p.u.xf ? 0.5 : 1); });
    if (id === 'RU34') per.forEach(function (p) { if (p.u.t === 'K' && p.u.f) p.hi = 1 * (p.u.xf ? 0.5 : 1); });
  });
  // los rangos "alto" de la carta pueden no aplicarse si el jugador no lo elige; "bajo" = sin multiplicar
  var tlo = 0, thi = 0; per.forEach(function (p) { tlo += p.lo; thi += Math.max(p.hi, p.lo); });
  // reducciones por el rival
  var redLo = 0, redHi = 0;
  var entGroups = function (side) { var g = {}; units(snap, b.a, side).forEach(function (u) { if (u.attacker) { g[u.entFrom] = (g[u.entFrom] || 0) + 1; } }); return g; };
  var oppG = entGroups(opp), oppTot = 0, oppMax = 0, oppMin = 1e9, oppN = 0; for (var k in oppG) { oppTot += oppG[k]; oppMax = Math.max(oppMax, oppG[k]); oppMin = Math.min(oppMin, oppG[k]); oppN++; }
  if (opp === b.atk && oppN > 0) {
    if (has(theirs, 'FR6') || has(theirs, 'FR18') || has(theirs, 'RU12')) { redLo += oppTot - oppMax; redHi += oppTot - oppMin; }   // el defensor elige la conexión principal
  }
  if (sd === 'RU' && sd === b.atk && has(theirs, 'FR23')) { var sg = entGroups('RU'), sn = Object.keys(sg).length; redLo += 2 * sn; redHi += 2 * sn; }
  if (sd === 'FR' && sd === b.atk && has(theirs, 'RU28')) {
    {
      var ownG = entGroups('FR');
      if (has(theirs, 'RU28')) { var nt = Object.keys(ownG).filter(function (e) { var c = ADJC(+e, b.a); return c && c.track; }).length; redLo += 3 * nt; redHi += 3 * nt; }
    }
  }
  if (sd === 'FR' && has(theirs, 'RU34')) { var nk = O.filter(function (q) { return q.t === 'K' && q.f; }).length; redLo += nk; redHi += nk; }
  var unm = false;
  if (has(theirs, 'FR32') || has(theirs, 'RU40')) unm = true;   // elección de conexión: se omite
  mine.concat(theirs).forEach(function (id) { if (CANCEL[id]) unm = true; });
  return { lo: Math.max(0, tlo - redHi), hi: Math.max(0, thi - redLo), skip: unm, dbg: [tlo, thi, redLo, redHi] };
}
function ADJC(from, to) { var r = null; adj[from].forEach(function (c) { if (c.to === to) r = c; }); return r; }
function bcLossMods(S, b, sufferer, cards) {
  var has = function (id) { return cards.FR.indexOf(id) >= 0 || cards.RU.indexOf(id) >= 0; };
  var d = 0, o = sufferer === 'FR' ? 'RU' : 'FR', atkSuf = sufferer === b.atk;
  if (sufferer === 'FR') { if (has('FR27')) d -= 2; if (has('FR34')) d += 1; if (has('FR47')) d -= 1; if (has('FR51')) d -= 1; if (has('RU9')) d += 1; if (has('RU32')) d += 1 + (has('FR16') ? 1 : 0); }
  else { if (has('FR27')) d -= 1; if (has('FR34')) d += 2; if (has('FR11')) d += atkSuf ? 2 : 1; }
  if (has('RU8')) d -= 2; if (has('RU41')) d += 2; if (has('RU35')) d -= 1; if (has('FR7')) d -= 1;
  return d;
}
var BC_UNMODELED = { FR33: 1, FR37: 1, RU31: 1, FR7: 1 };

// ---------- política IA vs IA con auditoría ----------
function mkPolicy(level, seed, W) { return G.aiMakeAgent({ W: W, level: level, seed: seed }); }
var W = G.aiImport(JSON.parse(require('fs').readFileSync(__dirname + '/../weights.json')));
var req = 0, slow = 0;
for (var g = 0; g < NG; g++) {
  if (ONLY !== null && g !== ONLY) continue;
  everHeld = {}; oEverMosc = false; scnChecked = false; scnWinterChecked = false; pilePending = []; pendCard = null; pendFx = null; pendEv = null; vpM = null; logSeen = 0; logSeenRes = 0; pendInit = null; prevCtrl = null; cur.battle = null; cur.attSnap = null;
  var scn = 1 + g % 6, S = G.newState(scn, { seed: SEED0 + g, rules: {} }); var gi = g;
  var rnd = (g % 4 === 3) || !!process.env.RNDALL; var agents = rnd ? { FR: { decide: G.randomPolicy }, RU: { decide: G.randomPolicy } } : { FR: mkPolicy(['easy', 'medium', 'hard'][g % 3], g * 2 + 1, W), RU: mkPolicy(['hard', 'medium', 'easy'][g % 3], g * 2 + 2, W) };
  var pol = function (sd) { return function (S2, r) {
    var ctx = 'g' + gi + ' esc' + scn + ' ' + S2.month + '/' + S2.turn;
    try {
      if (process.env.REQLOG) console.log('REQ', ctx, r.k, r.title || r.why || '', r.card || '');
      if (r.k === 'info') { RING.push((r.title || '') + ': ' + String(r.text).replace(/\n/g, ' / ').slice(0, 200)); if (RING.length > 14) RING.shift(); }
      if (S2.vp.n >= 20 && !S2.over) viol('SCN-SUDDEN', 'PV 20 sin muerte súbita inmediata', ctx);
      vpModelStep(S2, ctx); extraReplCheck(S2, ctx); cardCheckRequest(S2, r, ctx); fxCheckRequest(S2, r, ctx); if (r.k === 'info') ordInfo(S2, r, ctx); ordCheckRequest(S2, r, ctx); evadeCheck(S2, r, ctx); miscCheckRequest(S2, r, ctx); depotCheck(S2, r, ctx); retreatCheck(S2, r, ctx);
      if (S2.areas[MOSC].ctrl === 'FR') oEverMosc = true;
      ['FR', 'RU'].forEach(function (q) { S2.hand[q].forEach(function (id) { everHeld[id] = 1; }); });   // cartas de verano que estaban en mano al llegar el invierno pueden descartarse después (no son del mazo)
      if (!scnChecked) { scnChecked = true; scnStartCheck(S2, ctx, scn); }
      if (r.k === 'info' && /Inicia el turno/.test(r.text || '')) { cardPileCheck(S2, ctx); if (!scnWinterChecked) { scnWinterChecked = true; scnHandCheck(S2, ctx, scn); } scnWinterDeckCheck(S2, ctx, scn); }
      if (r.k === 'info' && /^Objetivos de fin de (turno|escenario)$/.test(r.title || '')) scnObjectives(S2, ctx, scn, r.title, String(r.text));
      if (r.k === 'info') { ruleInfo(S2, r, ctx); ruleInitCheck(S2, r, ctx); resChecks(S2, r, ctx); }
      else if (r.k === 'battleTable') ruleBattleTable(S2, r, ctx);
      else if (r.k === 'roll') ruleRoll(S2, r, ctx);
      else if (r.k === 'info' && false) {}
      if (r.k === 'info' && /Inicia el turno/.test(r.text || '')) { stateChecks(S2, ctx); if (S2.turn !== 1 || S2.month === SCN[scn].start[0] && S2.turn === SCN[scn].start[1]) locCheck(S2, ctx); leaderElimCheck(S2, ctx); }
      if (r.k === 'info' && /^Fase de recursos/.test(r.title || '')) locCheck(S2, ctx);   // antes de que los eventos del mes puedan retirar depósitos
    } catch (e) { viol('ORACLE-ERR', e.message.slice(0, 100), ctx); }
    req++;
    var ans = agents[sd].decide(S2, r);
    try { pdAfterDecide(S2, r, ans, ctx); } catch (e) { viol('ORACLE-ERR', 'pd ' + e.message.slice(0, 80), ctx); }
    if (r.k === 'leaderAbility' && ans && ans.index !== undefined && ans.index !== null && r.options[ans.index]) ldrUsedO[r.leader] = 1;
    if (BOOST && r.k === 'playEvents' && r.phase !== 'resp:loseBattle') { ans = (ans || []).slice(); r.hand.forEach(function (id) { if (BOOST[id] && ans.indexOf(id) < 0 && S2.hand[sd].indexOf(id) >= 0) ans.push(id); }); }
    try { if (r.k === 'moveForce') ruleMove(S2, r, ans, ctx); } catch (e) { viol('ORACLE-ERR', 'move ' + e.message.slice(0, 80), ctx); }
    return ans;
  }; };
  try { G.runGame(S, { FR: pol('FR'), RU: pol('RU') }, 400000); } catch (e) { viol('ENGINE-EXC', e.message.slice(0, 120), 'g' + gi); }
  pilePending = []; pendCard = null;
  try { stateChecks(S, 'g' + gi + ' fin'); scnEndCheck(S, 'g' + gi + ' esc' + scn, scn); } catch (e) { viol('ORACLE-ERR', 'fin ' + e.message.slice(0, 80), 'g' + gi); }
}
if (process.env.PLAYED || BOOST) console.log('Cartas jugadas:', JSON.stringify(everPlayed));
console.log('Peticiones auditadas:', req, '| partidas:', NG);
  if (process.env.COV) { console.log('Cartas de batalla vistas:', JSON.stringify(BCOV)); console.log('omitidas (cancelaciones/elección):', JSON.stringify(BCSKIP)); }
console.log('Comprobaciones superadas:', JSON.stringify(checks));
var ks = Object.keys(V); console.log(ks.length ? 'VIOLACIONES:' : 'SIN VIOLACIONES');
ks.forEach(function (k) { console.log(' ', k, '×' + V[k].n); V[k].ex.forEach(function (e) { console.log('     ', e); }); });
