// ===== Habilidades de líder en órdenes =====
var STEP_OF = { FM: 5, CP: 6, MA: 7, EV: 8, DF: 9, RA: 10, CR: 11, PD: 12, FG: 13 };
var LEADER_CHANGE = { napoleon: 'ANY', bagration: 'DF', barclay: 'EV', davout: 'MA', kutuzov: 'RA' };
var LEADER_PLACE = { chichagov: 'FM', schwarzenberg: 'EV' };
function ordersOnMap(S, side, t) { var n = 0; for (var a = 0; a < N; a++) S.areas[a].orders.forEach(function (o) { if (o.side === side && o.type === t) n++; }); return n; }
function blockAvailable(S, side, t) { return S.blocks[side][t] !== undefined && t !== 'DM' && ordersOnMap(S, side, t) < S.blocks[side][t]; }
function leaderAbilityOptions(S, step, l) {
  var L = S.leaders[l]; if (!L || L.a < 0) return [];
  var side = L.side, a = L.a, opts = [];
  if (S.turnFlags.noForced && false) return [];
  var ldu = S.turnFlags.ldrUsed || (S.turnFlags.ldrUsed = {});
  if (ldu[l]) return [];
  if (seniorLeader(S, a, side) !== l) return [];   // Antigüedad: solo el comandante del área usa sus habilidades
  if (LEADER_CHANGE[l]) {
    var targets = LEADER_CHANGE[l] === 'ANY' ? Object.keys(STEP_OF) : [LEADER_CHANGE[l]];
    S.areas[a].orders.forEach(function (o) {
      if (o.side !== side || o.done || o.type === 'DM' || STEP_OF[o.type] === undefined) return;
      targets.forEach(function (t) {
        if (t === o.type || !blockAvailable(S, side, t)) return;
        if (S.turnFlags.noForced && t === 'FM') return;
        if (S.turnFlags.noForage && t === 'FG' && side === 'FR') return;
        if (S.turnFlags.noPD && S.turnFlags.noPD[side] && t === 'PD') return;
        var ss = STEP_OF[o.type], ts = STEP_OF[t];
        if (ts < step || ss < step) return;            // ya resuelto
        if (ts !== step && ss !== step) return;        // sólo al inicio del paso de origen o destino
        opts.push({ kind: 'change', leader: l, area: a, id: o.id, from: o.type, to: t });
      });
    });
  }
  if (LEADER_PLACE[l]) {
    var t2 = LEADER_PLACE[l];
    if (STEP_OF[t2] === step && S.hand[side].length && blockAvailable(S, side, t2) && !(t2 === 'FM' && S.turnFlags.noForced)) opts.push({ kind: 'place', leader: l, area: a, to: t2 });
  }
  return opts;
}
function* leaderStep(S, step) {
  yield* resolveCommanders(S);
  var order = [S.init.side === 'FR' ? 'RU' : 'FR', S.init.side];
  for (var q = 0; q < 2; q++) {
    var side = order[q];
    for (var l in S.leaders) {
      if (S.leaders[l].side !== side) continue;
      var opts = leaderAbilityOptions(S, step, l); if (!opts.length) continue;
      var r = yield { k: 'leaderAbility', side: side, leader: l, step: step, options: opts, hand: S.hand[side].slice() };
      if (!r || r.index === undefined || r.index === null || !opts[r.index]) continue;
      var op = opts[r.index];
      if (op.leader === 'napoleon' && side === 'FR' && S.hand.RU.indexOf('RU7') >= 0) {
        var ri = yield { k: 'playEvents', side: 'RU', phase: 'resp:napoleon', hand: ['RU7'], opsCard: 0 };
        if (ri && ri.length) {
          S.hand.RU.splice(S.hand.RU.indexOf('RU7'), 1); S.discard.RU.push('RU7'); S.turnFlags.ldrUsed.napoleon = true;
          yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: 'Rusia juega «Indecisión»: Napoleón no puede cambiar órdenes este turno.', card: 'RU7' };
          continue;
        }
      }
      if (op.kind === 'place') {
        var c = r.discard; if (S.hand[side].indexOf(c) < 0) c = S.hand[side][0];
        S.hand[side].splice(S.hand[side].indexOf(c), 1); S.discard[side].push(c);
        S.areas[op.area].orders.push({ id: S.oidN++, side: side, type: op.to, done: false });
        yield { k: 'info', side: 'ALL', title: 'Habilidad de líder', text: D.leaders[op.leader].name + ' descarta una carta y coloca una orden ' + ORDER_NAME[op.to] + ' en ' + D.nodes[op.area].name + '.' };
      } else {
        var o = S.areas[op.area].orders.filter(function (x) { return x.id === op.id; })[0]; if (!o) continue;
        o.type = op.to;
        yield { k: 'info', side: 'ALL', title: 'Habilidad de líder', text: D.leaders[op.leader].name + ' cambia una orden ' + ORDER_NAME[op.from] + ' por ' + ORDER_NAME[op.to] + ' en ' + D.nodes[op.area].name + '.' };
      }
      S.turnFlags.ldrUsed[op.leader] = true;
    }
  }
}
// Platov: orden gratuita de Incursión cosaca o Evadir en su área cada turno
function* platovFree(S) {
  var L = S.leaders.platov; if (!L || L.a < 0) return;
  var opts = ['CR', 'EV'].filter(function (t) { return blockAvailable(S, 'RU', t); });
  if (!opts.length) return;
  var r = yield { k: 'choose2', side: 'RU', why: 'Platov: orden gratuita en su área (' + D.nodes[L.a].name + '). ¿Incursión cosaca o Evadir?', options: opts };
  var t = opts.indexOf(r) >= 0 ? r : opts[0];
  S.areas[L.a].orders.push({ id: S.oidN++, side: 'RU', type: t, done: false });
  yield { k: 'info', side: 'ALL', title: 'Platov', text: 'Platov recibe una orden gratuita de ' + ORDER_NAME[t] + ' en ' + D.nodes[L.a].name + '.' };
}

// Mando por empate de estrellas: el jugador elige cuál es el comandante; solo cambia si uno sale del área y vuelve (reglamento, "Seniority")
function* resolveCommanders(S) {
  for (var a = 0; a < N; a++) {
    var A = S.areas[a];
    ['FR', 'RU'].forEach(function (sd) { if (A.cmd && A.cmd[sd] && A.ld.indexOf(A.cmd[sd]) < 0) delete A.cmd[sd]; });
  }
  for (var a2 = 0; a2 < N; a2++) {
    for (var q = 0; q < 2; q++) {
      var sd2 = ['FR', 'RU'][q], A2 = S.areas[a2];
      var ls = A2.ld.filter(function (l) { return S.leaders[l].side === sd2; }); if (ls.length < 2) continue;
      var mx = Math.max.apply(null, ls.map(function (l) { return D.leaders[l].stars; }));
      var tied = ls.filter(function (l) { return D.leaders[l].stars === mx; }); if (tied.length < 2) continue;
      if (A2.cmd && A2.cmd[sd2] && tied.indexOf(A2.cmd[sd2]) >= 0) continue;
      var r = yield { k: 'choose2', side: sd2, why: 'Empate de antigüedad en ' + D.nodes[a2].name + ': elige el comandante del área (solo él usa sus habilidades)', options: tied, leaders: true, area: a2 };
      A2.cmd = A2.cmd || {}; A2.cmd[sd2] = tied.indexOf(r) >= 0 ? r : tied[0];
      yield { k: 'info', side: 'ALL', title: 'Comandante del área', text: SIDENAME[sd2] + ' designa a ' + D.leaders[A2.cmd[sd2]].name + ' comandante en ' + D.nodes[a2].name + '.', area: a2 };
    }
  }
}
