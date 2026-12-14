// ===== Ejecución de órdenes: marcha, patrullas, evadir =====
function ordersOn(S, type, side) {
  var out = [];
  for (var a = 0; a < N; a++) S.areas[a].orders.forEach(function (o) { if (o.type === type && !o.done && (!side || o.side === side)) out.push({ o: o, a: a }); });
  return out;
}
function removeOrder(S, a, o) { var l = S.areas[a].orders; var i = l.indexOf(o); if (i >= 0) l.splice(i, 1); }
function leaderSpeed(forced) { return forced ? 3 : 2; }
function unitSpeed(S, u, forced, order) {
  var base;
  if (u.t === 'C' || u.t === 'K') base = forced ? 3 : 2; else base = forced ? 2 : 1;
  if (!u.f && (u.t === 'C' || u.t === 'K')) base = forced ? 2 : 1;   // agotados: como infantería (de todos los tipos)
  if (!forced && S.turnFlags.fastMarch && S.turnFlags.fastMarch[u.side]) base = Math.max(base, 2);
  return base;
}
function forceSpeed(S, units, forced) {
  var sp = 99; units.forEach(function (u) { sp = Math.min(sp, unitSpeed(S, u, forced)); });
  if (S.turnFlags.maxMove1) sp = Math.min(sp, 1);
  if (S.turnFlags.maxMove1Side && S.turnFlags.maxMove1Side[units[0] && units[0].side]) sp = Math.min(sp, 1);
  return sp;
}
// Valida un movimiento. act = {units:[ids], leaders:[ids], path:[areas ...]}  (sin incluir el área de origen)
function checkMove(S, side, a0, act, forced) {
  if (!act || !act.units || !act.units.length || !act.path || !act.path.length) return { ok: false, why: 'sin fuerza o sin ruta' };
  var units = [];
  for (var i = 0; i < act.units.length; i++) {
    var u = S.units[act.units[i]]; if (!u || u.side !== side || u.a !== a0 || u.mv) return { ok: false, why: 'unidad no válida' };
    if (units.indexOf(u) >= 0) return { ok: false, why: 'duplicada' };
    units.push(u);
  }
  var lds = act.leaders || [];
  for (var j = 0; j < lds.length; j++) { var L = S.leaders[lds[j]]; if (!L || L.side !== side || L.a !== a0) return { ok: false, why: 'líder no válido' }; if (S.leaders[lds[j]].mv) return { ok: false, why: 'líder ya movido' }; }
  if (!lds.length && units.length > 4) return { ok: false, why: 'más de 4 SP sin líder' };
  // Platov solo puede mandar Caballería y Cosacos: los demás SP de la fuerza cuentan como «sin líder» (máx. 4)
  if (lds.length && lds.every(function (l) { return l === 'platov'; }) && units.filter(function (u) { return u.t !== 'C' && u.t !== 'K'; }).length > 4) return { ok: false, why: 'Platov solo manda Caballería y Cosacos: máx. 4 SP de otro tipo' };
  // Alejandro DEBE, si es posible, apilarse y moverse con otro líder
  if (lds.indexOf('alexander') >= 0 && lds.length === 1 && S.areas[a0].ld.some(function (l) { return l !== 'alexander' && S.leaders[l].side === side && !S.leaders[l].mv; })) return { ok: false, why: 'Alejandro debe moverse con otro líder si es posible' };
  // fijación: los SP enemigos en el área fijan tantos SP míos como su número
  var enemyHere = cnt(S, a0, OTHER[side]);
  var unmoved = unitsIn(S, a0, side).filter(function (u) { return !u.mv; }).length;
  var totalHere = cnt(S, a0, side);
  var movable = Math.max(0, totalHere - enemyHere);
  var movedAlready = totalHere - unmoved;   // ya movidos cuentan como "libres" de fijación? (no están en el área)
  if (enemyHere > 0 && units.length > Math.max(0, totalHere - enemyHere)) return { ok: false, why: 'SP fijados por el enemigo' };
  var sp = forceSpeed(S, units, forced);
  if (act.path.length > sp) return { ok: false, why: 'ruta demasiado larga (' + sp + ')' };
  var cur = a0;
  for (var k = 0; k < act.path.length; k++) {
    var nx = act.path[k]; var c = conn(cur, nx);
    if (!c) return { ok: false, why: 'sin conexión' };
    if (isOffmapFor(nx, side)) return { ok: false, why: 'área fuera de mapa enemiga' };
    if (k === 0 && enemyHere > 0) { var used = S.areas[a0].ent && S.areas[a0].ent[OTHER[side]]; if (used && used.indexOf(nx) >= 0) return { ok: false, why: 'conexión usada por el enemigo' }; }
    if (hasEnemy(S, nx, side) && k < act.path.length - 1) return { ok: false, why: 'debe detenerse al entrar en área enemiga' };
    var tf = S.turnFlags;
    // Marcha desordenada (RU48): las fuerzas FR deben detenerse inmediatamente tras entrar/salir del área designada
    if (side === 'FR' && tf.disorderly != null && k < act.path.length - 1 && (nx === tf.disorderly || cur === tf.disorderly)) return { ok: false, why: 'Marcha desordenada: debe detenerse al entrar/salir del área designada' };
    // Persecución letárgica (FR53): las fuerzas rusas del área designada no pueden entrar en áreas con líder FR
    if (side === 'RU' && tf.lethargic != null && a0 === tf.lethargic && leadersIn(S, nx, 'FR').length) return { ok: false, why: 'Persecución letárgica: no puede entrar en un área con líder FR' };
    cur = nx;
  }
  // Disputas e intrigas (FR8): los líderes rusos del área designada solo pueden mover si terminan en un área ocupada por FR
  if (side === 'RU' && S.turnFlags.infight != null && a0 === S.turnFlags.infight && lds.length && !hasEnemy(S, cur, side)) return { ok: false, why: 'Disputas e intrigas: el líder debe terminar en un área ocupada por FR' };
  // Maniobras evasivas (RU4): las Marchas forzadas rusas no pueden acabar en, ni adyacentes a, áreas ocupadas por el enemigo
  if (side === 'RU' && S.turnFlags.evasive && forced && (hasEnemy(S, cur, side) || ADJ[cur].some(function (c) { return hasEnemy(S, c.to, side); }))) return { ok: false, why: 'Maniobras evasivas: no puede acabar en/junto a un área enemiga' };
  // La retirada de Bagration (RU6): todas las fuerzas acaban en la misma Ciudad Clave o Depósito ocupado por rusos
  var b6 = S.turnFlags.bag6;
  if (b6 && side === 'RU' && forced) {
    if (b6.dest == null) {
      if (lds.indexOf('bagration') < 0) return { ok: false, why: 'RU6: la fuerza debe incluir a Bagration' };
      if (cur === a0 || !(D.nodes[cur].keyCity || S.areas[cur].depot === 'RU') || cnt(S, cur, 'RU') === 0) return { ok: false, why: 'RU6: debe acabar en Ciudad Clave o Depósito ocupado por rusos' };
    } else if (cur !== b6.dest) return { ok: false, why: 'RU6: debe acabar en el mismo lugar que Bagration' };
  }
  return { ok: true, units: units, dest: cur, speed: sp };
}
function applyMove(S, side, a0, act, chk, forced) {
  var dest = chk.dest, last = act.path[act.path.length - 1], prev = act.path.length > 1 ? act.path[act.path.length - 2] : a0;
  var c = conn(prev, last);
  var ar = S.areas[dest]; ar.ent = ar.ent || {}; ar.ent[side] = ar.ent[side] || [];
  if (ar.ent[side].indexOf(prev) < 0) ar.ent[side].push(prev);
  var enemyThere = hasEnemy(S, dest, side);
  chk.units.forEach(function (u) {
    moveUnit(S, u.id, dest); u.mv = 1; if (forced) u.xf = 1; u.viaBridge = (c && c.bridge) ? 1 : 0; u.entFrom = prev; u.attacker = enemyThere ? 1 : 0;
  });
  (act.leaders || []).forEach(function (l) { var L = S.leaders[l]; var ld = S.areas[a0].ld; ld.splice(ld.indexOf(l), 1); L.a = dest; L.mv = 1; S.areas[dest].ld.push(l); });
  if (!enemyThere) { ar.sole = side; } else { if (!ar.sole) ar.sole = OTHER[side]; }
  if (enemyThere) ar.battle = true;
  // salida del área: si queda con enemigos y sin mis SP, líderes y depósitos...
  updateControl(S, dest);
  updateControl(S, a0);
  // líderes sin SP aliados en el área de origen se eliminan al final (se comprueba en cleanup)
}
function findAnyMove(S, side, a0, avail, forced, enemyHere) {
  var total = cnt(S, a0, side);
  if (enemyHere > 0 && total - enemyHere <= 0) return null;
  for (var i = 0; i < avail.length; i++) {
    var u = avail[i], sp = forceSpeed(S, [u], forced);
    var routes = []; try { routes = reachable(S, side, a0, sp, forced, [u]); } catch (e) { }
    for (var j = 0; j < routes.length; j++) { var act = { units: [u.id], leaders: [], path: routes[j] }; if (checkMove(S, side, a0, act, forced).ok) return act; }
  }
  return null;
}
function* execMarchOrder(S, side, ord, a0, forced) {
  var avail = unitsIn(S, a0, side).filter(function (u) { return !u.mv; });
  if (!avail.length) return false;
  var enemyHere = cnt(S, a0, OTHER[side]);
  if (enemyHere > 0) {
    yield { k: 'info', side: 'ALL', title: 'Fijación', text: sideTag(side) + ' ordena ' + (forced ? 'marcha forzada' : 'marcha') + ' desde ' + D.nodes[a0].name + ': tiene ' + cnt(S, a0, side) + ' SP en el área. Los ' + enemyHere + ' SP enemigos fijan a otros tantos.', area: a0 };
  }
  var fastOn = false;
  if (!forced && side === 'FR') {
    var fm = S.hand.FR.filter(function (id) { return id === 'FR9' || id === 'FR10'; });
    if (fm.length) {
      var rf = yield { k: 'playEvents', side: 'FR', phase: 'march', hand: fm, opsCard: 0 };
      if (rf && rf.length && fm.indexOf(rf[0]) >= 0) {
        var fid = rf[0]; S.hand.FR.splice(S.hand.FR.indexOf(fid), 1); S.removed.FR.push(fid);
        yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: 'Francia juega «Marcha rápida»: las fuerzas de esta orden tienen movimiento 2, pero 1 SP fresco de la fuerza queda agotado.', card: fid };
        S.turnFlags.fastMarch = S.turnFlags.fastMarch || {}; S.turnFlags.fastMarch.FR = true; fastOn = true;
      }
    }
  }
  var bag6on = false;
  if (forced && side === 'RU' && S.hand.RU.indexOf('RU6') >= 0 && S.leaders.bagration && S.leaders.bagration.a === a0 && !S.leaders.bagration.mv && !(S.turnFlags.noCardsRU)) {
    S.turnFlags.bag6 = { dest: null };
    var poss = avail.some(function (u) { var rs = []; try { rs = reachable(S, 'RU', a0, forceSpeed(S, [u], true), true, [u]); } catch (e) { } return rs.some(function (pt) { return checkMove(S, 'RU', a0, { units: [u.id], leaders: ['bagration'], path: pt }, true).ok; }); });
    S.turnFlags.bag6 = null;
    if (poss) {
      var r6 = yield { k: 'playEvents', side: 'RU', phase: 'march', hand: ['RU6'], opsCard: 0 };
      if (r6 && r6.length && r6.indexOf('RU6') >= 0) {
        S.hand.RU.splice(S.hand.RU.indexOf('RU6'), 1); S.removed.RU.push('RU6');
        yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: 'Rusia juega «La retirada de Bagration»: la fuerza de Bagration debe acabar en una Ciudad Clave o Depósito ocupado por rusos; las fuerzas rusas de áreas adyacentes pueden unirse acabando allí.', card: 'RU6' };
        S.turnFlags.bag6 = { dest: null }; bag6on = true;
      }
    }
  }
  var req = { k: 'moveForce', side: side, area: a0, forced: forced, order: ord.id, avail: avail.map(function (u) { return u.id; }), enemyHere: enemyHere };
  // "Una orden DEBE ser ejecutada por al menos 1 SP si es posible": si existe algún movimiento legal, no se puede renunciar a la orden
  var fb = findAnyMove(S, side, a0, avail, forced, enemyHere);
  req.must = !!fb;
  var act = yield req, chk = checkMove(S, side, a0, act, forced);
  for (var tries = 0; fb && !chk.ok && tries < 2; tries++) { act = yield req; chk = checkMove(S, side, a0, act, forced); }
  if (fb && !chk.ok) { act = fb; chk = checkMove(S, side, a0, act, forced); }
  if (fastOn) { S.turnFlags.fastMarch.FR = false; }
  if (!chk.ok) {
    if (bag6on) S.turnFlags.bag6 = null;
    // la orden debe cumplirse si es posible: si el jugador no eligió un movimiento válido, no se mueve (se pierde la orden salvo que no haya movimiento posible)
    return false;
  }
  yield* fastMarchHook(S, side, 'moveStart', { units: chk.units, forced: forced });
  applyMove(S, side, a0, act, chk, forced);
  if (bag6on) {
    S.turnFlags.bag6 = { dest: chk.dest };
    var adjs = ADJ[a0].map(function (c) { return c.to; }).filter(function (x, i, arr) { return arr.indexOf(x) === i && x !== chk.dest; });
    for (var ai6 = 0; ai6 < adjs.length; ai6++) {
      var ja = adjs[ai6], jav = unitsIn(S, ja, 'RU').filter(function (u) { return !u.mv; });
      if (!jav.length) continue;
      var jenemy = cnt(S, ja, 'FR');
      var jreq = { k: 'moveForce', side: 'RU', area: ja, forced: true, order: ord.id, avail: jav.map(function (u) { return u.id; }), enemyHere: jenemy, must: false, join: 'RU6' };
      var jact = yield jreq, jchk = checkMove(S, 'RU', ja, jact, true);
      if (jchk.ok) { yield* fastMarchHook(S, 'RU', 'moveStart', { units: jchk.units, forced: true }); applyMove(S, 'RU', ja, jact, jchk, true); }
    }
    S.turnFlags.bag6 = null;
  }
  if (fastOn) yield* exhaustPick(S, 'FR', chk.units, 'Marcha rápida: elige el SP fresco de la fuerza que queda agotado');
  yield* afterMoveEvents(S, side, chk, act, forced, a0);
  if (!forced && side === 'FR' && S.hand.FR.indexOf('FR37') >= 0 && chk.units.some(function (u) { return !u.f && isInf(u.t); })) {
    var r37 = yield { k: 'playEvents', side: 'FR', phase: 'marchAfter', hand: ['FR37'], opsCard: 0 };
    if (r37 && r37.length) {
      S.hand.FR.splice(S.hand.FR.indexOf('FR37'), 1); S.removed.FR.push('FR37');
      yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: 'Francia juega «Poniatowski\'s V Corps»: reagrupa 2 SP de infantería agotados de la fuerza que se mueve.', card: 'FR37' };
      yield* rallyPick(S, 'FR', chk.units.filter(function (u) { return isInf(u.t); }), 2, 'Poniatowski: elige el SP de infantería agotado a reagrupar');
    }
  }
  return true;
}
function* execMoveStep(S, forced) {
  var type = forced ? 'FM' : 'MA';
  var todo = ordersOn(S, type);
  if (!todo.length) return;
  var fs = yield* chooseFirstSide(S, type), first = fs.first;
  var turnOrder = [first, OTHER[first]];
  var rounds = 0;
  while (true) {
    var any = false;
    for (var q = 0; q < 2; q++) {
      var side = turnOrder[q];
      var mine = ordersOn(S, type, side);
      if (!mine.length) continue;
      any = true;
      var pick = yield { k: 'chooseOrder', side: side, type: type, options: mine.map(function (x) { return { id: x.o.id, area: x.a }; }) };
      var sel = mine.filter(function (x) { return pick && x.o.id === pick.id; })[0] || mine[0];
      sel.o.done = true; if (fs.allFirst === side) q--;
      var ok = yield* execMarchOrder(S, side, sel.o, sel.a, forced);
      if (S.over) return;
      if (!ok) { /* orden sin efecto */ }
    }
    if (!any) break;
  }
  S.turnFlags.resolved[type] = true;
}

// ---------- Patrullas de caballería ----------
function* execPatrols(S) {
  var todo = ordersOn(S, 'CP'); if (!todo.length) return;
  var fs = yield* chooseFirstSide(S, 'CP'), first = fs.first;
  todo = ordersOn(S, 'CP');
  var turnOrder = [first, OTHER[first]];
  while (true) {
    var any = false;
    for (var q = 0; q < 2; q++) {
      var side = turnOrder[q]; var mine = ordersOn(S, 'CP', side); if (!mine.length) continue; any = true;
      var pick = yield { k: 'chooseOrder', side: side, type: 'CP', options: mine.map(function (x) { return { id: x.o.id, area: x.a }; }) };
      var sel = mine.filter(function (x) { return pick && x.o.id === pick.id; })[0] || mine[0];
      sel.o.done = true; if (fs.allFirst === side) q--;
      var cav = unitsIn(S, sel.a, side).filter(function (u) { return u.f && isCav(u.t); });
      if (!cav.length) continue;
      var targets = [sel.a]; ADJ[sel.a].forEach(function (c) { if (!isOffmapFor(c.to, side)) targets.push(c.to); });
      var tgt = yield { k: 'patrolTarget', side: side, area: sel.a, options: targets };
      if (targets.indexOf(tgt) < 0) tgt = targets[0];
      var enemy = OTHER[side];
      var info = unitsIn(S, tgt, enemy).map(function (u) { return { t: u.t, f: u.f }; });
      var ords = S.areas[tgt].orders.filter(function (o) { return o.side === enemy; }).map(function (o) { return o.type; });
      var lds = leadersIn(S, tgt, enemy);
      yield { k: 'patrolReveal', side: side, enemy: enemy, area: tgt, units: info, orders: ords, leaders: lds, cav: cav[0].t, title: 'Patrulla de caballería', text: sideTag(side) + ' ejecuta Patrullas desde ' + D.nodes[sel.a].name + ' (revela 1 ' + TYPENAME[cav[0].t] + ' fresca). Examina ' + D.nodes[tgt].name + '.' };
      yield* afterPatrolEvents(S, side);
    }
    if (!any) break;
  }
}

// ---------- Evadir ----------
function evadeCandidates(S, side, a, force) {
  var dist = depotConnDist(S, side, a, a);
  var best = Infinity, out = [];
  var ent = S.areas[a].ent && S.areas[a].ent[OTHER[side]] || [];
  ADJ[a].forEach(function (c) {
    if (isOffmapFor(c.to, side)) return;
    if (hasEnemy(S, c.to, side)) return;
    if (ent.indexOf(c.to) >= 0) return;
    var d = dist[c.to] === undefined ? 999 : dist[c.to];
    if (d < best) { best = d; out = [c.to]; } else if (d === best) out.push(c.to);
  });
  return out;
}
function* execEvade(S) {
  var todo = ordersOn(S, 'EV'); if (!todo.length) return;
  var fs = yield* chooseFirstSide(S, 'EV'), first = fs.first;
  var turnOrder = [first, OTHER[first]];
  while (true) {
    var any = false;
    for (var q = 0; q < 2; q++) {
      var side = turnOrder[q]; var mine = ordersOn(S, 'EV', side); if (!mine.length) continue; any = true;
      var pick = yield { k: 'chooseOrder', side: side, type: 'EV', options: mine.map(function (x) { return { id: x.o.id, area: x.a }; }) };
      var sel = mine.filter(function (x) { return pick && x.o.id === pick.id; })[0] || mine[0];
      sel.o.done = true; if (fs.allFirst === side) q--;
      yield* doEvade(S, side, sel.o, sel.a);
      if (S.over) return;
    }
    if (!any) break;
  }
}
function* doEvade(S, side, ord, a) {
  var enemy = OTHER[side];
  if (cnt(S, a, enemy) === 0) return;         // sin SP enemigos: se ignora
  var mine = unitsIn(S, a, side).filter(function (u) { return !u.evaded; });
  if (!mine.length) return;
  S.turnFlags.tough1 = null;
  yield* hookEvadeCard(S, side, a);           // FR7 Desenganche fallido puede cancelar
  if (S.turnFlags.evadeCancelled && S.turnFlags.evadeCancelled[a]) return;
  var cands = evadeCandidates(S, side, a);
  if (!cands.length) { yield { k: 'info', side: 'ALL', title: 'Evadir sin efecto', text: 'No hay conexión válida para evadir desde ' + D.nodes[a].name + '. La orden de evadir no tiene efecto.', area: a }; return; }
  var act = yield { k: 'evadeForce', side: side, area: a, options: cands, avail: mine.map(function (u) { return u.id; }) };
  var units = (act && act.units || []).map(function (id) { return S.units[id]; }).filter(function (u) { return u && u.side === side && u.a === a; });
  var lds = (act && act.leaders || []).filter(function (l) { return S.leaders[l] && S.leaders[l].a === a && S.leaders[l].side === side; });
  if (!units.length) units = mine.slice(0, Math.min(4, mine.length));
  if (!lds.length && units.length > 4) units = units.slice(0, 4);
  var dest = act && cands.indexOf(act.dest) >= 0 ? act.dest : cands[0];
  var leftBehind = unitsIn(S, a, side).length - units.length;
  var chk = { exhausted: false };
  if (leftBehind === 0) {
    var my = 0; units.forEach(function (u) { if (u.f) { if (u.t === 'C') my += 1; else if (u.t === 'K') my += 2; } });
    var en = 0; unitsIn(S, a, enemy).forEach(function (u) { if (u.f) { if (u.t === 'C') en += 1; else if (u.t === 'K') en += 2; } });
    var tough = (S.turnFlags.noEvadeExhaust && S.turnFlags.noEvadeExhaust[side]) || (S.turnFlags.tough1 && S.turnFlags.tough1.side === side && S.turnFlags.tough1.area === a);
    yield { k: 'info', side: 'ALL', title: 'Evadir — comparación de caballería', text: sideTag(side) + ' evade desde ' + D.nodes[a].name + ' sin dejar retaguardia.\nTotal del evasor (Caballería×1 + Cosacos×2): ' + my + '\nTotal del atacante: ' + en + '\n' + (en >= my && !tough ? '→ Ataque ≥ evasor: 1 SP del que evade queda agotado.' : '→ No hay agotamiento.'), area: a };
    if (en >= my && !tough && units.length) {
      var freshU = units.filter(function (u) { return u.f; });
      if (freshU.length) { var pk = yield { k: 'chooseUnit', side: side, why: 'agotar por evadir', options: freshU.map(function (u) { return u.id; }) }; var uu = S.units[pk] && S.units[pk].f && S.units[pk].a === a ? S.units[pk] : freshU[0]; uu.f = false; }
    }
    var fr49 = S.turnFlags.tough1 && S.turnFlags.tough1.side === side && S.turnFlags.tough1.area === a;
    if (fr49) { var ef = unitsIn(S, a, enemy).filter(function (u) { return u.f; }); if (ef.length) { var pk2 = yield { k: 'chooseUnit', side: enemy, why: 'agotar (Retaguardia tenaz)', options: ef.map(function (u) { return u.id; }) }; var u2 = S.units[pk2] && S.units[pk2].f ? S.units[pk2] : ef[0]; u2.f = false; } }
    // si ahora todos agotados y enemigo con fresco -> eliminados
    if (!units.some(function (u) { return u.f; }) && unitsIn(S, a, enemy).some(function (u) { return u.f; })) {
      var elim = units.length; units.forEach(function (u) { killUnit(S, u.id); });
      lds.forEach(function (l) { eliminateLeader(S, l, enemy, a); });
      yield { k: 'info', side: 'ALL', title: 'Evasores eliminados', text: 'Todos los SP evasores quedaron agotados ante SP enemigos frescos: son eliminados.', area: a };
      if (elim) shiftVP(S, enemy, vpShiftFor(elim));
      units = [];
    }
  }
  if (units.length) {
    units.forEach(function (u) { moveUnit(S, u.id, dest); u.evaded = 1; });
    lds.forEach(function (l) { var ld = S.areas[a].ld; ld.splice(ld.indexOf(l), 1); S.leaders[l].a = dest; S.areas[dest].ld.push(l); });
    updateControl(S, dest);
    if (S.turnFlags.hmr && side === 'RU' && S.turnFlags.hmr.area === a) shiftVP(S, 'FR', 1);   // FR4: fuerza rusa que sale del área designada mediante Evadir
  }
  S.turnFlags.tough1 = null;
  updateControl(S, a);
  S.areas[a].dev = Math.min(3, S.areas[a].dev + 1);
  yield* cleanupLeaders(S);
}
function eliminateLeader(S, l, byWhom, a) {
  var L = S.leaders[l]; if (!L || L.a < 0) return;
  var ld = S.areas[L.a].ld; var i = ld.indexOf(l); if (i >= 0) ld.splice(i, 1);
  L.a = -2; L.elim = true;   // eliminado (no «retirado del juego» por carta ni fuera de escenario)
  shiftVP(S, OTHER[L.side], D.leaders[l].vp > 0 ? D.leaders[l].vp : 0);
  logmsg(S, 'Líder eliminado: ' + D.leaders[l].name);
}
function* cleanupLeaders(S) {
  // líderes en áreas sin SP aliados se eliminan (si hay SP enemigos... "en un área con SP enemigos y sin SP aliados"); regla: eliminados si están en un área sin SP aliados
  for (var l in S.leaders) {
    var L = S.leaders[l]; if (L.a < 0) continue;
    if (cnt(S, L.a, L.side) === 0) { eliminateLeader(S, l, OTHER[L.side], L.a); }
  }
}
