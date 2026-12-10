// ===== Rally, Incursión cosaca, Depósitos, Atrición, Líneas de comunicación, fin de turno y partida =====
function* execSimpleOrders(S, type, doOne) {
  var todo = ordersOn(S, type); if (!todo.length) return;
  var first = yield { k: 'whoFirst', side: S.init.side, step: type };
  first = first === OTHER[S.init.side] ? first : S.init.side;
  var turnOrder = [first, OTHER[first]];
  while (true) {
    var any = false;
    for (var q = 0; q < 2; q++) {
      var side = turnOrder[q]; var mine = ordersOn(S, type, side); if (!mine.length) continue; any = true;
      var pick = yield { k: 'chooseOrder', side: side, type: type, options: mine.map(function (x) { return { id: x.o.id, area: x.a }; }) };
      var sel = mine.filter(function (x) { return pick && x.o.id === pick.id; })[0] || mine[0];
      sel.o.done = true;
      yield* doOne(S, side, sel.o, sel.a);
      if (S.over) return;
    }
    if (!any) break;
  }
}
function* doRally(S, side, ord, a) {
  var ex = unitsIn(S, a, side).filter(function (u) { return !u.f; });
  if (!ex.length) return;
  var bonus = S.areas[a].depot === side || D.nodes[a].supply === side;
  var infEx = ex.filter(function (u) { return isInf(u.t); });
  var r = yield { k: 'rally', side: side, area: a, options: ex.map(function (u) { return u.id; }), two: (bonus && infEx.length >= 2) || (side === 'RU' && S.leaders.kutuzov && S.leaders.kutuzov.a === a), infOptions: infEx.map(function (u) { return u.id; }) };
  var ids = (r || []).filter(function (id, i, arr) { return S.units[id] && !S.units[id].f && S.units[id].a === a && S.units[id].side === side && arr.indexOf(id) === i; });
  var max = 1;
  var kut = side === 'RU' && S.leaders.kutuzov && S.leaders.kutuzov.a === a;
  var infPair = bonus && ids.filter(function (id) { return isInf(S.units[id].t); }).length >= 2;
  if (infPair) max = 2;
  if (kut) max += 1;
  ids = ids.slice(0, max);
  if (!ids.length) ids = [ex[0].id];
  ids.forEach(function (id) { S.units[id].f = true; });
  yield* afterRallyEvents(S, side, a, ids);
}
function* doRaid(S, side, ord, a) {
  if (side !== 'RU') return;
  var cos = unitsIn(S, a, 'RU').filter(function (u) { return u.t === 'K' && u.f && !u.raid; });
  if (!cos.length) return;
  var targets = []; ADJ[a].forEach(function (c) { if (!isOffmapFor(c.to, 'RU')) targets.push(c.to); });
  var tgt = yield { k: 'raidTarget', side: 'RU', area: a, options: targets };
  if (targets.indexOf(tgt) < 0) tgt = targets[0];
  cos[0].raid = 1;
  var fg = S.areas[tgt].orders.filter(function (o) { return o.type === 'FG' && o.side === 'FR'; });
  var ex = unitsIn(S, tgt, 'FR').filter(function (u) { return !u.f; });
  var txt = 'Rusia ejecuta Incursión cosaca desde ' + D.nodes[a].name + ' contra ' + D.nodes[tgt].name + ': ';
  txt += (fg.length ? 'se retira la orden de Forrajeo francesa. ' : 'no había Forrajeo. ') + (ex.length ? 'Se elimina 1 SP agotado francés.' : 'No hay SP agotados.');
  yield { k: 'info', side: 'ALL', title: 'Incursión cosaca', text: txt, area: tgt };
  fg.forEach(function (o) { removeOrder(S, tgt, o); });
  if (ex.length) {
    var pk = yield { k: 'chooseUnit', side: 'FR', why: 'eliminar 1 SP agotado (Incursión cosaca)', options: ex.map(function (u) { return u.id; }) };
    var u = S.units[pk] && !S.units[pk].f && S.units[pk].a === tgt ? S.units[pk] : ex[0];
    killUnit(S, u.id);
  }
}
function depotLineOK(S, side, a) {
  // traza hasta 4 conexiones de CARRETERA libres de enemigos hasta otro depósito amigo o fuente de suministro
  var dist = {}; dist[a] = 0; var q = [a];
  while (q.length) {
    var x = q.shift();
    if (x !== a && (S.areas[x].depot === side || D.nodes[x].supply === side)) return true;
    if (dist[x] >= 4) continue;
    ADJ[x].forEach(function (c) { if (c.track) return; if (isOffmapFor(c.to, side)) return; if (cnt(S, c.to, OTHER[side]) > 0) return; if (dist[c.to] === undefined) { dist[c.to] = dist[x] + 1; q.push(c.to); } });
  }
  return false;
}
function depotsOnMap(S, side) { var n = 0; for (var a = 0; a < N; a++) if (S.areas[a].depot === side) n++; return n; }
function* doPlaceDepot(S, side, ord, a) {
  var special = S.turnFlags.kovnoDepot && side === 'FR' && ord.free && a === area('Kovno');
  if (S.turnFlags.noPD[side]) { return; }
  if (S.ev.pdCostCard && S.ev.pdCostCard[side]) { if (!S.hand[side].length) return; var c = yield { k: 'discardCard', side: side, options: S.hand[side].slice(), why: 'Colapso logístico: descarta una carta para ejecutar Colocar depósito' }; if (S.hand[side].indexOf(c) < 0) c = S.hand[side][0]; S.hand[side].splice(S.hand[side].indexOf(c), 1); S.discard[side].push(c); }
  if (!D.nodes[a].depotTown) return;
  if (S.areas[a].depot) return;
  if (depotsOnMap(S, side) >= DEPOT_LIMIT[side]) return;
  if (!special && cnt(S, a, side) === 0) return;
  if (!special && !depotLineOK(S, side, a)) { yield { k: 'info', side: 'ALL', title: 'Colocar depósito', text: 'No se puede colocar depósito en ' + D.nodes[a].name + ': no hay línea de ≤4 carreteras libre hasta otro depósito.' }; return; }
  S.areas[a].depot = side;
  yield { k: 'info', side: 'ALL', title: 'Colocar depósito', text: SIDENAME[side] + ' coloca un depósito en ' + D.nodes[a].name + '.', area: a };
}
function* removeDepotsBeforePD(S) {
  // Paso 12: retirar depósitos no requiere orden y puede hacerse en cualquier momento del paso; antes de colocar solo importa si el límite de depósitos impide colocar
  for (var q = 0; q < 2; q++) {
    var side = ['FR', 'RU'][q]; if (!ordersOn(S, 'PD', side).length) continue;
    if (depotsOnMap(S, side) < DEPOT_LIMIT[side]) continue;
    var owned = []; for (var a = 0; a < N; a++) if (S.areas[a].depot === side) owned.push(a);
    if (!owned.length) continue;
    var rm = yield { k: 'removeDepots', side: side, options: owned, why: 'Antes de colocar depósito (límite alcanzado)' };
    (rm || []).forEach(function (a) { if (S.areas[a] && S.areas[a].depot === side) S.areas[a].depot = null; });
  }
}
function* removeDepotsOption(S) {
  for (var q = 0; q < 2; q++) {
    var side = ['FR', 'RU'][q]; var owned = []; for (var a = 0; a < N; a++) if (S.areas[a].depot === side) owned.push(a);
    if (!owned.length) continue;
    var rm = yield { k: 'removeDepots', side: side, options: owned };
    (rm || []).forEach(function (a) { if (S.areas[a] && S.areas[a].depot === side) S.areas[a].depot = null; });
  }
}
// ---------- Atrición ----------
function modifiedSize(S, side, a, wv) {
  var us = unitsIn(S, a, side); var size = us.length;
  if (D.nodes[a].keyCity) size -= 3;
  var dv = S.areas[a].dev; if (S.ev.devMult) dv *= S.ev.devMult; if (S.turnFlags.devMult) dv *= S.turnFlags.devMult;
  size += dv; size += wv;
  // Habilidades de líder en atrición (tableros de líder): Tormasov −2 (solo si es el comandante), Murat +1 (también si no lo es)
  if (side === 'RU' && seniorLeader(S, a, 'RU') === 'tormasov') size -= 2;
  if (side === 'FR' && S.areas[a].ld.indexOf('murat') >= 0) size += 1;
  if (S.turnFlags.attMod && S.turnFlags.attMod[side]) size += S.turnFlags.attMod[side];
  return size;
}
function* doAttrition(S) {
  yield* hookBeforeAttrition(S);
  var die = rollD6(S);
  var wtxt = {}; ['FR', 'RU'].forEach(function (sd) { wtxt[sd] = weatherValue(S, sd, die); });
  yield { k: 'roll', side: 'ALL', die: 'W', face: die - 1, value: die, title: 'Dado de clima', text: 'Resultado del dado de clima (' + (S.winter ? 'invierno' : 'verano') + '): ' + die + '\nModificador: Francia ' + (wtxt.FR >= 0 ? '+' : '') + wtxt.FR + ', Rusia ' + (wtxt.RU >= 0 ? '+' : '') + wtxt.RU };
  S.turnFlags.weather = die;
  var plan = [];
  for (var q = 0; q < 2; q++) {
    var side = ['FR', 'RU'][q];
    var areas = []; for (var a = 0; a < N; a++) if (cnt(S, a, side) > 0) areas.push(a);
    for (var i = 0; i < areas.length; i++) {
      var ar = areas[i];
      if (S.turnFlags.noAttrition && S.turnFlags.noAttrition[ar] === side) continue;
      var size = modifiedSize(S, side, ar, wtxt[side]);
      var dist = supplyDist(S, side, ar); if (S.turnFlags.supplyPlus && S.turnFlags.supplyPlus[side]) dist += S.turnFlags.supplyPlus[side];
      var cell = attritionCell(size, dist);
      if (cell.loss === 0 && cell.dev === 0) continue;
      plan.push({ side: side, ar: ar, size: size, dist: dist, cell: cell });
    }
  }
  // Las pérdidas se aplican después: ambos jugadores comprueban la atrición simultáneamente en todo el mapa (reglamento, paso 13)
  for (var pi = 0; pi < plan.length; pi++) {
    var side = plan[pi].side, ar = plan[pi].ar, size = plan[pi].size, dist = plan[pi].dist, cell = plan[pi].cell;
    {
      var forage = S.areas[ar].orders.filter(function (o) { return o.type === 'FG' && o.side === side; }).length;
      var dev = cell.dev; var cur = S.areas[ar].dev;
      var canAdd = Math.min(dev, 3 - cur);
      var loss = cell.loss;
      if (canAdd < dev) loss += 1;      // no se puede aumentar la devastación completa: +1 pérdida en total
      loss = Math.max(0, loss - 2 * forage);   // cada orden de Forrajeo reduce las pérdidas por atrición en 2 (sobre el total)
      if (S.turnFlags.devMult) { /* efecto doble de devastación ya incluido en tamaño */ }
      yield { k: 'info', side: 'ALL', attr: { size: size, col: dist > 5 ? 6 : dist }, title: 'Atrición en ' + D.nodes[ar].name, text: SIDENAME[side] + ': ' + cnt(S, ar, side) + ' SP, tamaño modificado ' + size + ', distancia ' + (dist > 5 ? 'fuera de suministro' : dist) + ' → «' + cell.cell + '»' + (forage ? '\nForrajeo ×' + forage + ': −' + 2 * forage + ' pérdidas' : '') + '\nPérdidas: ' + loss + ', devastación +' + canAdd, area: ar, attrition: true, hideOther: false };
      S.areas[ar].dev = Math.min(3, cur + canAdd);
      if (loss > 0) yield* takeAttritionLoss(S, side, ar, loss);
    }
  }
}
function* takeAttritionLoss(S, side, a, L) {
  var us = unitsIn(S, a, side); if (!us.length) return;
  var fresh = us.filter(function (u) { return u.f; }), ex = us.filter(function (u) { return !u.f; });
  var cavNeeded = Math.floor(L / 3);
  var r = yield { k: 'attLoss', side: side, area: a, L: L, fresh: fresh.map(function (u) { return u.id; }), exhausted: ex.map(function (u) { return u.id; }), cavNeeded: cavNeeded };
  // r = array de acciones [{x:id} (agotar) | {e:[id,id]} (eliminar 2 agotados)]
  var acts = (r || []).slice(0, L), used = {}, done = 0, exh = [], elimN = 0;
  for (var i = 0; i < acts.length && done < L; i++) {
    var ac = acts[i];
    if (ac && ac.x !== undefined) { var u = S.units[ac.x]; if (u && u.f && u.a === a && u.side === side && !used[ac.x]) { u.f = false; used[ac.x] = 1; exh.push(u); done++; } }
    else if (ac && ac.e && ac.e.length === 2) { var u1 = S.units[ac.e[0]], u2 = S.units[ac.e[1]]; if (u1 && u2 && u1 !== u2 && !u1.f && !u2.f && u1.a === a && u2.a === a && !used[ac.e[0]] && !used[ac.e[1]]) { killUnit(S, u1.id); killUnit(S, u2.id); elimN++; done++; } }
  }
  // completar automáticamente lo que falte
  while (done < L) {
    var us2 = unitsIn(S, a, side); if (!us2.length) break;
    var f2 = us2.filter(function (u) { return u.f; }), e2 = us2.filter(function (u) { return !u.f; });
    if (f2.length) { var cand = f2.filter(function (u) { return isCav(u.t); })[0] || f2.filter(function (u) { return u.t === 'I' || u.t === 'P' || u.t === 'A'; })[0] || f2[0]; cand.f = false; exh.push(cand); done++; }
    else if (e2.length >= 2) { killUnit(S, e2[0].id); killUnit(S, e2[1].id); elimN++; done++; }
    else if (e2.length === 1) { done = L; }
    else break;
  }
  // "Al menos 1 de cada 3 (redondeo abajo) de los SP afectados debe ser caballería o cosaco, si es posible" (solo cuentan los SP frescos agotados: los agotados son un tipo aparte)
  var affected = exh.length + 2 * elimN, need = Math.floor(affected / 3);
  var have = exh.filter(function (u) { return isCav(u.t); }).length;
  if (have < need) {
    var spare = unitsIn(S, a, side).filter(function (u) { return u.f && isCav(u.t); });
    var swappable = exh.filter(function (u) { return !isCav(u.t) && !u.f && S.units[u.id]; });
    var swaps = 0;
    while (have < need && spare.length && swappable.length) { var sw = swappable.shift(), cv = spare.shift(); sw.f = true; cv.f = false; have++; swaps++; }
    if (swaps) yield { k: 'info', side: 'ALL', title: 'Atrición: caballería', text: SIDENAME[side] + ': al menos 1 de cada 3 SP afectados debe ser caballería o cosaco si es posible; se ajustan ' + swaps + ' pérdida(s) a caballería.', area: a };
  }
  yield* cleanupLeaders(S);
}
// ---------- Líneas de comunicación ----------
function* doLoC(S) {
  for (var q = 0; q < 2; q++) {
    var side = ['FR', 'RU'][q];
    var nodes = []; for (var a = 0; a < N; a++) if (S.areas[a].depot === side || D.nodes[a].supply === side) nodes.push(a);
    // alcanzables desde fuentes
    var sources = nodes.filter(function (a) { return D.nodes[a].supply === side; });
    var reach = {}; sources.forEach(function (s) { reach[s] = 1; });
    var changed = true;
    function link(x, y) {
      var dist = {}; dist[x] = 0; var qq = [x];
      while (qq.length) { var z = qq.shift(); if (z === y) return true; if (dist[z] >= 4) continue;
        ADJ[z].forEach(function (c) { if (c.track) return; if (isOffmapFor(c.to, side)) return; if (c.to !== y && cnt(S, c.to, OTHER[side]) > 0) return; if (c.to === y && cnt(S, y, OTHER[side]) > 0) return; if (dist[c.to] === undefined) { dist[c.to] = dist[z] + 1; qq.push(c.to); } }); }
      return false;
    }
    while (changed) {
      changed = false;
      nodes.forEach(function (n) { if (reach[n]) return; for (var m in reach) { if (link(n, +m)) { reach[n] = 1; changed = true; return; } } });
    }
    var removed = [];
    nodes.forEach(function (n) { if (S.areas[n].depot === side && !reach[n]) { S.areas[n].depot = null; removed.push(D.nodes[n].name); } });
    if (removed.length) yield { k: 'info', side: 'ALL', title: 'Líneas de comunicación', text: SIDENAME[side] + ' pierde depósitos sin línea de comunicación: ' + removed.join(', ') + '.' };
  }
}
// ---------- Secuencia de ejecución de un turno ----------
function* executeAll(S) {
  yield* leaderStep(S, 5);
  yield* execMoveStep(S, true);                 // 5 Marcha forzada
  yield* leaderStep(S, 6);
  yield* execPatrols(S);                        // 6
  yield* momentEvents(S, 'afterCP');
  yield* flushDiscards(S);
  yield* leaderStep(S, 7);
  yield* execMoveStep(S, false);                // 7 Marcha
  yield* flushDiscards(S);
  yield* leaderStep(S, 8);
  yield* execEvade(S);                          // 8
  yield* leaderStep(S, 9);
  yield* cleanupLeaders(S);
  yield* resolveAllBattles(S);                  // 9
  yield* flushDiscards(S);
  if (S.over) return;
  yield* leaderStep(S, 10);
  yield* execSimpleOrders(S, 'RA', doRally);    // 10
  yield* leaderStep(S, 11);
  yield* execSimpleOrders(S, 'CR', doRaid);     // 11
  yield* leaderStep(S, 12);
  yield* removeDepotsBeforePD(S);
  yield* execSimpleOrders(S, 'PD', doPlaceDepot); // 12
  yield* leaderStep(S, 13);
  yield* removeDepotsOption(S);
  yield* doAttrition(S);                        // 13
  yield* momentEvents(S, 'endAtt');
  yield* doLoC(S);                              // 14
  updateAllControl(S, false);
  yield* flushDiscards(S);
}
// ---------- Objetivos de fin de turno / fin de escenario ----------
function moscowOccupiedSupplied(S) {
  var m = area('Moscow'); var fr = unitsIn(S, m, 'FR'); if (!fr.length || cnt(S, m, 'RU') > 0) return false;
  return inSupply(S, 'FR', m);
}
function applyEndOfTurnObjectives(S) {
  var o = S.scn.objFR || [], msgs = [];
  o.forEach(function (x) {
    var key = x[0], v = x[1];
    if ((key === 'endTurnMoscowSupplied' || key === 'turnMoscowSupplied') && moscowOccupiedSupplied(S)) { shiftVP(S, 'FR', v); msgs.push('Francia ocupa Moscú con un SP en suministro: +' + v + ' PV'); }
    if (key === 'summerTurnMoscowSupplied' && !S.winter && moscowOccupiedSupplied(S)) { shiftVP(S, 'FR', v); msgs.push('Francia ocupa Moscú (verano): +' + v + ' PV'); }
    if (key === 'winterTurnMoscowSupplied' && S.winter && moscowOccupiedSupplied(S)) { shiftVP(S, 'FR', v); msgs.push('Francia ocupa Moscú (invierno): +' + v + ' PV'); }
  });
  return msgs;
}
function applyEndOfScenarioObjectives(S) {
  var msgs = [];
  (S.scn.objFR || []).forEach(function (x) {
    if (x[0] === 'endInfantryWithin2Moscow') {
      var m = area('Moscow'), ok = false;
      var dist = {}; dist[m] = 0; var q = [m];
      while (q.length) { var z = q.shift(); if (dist[z] >= 2) continue; ADJ[z].forEach(function (c) { if (dist[c.to] === undefined) { dist[c.to] = dist[z] + 1; q.push(c.to); } }); }
      for (var a in dist) { var inf = unitsIn(S, +a, 'FR').filter(function (u) { return u.f && isInf(u.t) || (!u.f && isInf(u.t)); }); if (inf.length && inSupply(S, 'FR', +a)) ok = true; }
      if (ok) { shiftVP(S, 'FR', x[1]); msgs.push('Infantería francesa en suministro a ≤2 áreas de Moscú: +' + x[1] + ' PV Francia'); }
    }
  });
  (S.scn.objRU || []).forEach(function (x) {
    if (x[0] === 'perAreaAdjFrOffmap') {
      var set = {}; D.nodes.forEach(function (n) { if (n.offmap === 'FR') ADJ[n.id].forEach(function (c) { if (D.nodes[c.to].offmap !== 'FR' && cnt(S, c.to, 'RU') > 0 && cnt(S, c.to, 'FR') === 0) set[c.to] = 1; }); });
      var n = Object.keys(set).length; if (n) { shiftVP(S, 'RU', n * x[1]); msgs.push('Rusia ocupa ' + n + ' áreas adyacentes a áreas francesas fuera de mapa: +' + n + ' PV'); }
    }
    if (x[0] === 'endNeverMoscow' && !S.flags.moscowEverFR) { shiftVP(S, 'RU', x[1]); msgs.push('Francia nunca controló Moscú: +' + x[1] + ' PV Rusia'); }
    if (x[0] === 'endCasualtiesDiv3') {
      var tot = 0; for (var t in S.frCas) tot += S.frCas[t]; var v = Math.floor(tot / 3);
      if (v) { shiftVP(S, 'RU', v); msgs.push('Bajas francesas ' + tot + ' → +' + v + ' PV Rusia'); }
    }
  });
  return msgs;
}
function isLastTurn(S) { return S.month === S.scn.last[0] && S.turn === S.scn.last[1]; }
function* game(S) {
  yield { k: 'info', side: 'ALL', title: S.scn.name, text: 'Escenario ' + S.scn.id + ': ' + S.scn.name + '.\nPV: ' + SIDENAME[S.vp.side] + ' ' + S.vp.n + ' · Iniciativa: ' + SIDENAME[S.init.side] + ' ' + S.init.n };
  yield* setupHands(S);
  var first = true;
  while (!S.over) {
    if (S.turn === 1 || (first && S.turn !== 1 && false)) {}
    if (!first && S.turn === 1) yield* resourcesPhase(S);
    first = false;
    // regla especial: preparativos logísticos en el primer turno
    if (S.turnN === undefined && (S.scn.special || []).indexOf('frLogistic') >= 0) { S.ev.firstTurnLogistics = true; }
    yield* turn(S);
    if (S.over) break;
    var msgs = applyEndOfTurnObjectives(S);
    if (msgs.length) yield { k: 'info', side: 'ALL', title: 'Objetivos de fin de turno', text: msgs.join('\n') };
    if (S.over) break;
    if (isLastTurn(S)) {
      var m2 = applyEndOfScenarioObjectives(S);
      if (m2.length) yield { k: 'info', side: 'ALL', title: 'Objetivos de fin de escenario', text: m2.join('\n') };
      S.over = true; S.winner = S.vp.n >= 1 ? S.vp.side : null;
      break;
    }
    S.turn++;
    if (S.turn > 5) { S.turn = 1; S.month++; winterCheck(S); }
  }
  yield { k: 'end', side: 'ALL', winner: S.winner, vp: S.vp, title: 'Fin de la partida', text: S.winner ? 'Gana ' + SIDENAME[S.winner] + ' con ' + S.vp.n + ' PV.' : 'Empate.' };
}
