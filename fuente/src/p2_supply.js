// ===== Suministro, atrición, líneas de comunicación, control =====
// Distancia al depósito/fuente más cercana (carreteras 1, senderos 2); no se traza a través de áreas con enemigos.
// excludeSelfDepot: no contar el depósito del propio área (retiradas/evadir)
function supplyDist(S, side, from, opts) {
  opts = opts || {};
  var dist = {}; dist[from] = 0; var q = [from], best = Infinity;
  var enemy = OTHER[side];
  var done = {};
  while (q.length) {
    // Dijkstra simple (grafo pequeño)
    var bi = 0; for (var i = 1; i < q.length; i++) if (dist[q[i]] < dist[q[bi]]) bi = i;
    var a = q.splice(bi, 1)[0]; if (done[a]) continue; done[a] = 1;
    var d = dist[a];
    if (d > 5 && !opts.far) break;
    var isTarget = (S.areas[a].depot === side || D.nodes[a].supply === side) && !(opts.excludeSelfDepot && a === from);
    if (isTarget && cnt(S, a, enemy) === 0) { best = d; break; }
    if (cnt(S, a, enemy) > 0 && a !== from) continue;
    ADJ[a].forEach(function (c) {
      if (isOffmapFor(c.to, side)) return;
      var nd = d + (c.track ? 2 : 1);
      if (dist[c.to] === undefined || nd < dist[c.to]) { dist[c.to] = nd; q.push(c.to); }
    });
  }
  return best;
}
// Distancia en conexiones (sin pesos) al depósito más cercano — retiradas / evadir. Devuelve {d, ...}
function depotConnDist(S, side, from, excludeA) {
  // BFS por conexiones; devuelve mapa de distancia desde cada área hasta el depósito más cercano (sin contar excludeA)
  var targets = [];
  for (var a = 0; a < N; a++) if (S.areas[a].depot === side && a !== excludeA) targets.push(a);
  var dist = {}; var q = [];
  targets.forEach(function (t) { dist[t] = 0; q.push(t); });
  // también fuentes de suministro propias cuentan como depósito (hay que alcanzarlas)
  for (var a2 = 0; a2 < N; a2++) if (D.nodes[a2].supply === side && a2 !== excludeA && dist[a2] === undefined) { dist[a2] = 0; q.push(a2); }
  var h = 0;
  while (h < q.length) {
    var x = q[h++];
    ADJ[x].forEach(function (c) { if (dist[c.to] === undefined) { dist[c.to] = dist[x] + 1; q.push(c.to); } });
  }
  return dist;
}
function inSupply(S, side, a) { return supplyDist(S, side, a) <= 5; }

// Control: llamar tras cualquier cambio de presencia. Devuelve lista de eventos {a, side}
function updateControl(S, a, silent) {
  var f = frCount(S, a), r = ruCount(S, a), ar = S.areas[a];
  var newc = null;
  if (f > 0 && r === 0) newc = 'FR'; else if (r > 0 && f === 0) newc = 'RU';
  if (!newc || newc === ar.ctrl) return;
  ar.ctrl = newc;
  var n = D.nodes[a];
  if (!silent) {
    if (n.keyCity) {
      if (newc === 'FR') { S.pendingKey = S.pendingKey || []; S.pendingKey.push(a); }
      if (!(n.nameEn === 'Moscow')) shiftVP(S, newc, n.keyCity);
      else moscowControl(S, newc, n.keyCity);
    }
    // depósito enemigo en el área: el dueño descarta una carta y retira el depósito
    if (ar.depot && ar.depot !== newc) {
      var owner = ar.depot; ar.depot = null; S.pendingDiscard = S.pendingDiscard || []; S.pendingDiscard.push(owner);
      logmsg(S, 'Depósito de ' + SIDENAME[owner] + ' en ' + n.name + ' capturado');
    }
  }
}
function moscowControl(S, side, v) {
  var sp = S.scn.special || [];
  var campaign = (S.scn.objFR || []).some(function (o) { return o[0] === 'firstMoscow'; });
  if (side === 'FR') {
    if (campaign) { if (!S.flags.moscowTaken) { S.flags.moscowTaken = true; shiftVP(S, 'FR', 5); } /* solo una vez por partida */ }
    else shiftVP(S, 'FR', v);
    S.flags.moscowEverFR = true;
  } else shiftVP(S, 'RU', v);
}
function updateAllControl(S, silent) { for (var a = 0; a < N; a++) updateControl(S, a, silent); }

// ---------- Atrición ----------
var ATT_ROWS = [
  [1, '- - - - - -D -D'], [2, '- - - - -D 1D 1D'], [3, '- - - - 1D 1D 2D'], [4, '- - - -D 1D 2D 2DD'], [5, '- - - 1D 1D 2D 2DD'],
  [6, '- - -D 1D 1D 2DD 3DD'], [8, '- - 1D 1D 2D 2DD 4DD'], [11, '- -D 1D 1D 2DD 2DD 4DDD'], [14, '-D 1D 1D 2D 2DD 3DD 5DDD'],
  [20, '1D 1D 2D 2DD 3DD 4DDD 6DDD'], [9999, '1D 2D 2DD 3DD 4DDD 5DDD 7DDD']
];
function attritionCell(size, dist) {
  var row = ATT_ROWS[ATT_ROWS.length - 1][1];
  for (var i = 0; i < ATT_ROWS.length; i++) if (size <= ATT_ROWS[i][0]) { row = ATT_ROWS[i][1]; break; }
  var col = dist > 5 ? 6 : dist; var cell = row.split(' ')[col];
  var loss = cell[0] === '-' ? 0 : parseInt(cell, 10);
  var dv = (cell.match(/D/g) || []).length;
  return { loss: loss, dev: dv, cell: cell };
}
