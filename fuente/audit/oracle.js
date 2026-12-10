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
    var expSize = sp + SS.areas[a].dev - (D.nodes[a].keyCity ? 3 : 0) + wv + lead;
    var cardFx = (flags.attMod && flags.attMod[sd]) || flags.devMult || (SS.ev && SS.ev.devMult);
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
      else if (cv < rg.lo - 1e-9 || cv > rg.hi + 1e-9) viol('BAT-CV-CARD', sd + ' valor de combate motor ' + cv + ' fuera del rango del oráculo [' + rg.lo + ', ' + rg.hi + '] con cartas ' + allc.join(','), ctx);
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
  if (pendInit && (/^Batalla en /.test(t) || /^Atrición en /.test(t) || /Inicia el turno/.test(t) || /Fase de recursos/.test(t))) {
    var e = pendInit; pendInit = null;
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
  var fast = S.turnFlags && S.turnFlags.fastMarch && S.turnFlags.fastMarch[side];
  var sp = 99; us.forEach(function (u) { var cav = (u.t === 'C' || u.t === 'K') && u.f; var v = r.forced ? (cav ? 3 : 2) : (cav ? 2 : 1); if (!r.forced && fast) v = Math.max(v, 2); sp = Math.min(sp, v); });
  if (S.turnFlags && S.turnFlags.maxMove1 && sp > 1) sp = 1;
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
function ruleMove(S, r, ans, ctx) {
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
var pendCard = null, cardPlays = {}, everPlayed = {};
function cardCheckRequest(S, r, ctx) {
  if (pendCard && !(r.k === 'info' && r.card === pendCard.id)) {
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
  if (sd === 'RU' && has(theirs, 'FR38')) { var infs = per.filter(function (p) { return p.half; }); infs.forEach(function (p, i) { p.lo = i < 8 ? p.v * 0.5 : p.v; p.hi = p.v; }); }
  if (sd === 'RU' && has(mine, 'RU51') || (sd === 'FR' && has(theirs, 'RU51'))) { /* arriba */ }
  if (sd === 'RU' && has(theirs, 'RU51')) {}
  // multiplicadores propios "hasta N"
  var up = function (pred, n, f) { var c = per.filter(function (p) { return pred(p) && p.hi > 0; }).sort(function (x, y) { return y.hi - x.hi; }).slice(0, n); c.forEach(function (p) { p.hi *= f; }); };
  var freshVal = function (u) { return isInfT(u.t) ? 1 : u.t === 'G' ? 1.5 : u.t === 'C' ? (D.nodes[b.a].fortress ? 0.5 : 1) : 0; };
  var upEx = function (n) { var c = per.filter(function (p) { return !p.u.f; }).sort(function (x, y) { return freshVal(y.u) - freshVal(x.u); }).slice(0, n + 1); c.forEach(function (p, i) { p.hi = freshVal(p.u) * (p.u.xf && i > 0 ? 0.5 : 1) * (has(mine, 'FR36') && isInfT(p.u.t) ? 2 : 1); }); };   // 1 recuperado + hasta 4 agotados a X1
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
    if (has(theirs, 'FR23')) { redLo += 2 * oppN; redHi += 2 * oppN; }
  }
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
  return { lo: Math.max(0, tlo - redHi), hi: Math.max(0, thi - redLo), skip: unm };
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
  everHeld = {}; oEverMosc = false; scnChecked = false; scnWinterChecked = false; pilePending = []; pendCard = null; vpM = null; logSeen = 0; logSeenRes = 0; pendInit = null; prevCtrl = null; cur.battle = null; cur.attSnap = null;
  var scn = 1 + g % 6, S = G.newState(scn, { seed: SEED0 + g, rules: {} }); var gi = g;
  var rnd = (g % 4 === 3); var agents = rnd ? { FR: { decide: G.randomPolicy }, RU: { decide: G.randomPolicy } } : { FR: mkPolicy(['easy', 'medium', 'hard'][g % 3], g * 2 + 1, W), RU: mkPolicy(['hard', 'medium', 'easy'][g % 3], g * 2 + 2, W) };
  var pol = function (sd) { return function (S2, r) {
    var ctx = 'g' + gi + ' esc' + scn + ' ' + S2.month + '/' + S2.turn;
    try {
      if (r.k === 'info') { RING.push((r.title || '') + ': ' + String(r.text).replace(/\n/g, ' / ').slice(0, 200)); if (RING.length > 14) RING.shift(); }
      if (S2.vp.n >= 20 && !S2.over) viol('SCN-SUDDEN', 'PV 20 sin muerte súbita inmediata', ctx);
      vpModelStep(S2, ctx); extraReplCheck(S2, ctx); cardCheckRequest(S2, r, ctx);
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
    try { if (r.k === 'moveForce') ruleMove(S2, r, ans, ctx); } catch (e) { viol('ORACLE-ERR', 'move ' + e.message.slice(0, 80), ctx); }
    return ans;
  }; };
  try { G.runGame(S, { FR: pol('FR'), RU: pol('RU') }, 400000); } catch (e) { viol('ENGINE-EXC', e.message.slice(0, 120), 'g' + gi); }
  pilePending = []; pendCard = null;
  try { stateChecks(S, 'g' + gi + ' fin'); scnEndCheck(S, 'g' + gi + ' esc' + scn, scn); } catch (e) { viol('ORACLE-ERR', 'fin ' + e.message.slice(0, 80), 'g' + gi); }
}
console.log('Peticiones auditadas:', req, '| partidas:', NG);
  if (process.env.COV) { console.log('Cartas de batalla vistas:', JSON.stringify(BCOV)); console.log('omitidas (cancelaciones/elección):', JSON.stringify(BCSKIP)); }
console.log('Comprobaciones superadas:', JSON.stringify(checks));
var ks = Object.keys(V); console.log(ks.length ? 'VIOLACIONES:' : 'SIN VIOLACIONES');
ks.forEach(function (k) { console.log(' ', k, '×' + V[k].n); V[k].ex.forEach(function (e) { console.log('     ', e); }); });
