// ===== Resolución de batallas =====
function battlesPending(S) { var l = []; for (var a = 0; a < N; a++) if (cnt(S, a, 'FR') > 0 && cnt(S, a, 'RU') > 0) l.push(a); return l; }
function battleSize(S, a) { return { ld: leadersIn(S, a).length, sp: cnt(S, a, 'FR') + cnt(S, a, 'RU') }; }
function defenderOf(S, a) {
  var ar = S.areas[a];
  if (ar.sole && cnt(S, a, ar.sole) > 0) return ar.sole;
  // respaldo: el bando que no tiene unidades marcadas como atacantes
  var fa = unitsIn(S, a, 'FR').filter(function (u) { return u.attacker; }).length, ra = unitsIn(S, a, 'RU').filter(function (u) { return u.attacker; }).length;
  if (fa && !ra) return 'RU'; if (ra && !fa) return 'FR';
  return OTHER[S.init.side];
}
function typeMult(S, ctx, side, u) {
  var tm = (ctx.typeMult && ctx.typeMult[side]) || {};
  var def = { G: 1.5, K: 0 };
  var m = tm[u.t] !== undefined ? tm[u.t] : (def[u.t] !== undefined ? def[u.t] : 1);
  return m;
}
function unitCV(S, ctx, u) {
  var side = u.side, m;
  if (!u.f) {
    var ex = ctx.exhMult && ctx.exhMult[side];
    if (ex && ex.left > 0 && !u.exUsed) { u.exUsed = 1; ex.left--; m = 1; } else return 0;
  } else m = typeMult(S, ctx, side, u);
  if (ctx.zeroPred && ctx.zeroPred[side] && ctx.zeroPred[side](u)) return 0;
  if (u.t === 'C' && D.nodes[ctx.a].fortress) m *= 0.5;
  if (ctx.halfPred && ctx.halfPred[side]) m *= ctx.halfPred[side](u);
  if (u.xf && !(S.turnFlags.fm1 && S.turnFlags.fm1[u.side])) m *= 0.5;
  if (u.side === ctx.att && u.viaBridge && u.attacker && !(ctx.ignoreRiver && ctx.ignoreRiver[ctx.att])) m *= 0.5;
  if (ctx.fmAll && ctx.fmAll[side] && !u.xf) m *= 0.5;
  if (S.turnFlags.fmAllFR && u.side === 'FR' && u.mv && !u.xf) m *= 0.5;   // Clima gélido: las fuerzas FR que se mueven combaten como bajo Forced March
  if (ctx.zeroConn && ctx.zeroConn[side] && u.attacker && u.entFrom === ctx.zeroConn[side]) return 0;
  return m;
}
function sideCV(S, ctx, side) {
  var list = unitsIn(S, ctx.a, side), parts = [];
  list.forEach(function (u) { u.exUsed = 0; });
  if (ctx.exhMult && ctx.exhMult[side]) ctx.exhMult[side].left = ctx.exhMult[side].n;
  list.forEach(function (u) { parts.push({ u: u, v: unitCV(S, ctx, u) }); });
  // multiplicadores "hasta N SP" de cartas: se aplican a los mejores candidatos
  (ctx.extraMul && ctx.extraMul[side] || []).forEach(function (e) {
    var cand = parts.filter(function (p) { return e.pred(p.u) && !(p.used && p.used[e.id]) && p.v > 0; }).sort(function (x, y) { return y.v - x.v; }).slice(0, e.n);
    cand.forEach(function (p) { p.v *= e.f; p.used = p.used || {}; p.used[e.id] = 1; });
  });
  var total = 0; parts.forEach(function (p) { total += p.v; });
  return { total: total, parts: parts };
}
function battleMaxCards(S, a, side) {
  var l = seniorLeader(S, a, side); if (!l) return 1;
  var b = D.leaders[l].battle; return (b && b.maxCards) || 1;
}
// Recuperación de 1 SP agotado por carta de batalla: elige el jugador entre los SP agotados de su fuerza
function* cardRally(S, side, ids, why) {
  var ex = ids.map(function (id) { return S.units[id]; }).filter(function (u) { return u && u.a >= 0 && !u.f; });
  if (!ex.length) return;
  var ar = ex[0].a; ex = ex.filter(function (u) { return u.a === ar; });
  var r = yield { k: 'rally', side: side, area: ar, options: ex.map(function (u) { return u.id; }), two: false, infOptions: [], why: why };
  var pick = (r || []).filter(function (id) { return ex.some(function (u) { return u.id === id; }); })[0];
  if (pick === undefined) pick = ex[0].id;
  S.units[pick].f = true;
  yield { k: 'info', side: 'ALL', title: 'Recuperación (carta)', text: SIDENAME[side] + ' recupera 1 SP agotado (' + why + ').', area: ar };
}
function* resolveBattle(S, a) {
  var def = defenderOf(S, a), att = OTHER[def];
  var node = D.nodes[a], fort = node.fortress;
  var ctx = { S: S, a: a, att: att, def: def, cards: { FR: [], RU: [] }, cancelled: {}, lossInc: { FR: 0, RU: 0 }, cvAdd: { FR: 0, RU: 0 }, unitOverride: { FR: {}, RU: {} }, noPursuit: false, forceLoser: null, draw: false, retreatAny: {}, flags: {}, extraElim: { FR: 0, RU: 0 } };
  S.stats.battles++;
  var info = function (side) { return unitsIn(S, a, side).map(function (u) { return u.id; }); };
  yield { k: 'info', side: 'ALL', title: 'Batalla en ' + node.name, text: 'Atacante: ' + SIDENAME[att] + ' (' + cnt(S, a, att) + ' SP)\nDefensor: ' + SIDENAME[def] + ' (' + cnt(S, a, def) + ' SP)' + (fort ? '\nÁrea fortaleza.' : ''), area: a, battle: true };
  // Orden DEFEND (máx 1 por área, bando defensor, solo si hay SP defensores)
  var defOrd = S.areas[a].orders.filter(function (o) { return o.type === 'DF' && o.side === def; });
  ctx.defend = defOrd.length > 0 ? 1 : 0;
  if (ctx.defend) {
    var hasInf = unitsIn(S, a, def).some(function (u) { return isInf(u.t) || u.t === 'G'; });   // Defend: «infantry/Imperial Guard» sin exigir frescos (solo la fortaleza pide «fresh»)
    ctx.defendEff = hasInf ? 1 : 0;
    yield { k: 'info', side: 'ALL', title: 'Orden Defender', text: SIDENAME[def] + ' tiene una orden DEFENDER en ' + node.name + (hasInf ? ': sus pérdidas se reducen en 1 (infantería/Guardia presente).' : ': sin infantería/Guardia fresca, no tiene efecto.') };
  }
  // 1. Eventos de batalla
  var chosen = {};
  var order = [att, def];
  for (var i = 0; i < 2; i++) {
    var side = order[i];
    var maxc = battleMaxCards(S, a, side);
    var opts = S.hand[side].filter(function (id) { return hasIcon(id, 'B') && battleCardUsable(S, ctx, side, id); });
    var pick = opts.length || true ? yield { k: 'battleCards', side: side, max: maxc, options: opts, area: a, attacker: att, defender: def } : [];
    pick = (pick || []).filter(function (id) { return id === 0 || opts.indexOf(id) >= 0; });
    var seen = {}; pick = pick.filter(function (id) { if (id === 0) return true; if (seen[id]) return false; seen[id] = 1; return true; }).slice(0, maxc);
    chosen[side] = pick;
  }
  ['FR', 'RU'].forEach(function (sd) {
    ctx.cards[sd] = chosen[sd].filter(function (id) { return id !== 0; });
    ctx.cards[sd].forEach(function (id) { S.hand[sd].splice(S.hand[sd].indexOf(id), 1); });
  });
  ctx.playedAny = { FR: chosen.FR.length > 0, RU: chosen.RU.length > 0 };
  var txt = ['FR', 'RU'].map(function (sd) { return SIDENAME[sd] + ': ' + (chosen[sd].length ? chosen[sd].map(function (id) { return id === 0 ? 'Dummy' : '«' + cardInfo(id).name + '»'; }).join(', ') : 'ninguna'); }).join('\n');
  yield { k: 'info', side: 'ALL', title: 'Eventos de batalla revelados', text: txt, cards: ctx.cards };
  // un lado sin SP frescos: eliminado sin más
  var freshCount = function (sd) { return unitsIn(S, a, sd).filter(function (u) { return u.f; }).length; };
  var skipTo6 = null;
  if (freshCount(att) === 0 || freshCount(def) === 0) {
    skipTo6 = freshCount(att) === 0 && freshCount(def) === 0 ? null : (freshCount(att) === 0 ? att : def);
  }
  var res = { elim: { FR: 0, RU: 0 }, losses: { FR: 0, RU: 0 }, inflicted: { FR: 0, RU: 0 } };
  var winner = null, loser = null, draw = false;
  yield* applyBattleCards(S, ctx);   // efectos de cartas de evento (antes del CV)
  if (ctx.cardElim) { res.elim.FR += ctx.cardElim.FR || 0; res.elim.RU += ctx.cardElim.RU || 0; }
  if (skipTo6) {
    loser = skipTo6; winner = OTHER[loser];
    var gone = unitsIn(S, a, loser).slice(); gone.forEach(function (u) { killUnit(S, u.id); }); res.elim[loser] += gone.length;
    yield { k: 'info', side: 'ALL', title: 'Fuerza eliminada', text: SIDENAME[loser] + ' no tiene SP frescos: todos sus SP en ' + node.name + ' son eliminados (' + gone.length + ').' };
  } else {
    // 2. CV y dados
    var cvs = {}, dice = {};
    var cvPre = {};
    ['FR', 'RU'].forEach(function (sd) { cvPre[sd] = sideCV(S, ctx, sd); });
    for (var q = 0; q < 2; q++) {
      var sd = order[q];
      var ldr = seniorLeader(S, a, sd), lb = ldr && D.leaders[ldr].battle || {};
      if (lb.dieFixed !== undefined) {
        dice[sd] = { face: -1, v: lb.dieFixed };
        yield { k: 'info', side: 'ALL', title: 'Dado de batalla ' + SIDENAME[sd], text: D.leaders[ldr].name + ': el dado de batalla de ' + SIDENAME[sd] + ' es automáticamente ' + lb.dieFixed + ' (no se tira).', area: a };
        continue;
      }
      var face = Math.floor(rngNext(S) * 6);
      var dv = dieValue(S, sd, face, sd === def), mod = 0, why = '';
      if (lb.dieMod) { mod += lb.dieMod; why += ' ' + (lb.dieMod > 0 ? '+' : '') + lb.dieMod + ' por ' + D.leaders[ldr].name; }
      if (lb.dieModIfDefending && sd === def) { mod += lb.dieModIfDefending; why += ' +' + lb.dieModIfDefending + ' por ' + D.leaders[ldr].name + ' (defensor)'; }
      dice[sd] = { face: face, v: dv + mod };
      yield { k: 'roll', side: sd, die: sd, face: face, value: dv, mod: mod, title: 'Dado de batalla ' + SIDENAME[sd], text: SIDENAME[sd] + ' tira su dado de batalla. Resultado: ' + (dv >= 0 ? '+' : '') + dv + (mod ? '\nModificadores de líder:' + why + ' → total ' + (dv + mod) : ''), area: a };
    }
    var cvv = {};
    ['FR', 'RU'].forEach(function (sd) {
      var base = cvPre[sd].total + (ctx.cvAdd[sd] || 0);
      if (ctx.cvAddFn && ctx.cvAddFn[sd]) base += ctx.cvAddFn[sd](cvPre[sd]);
      var tot = Math.floor(base + dice[sd].v + 1e-9);
      cvv[sd] = { base: base, die: dice[sd].v, total: tot };
    });
    // 3. Tabla
    var inf = {};
    ['FR', 'RU'].forEach(function (sd) { inf[sd] = battleLosses(cvv[sd].total); });
    yield { k: 'battleTable', side: 'ALL', title: 'Tabla de batalla', area: a, cv: cvv, losses: inf, att: att, def: def, text: ['FR', 'RU'].map(function (sd) { return SIDENAME[sd] + ': valor de combate ' + cvv[sd].base + ' + dado ' + cvv[sd].die + ' = ' + cvv[sd].total + ' → inflige ' + inf[sd] + ' pérdidas'; }).join('\n') };
    // modificadores de pérdidas
    var lossTaken = { FR: 0, RU: 0 };
    lossTaken[def] = inf[att]; lossTaken[att] = inf[def];   // lo que cada uno sufre
    if (fort) {
      var defFresh = unitsIn(S, a, def).some(function (u) { return u.f && (isInf(u.t) || u.t === 'G'); });
      if (defFresh) lossTaken[att] += 1;
      if ((node.nameEn || node.name) === 'Riga' && def === 'RU') lossTaken.RU -= 1;
    }
    if (ctx.defendEff) lossTaken[def] -= 1;
    ['FR', 'RU'].forEach(function (sd) { lossTaken[sd] += ctx.lossInc[sd] || 0; if (lossTaken[sd] < 0) lossTaken[sd] = 0; });
    if (ctx.lossFn) ['FR', 'RU'].forEach(function (sd) { if (ctx.lossFn[sd]) lossTaken[sd] = Math.max(0, ctx.lossFn[sd](lossTaken[sd])); });
    res.inflicted.FR = lossTaken.RU; res.inflicted.RU = lossTaken.FR;   // infligido a FR = lossTaken.FR ...
    res.inflicted = { FR: lossTaken.RU, RU: lossTaken.FR };
    yield { k: 'info', side: 'ALL', title: 'Pérdidas', text: 'Pérdidas que sufre ' + SIDENAME.FR + ': ' + lossTaken.FR + '\nPérdidas que sufre ' + SIDENAME.RU + ': ' + lossTaken.RU, area: a };
    // 4. Asignar pérdidas
    if (ctx.flags.rallyBeforeLoss) yield* cardRally(S, 'FR', unitsIn(S, a, 'FR').map(function (u) { return u.id; }), 'carta, antes de asignar las pérdidas');   // FR33
    if (ctx.preLossHook) yield* ctx.preLossHook(S, ctx);
    for (var q2 = 0; q2 < 2; q2++) {
      var sd2 = order[q2];
      var r = yield* assignBattleLosses(S, ctx, sd2, lossTaken[sd2]);
      res.elim[sd2] += r.elim; res.losses[sd2] = r.taken;
    }
    // ganador
    if (ctx.forceLoser) { loser = ctx.forceLoser; winner = OTHER[loser]; ctx.flags.forced = true; }
    else if (lossTaken.FR === lossTaken.RU) {
      draw = true;
      var attAll = unitsIn(S, a, att).filter(function (u) { return u.attacker; });
      var allBridge = attAll.length > 0 && attAll.every(function (u) { return u.viaBridge; });
      if (fort || allBridge) winner = def; else winner = S.init.side;
      if (ctx.drawWinner) winner = ctx.drawWinner;
      loser = OTHER[winner];
    } else {
      winner = lossTaken.RU > lossTaken.FR ? 'FR' : 'RU'; loser = OTHER[winner];
      // ¿más pérdidas infligidas por X?  lossTaken[sd]= pérdidas que sufre sd -> gana quien inflige más (el otro sufre más)
      winner = lossTaken.FR > lossTaken.RU ? 'RU' : 'FR'; loser = OTHER[winner];
    }
    // eliminación total de un bando
    if (!unitsIn(S, a, att).length || !unitsIn(S, a, def).length) {
      if (unitsIn(S, a, att).length === 0 && unitsIn(S, a, def).length > 0) { winner = def; loser = att; draw = false; }
      else if (unitsIn(S, a, def).length === 0 && unitsIn(S, a, att).length > 0) { winner = att; loser = def; draw = false; }
    }
    yield { k: 'info', side: 'ALL', title: draw ? 'Batalla empatada' : 'Resultado de la batalla', text: draw ? 'Empate: gana ' + SIDENAME[winner] + ' (' + (fort ? 'fortaleza' : (winner === def ? 'atacantes cruzaron puentes' : 'tiene la Iniciativa')) + '). Sin persecución ni PV.' : SIDENAME[winner] + ' gana la batalla.', area: a };
    // Reacción: Retaguardia obstinada
    if (!draw && !ctx.noPursuit) {
      var sr = loser === 'FR' ? 'FR30' : 'RU23';
      if (S.hand[loser].indexOf(sr) >= 0) {
        var rr = yield { k: 'playEvents', side: loser, phase: 'resp:loseBattle', hand: [sr], opsCard: 0 };
        if (rr && rr.length) {
          S.hand[loser].splice(S.hand[loser].indexOf(sr), 1); S.discard[loser].push(sr);
          ctx.cancelPursuit = ctx.cancelPursuit || {}; ctx.cancelPursuit[loser] = true;
          yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: SIDENAME[loser] + ' juega «Retaguardia obstinada»: se cancelan las pérdidas por persecución.', card: sr };
        }
      }
    }
    // 5. Persecución
    if (!draw && !ctx.noPursuit) {
      var cw = pursuitScore(S, a, winner, ctx), cl = pursuitScore(S, a, loser, ctx);
      yield { k: 'info', side: 'ALL', title: 'Persecución de caballería', text: SIDENAME[winner] + ': ' + cw + '  (Caballería×1 + Cosacos×2)\n' + SIDENAME[loser] + ': ' + cl + (cw > cl && !(ctx.cancelPursuit && ctx.cancelPursuit[loser]) ? '\n→ ' + SIDENAME[loser] + ' debe eliminar ' + (cw - cl) + ' SP.' : '\n→ sin pérdidas por persecución.'), area: a };
      if (cw > cl && !(ctx.cancelPursuit && ctx.cancelPursuit[loser])) {
        var n = cw - cl; var lu = unitsIn(S, a, loser);
        var pk = yield { k: 'pursuitLoss', side: loser, n: n, options: lu.map(function (u) { return u.id; }) };
        pk = (pk || []).filter(function (id, i, arr) { return S.units[id] && S.units[id].a === a && S.units[id].side === loser && arr.indexOf(id) === i; });
        var take = pk.slice(0, n);
        for (var z = 0; take.length < Math.min(n, lu.length); z++) { var cand = lu.filter(function (u) { return take.indexOf(u.id) < 0 && S.units[u.id]; })[0]; if (!cand) break; take.push(cand.id); }
        take.forEach(function (id) { killUnit(S, id); res.elim[loser]++; });
      }
    }
  }
  // exhausted sin SP frescos amigos ante enemigos frescos: eliminados
  ['FR', 'RU'].forEach(function (sd) {
    var mine = unitsIn(S, a, sd), en = unitsIn(S, a, OTHER[sd]);
    if (mine.length && !mine.some(function (u) { return u.f; }) && en.some(function (u) { return u.f; })) {
      mine.forEach(function (u) { killUnit(S, u.id); res.elim[sd]++; });
    }
  });
  var wasNap0 = loser && ((loser === 'FR' && S.leaders.napoleon && S.leaders.napoleon.a === a) || (loser === 'RU' && S.leaders.alexander && S.leaders.alexander.a === a));
  yield* cleanupLeaders(S);
  // 6. PV
  if (winner && !draw) {
    var shift = vpShiftFor(res.elim[loser]);
    var leadersLost = leadersIn(S, a, loser);
    var wasNap = wasNap0;
    if (wasNap) shift += 1;
    yield { k: 'info', side: 'ALL', title: 'Puntos de victoria', text: SIDENAME[loser] + ' perdió ' + res.elim[loser] + ' SP eliminados → ' + SIDENAME[winner] + ' avanza el marcador de PV ' + shift + (wasNap ? ' (incluye +1 por el monarca)' : '') + '.', area: a };
    if (shift) shiftVP(S, winner, shift);
    // 7. Iniciativa
    var is = S.init.side;
    if (winner === is && res.elim[loser] + (res.losses[loser] - res.elim[loser]) > S.init.n && res.losses[loser] > S.init.n) shiftInit(S, is, 1);
    else if (loser === is) shiftInit(S, OTHER[is], 1);
  }
  var frFought = unitsIn(S, a, 'FR').map(function (u) { return u.id; });
  // 9. Retirada
  if (loser && cnt(S, a, loser) > 0) yield* retreatForce(S, a, loser, winner, ctx);
  if (ctx.flags.rallyAfter) for (var rz = 0; rz < ctx.flags.rallyAfter; rz++) yield* cardRally(S, 'FR', frFought, 'carta, tras la batalla');   // FR35
  // 10. robar carta
  ['FR', 'RU'].forEach(function (sd) { ctx['drawAfter' + sd] = ctx.playedAny[sd] && leadersIn(S, a, sd).length > 0; });
  for (var s3 = 0; s3 < 2; s3++) { var sd3 = ['FR', 'RU'][s3]; var hadLeader = ctx.leaderPresent && ctx.leaderPresent[sd3]; if (ctx.playedAny[sd3] && ctx.cards[sd3].length && hadLeader) yield* drawCard(S, sd3); }
  if (ctx.winDraw) for (var s4 = 0; s4 < 2; s4++) { var s4d = ['FR', 'RU'][s4]; if (winner === s4d && ctx.winDraw[s4d]) for (var z2 = 0; z2 < ctx.winDraw[s4d]; z2++) yield* drawCard(S, s4d); }
  // cartas usadas: descarte / retiro
  ['FR', 'RU'].forEach(function (sd) { ctx.cards[sd].forEach(function (id) { if (hasIcon(id, 'rm')) S.removed[sd].push(id); else S.discard[sd].push(id); }); });
  // 11. devastación
  S.areas[a].dev = Math.min(3, S.areas[a].dev + 1);
  S.areas[a].battle = false;
  S.areas[a].ent = S.areas[a].ent;   // se conserva hasta fin de turno
  if (cnt(S, a, 'FR') > 0 && cnt(S, a, 'RU') === 0) S.areas[a].sole = 'FR'; else if (cnt(S, a, 'RU') > 0 && cnt(S, a, 'FR') === 0) S.areas[a].sole = 'RU';
  updateControl(S, a);
  yield* flushDiscards(S);
  return { winner: winner, loser: loser, draw: draw };
}
function pursuitScore(S, a, side, ctx) {
  var s = 0; unitsIn(S, a, side).forEach(function (u) { if (!u.f) return; if (u.t === 'C') s += (ctx.pursuitCavMult && ctx.pursuitCavMult[side]) || 1; else if (u.t === 'K') s += 2; });
  if (side === 'FR' && S.leaders.murat && S.leaders.murat.a === a && cnt(S, a, 'FR') > 0) s += 1;
  return s;
}
function* assignBattleLosses(S, ctx, side, L) {
  var a = ctx.a, fresh = unitsIn(S, a, side).filter(function (u) { return u.f; });
  var maxTaken = Math.min(L, fresh.length), taken = 0, elim = 0;
  if (maxTaken <= 0) return { elim: 0, taken: 0 };
  var mustCav = Math.min(Math.floor(maxTaken / 3), fresh.filter(function (u) { return isCav(u.t) && (u.t === 'C'); }).length);
  var forcedFirst = ctx.firstLossCav && ctx.firstLossCav[side] && fresh.some(function (u) { return u.t === 'C'; });
  var r = yield { k: 'assignLosses', side: side, n: maxTaken, L: L, fresh: fresh.map(function (u) { return u.id; }), mustCav: mustCav, firstCav: !!forcedFirst, area: a };
  var seq = (r || []).filter(function (id, i, arr) { return arr.indexOf(id) === i && S.units[id] && S.units[id].f && S.units[id].a === a && S.units[id].side === side; }).slice(0, maxTaken);
  // validar caballería mínima: al menos mustCav cavalry en seq; completar con automático si falta
  var cavIn = seq.filter(function (id) { return S.units[id].t === 'C'; }).length;
  if (seq.length < maxTaken || cavIn < mustCav || (forcedFirst && seq.length && S.units[seq[0]].t !== 'C')) {
    seq = autoLossOrder(S, fresh, maxTaken, mustCav, forcedFirst, seq);
  }
  for (var i = 0; i < seq.length; i++) {
    var u = S.units[seq[i]];
    if (i % 2 === 0) { u.f = false; ctx.exhaustedNow = (ctx.exhaustedNow || 0) + 1; ctx.exhaustedList = (ctx.exhaustedList || []).concat([u.id]); }
    else { killUnit(S, u.id); elim++; }
    taken++;
  }
  if (ctx.afterLosses) ctx.afterLosses(S, ctx, side, seq);
  return { elim: elim, taken: taken };
}
function autoLossOrder(S, fresh, n, mustCav, firstCav, seq) {
  var pool = fresh.slice(); var out = [];
  // prioridad: caballería necesaria primero, el resto en el orden dado y luego por tipo menos valioso (cosacos -> infantería -> guardia)
  var cavs = pool.filter(function (u) { return u.t === 'C'; });
  var needCav = mustCav; var order = [];
  var seqU = seq.map(function (id) { return S.units[id]; });
  // empezar con lo que el jugador pidió
  seqU.forEach(function (u) { if (pool.indexOf(u) >= 0) { order.push(u); pool.splice(pool.indexOf(u), 1); } });
  var haveCav = order.filter(function (u) { return u.t === 'C'; }).length;
  var rank = { K: 0, I: 1, P: 1, A: 1, C: 2, G: 3 };
  pool.sort(function (x, y) { return rank[x.t] - rank[y.t]; });
  // meter caballería necesaria al final de la secuencia si no alcanza
  while (order.length < n) {
    if (haveCav < needCav) { var c = pool.filter(function (u) { return u.t === 'C'; })[0]; if (c) { order.push(c); pool.splice(pool.indexOf(c), 1); haveCav++; continue; } }
    var x = pool.shift(); if (!x) break; order.push(x);
  }
  if (haveCav < needCav) { // reemplazar últimas no-caballería por caballería
    for (var i = order.length - 1; i >= 0 && haveCav < needCav; i--) if (order[i].t !== 'C') { var cc = pool.filter(function (u) { return u.t === 'C'; })[0]; if (cc) { order[i] = cc; pool.splice(pool.indexOf(cc), 1); haveCav++; } }
  }
  if (firstCav) { var ci = order.findIndex(function (u) { return u.t === 'C'; }); if (ci > 0) { var t = order[0]; order[0] = order[ci]; order[ci] = t; } }
  return order.map(function (u) { return u.id; });
}

// ---------- Retirada ----------
function* retreatForce(S, a, loser, winner, ctx) {
  var units = unitsIn(S, a, loser).slice(); if (!units.length) return;
  var ar = S.areas[a];
  var isAtt = (loser === ctx.att);
  var entL = (ar.ent && ar.ent[loser]) || [], entW = (ar.ent && ar.ent[winner]) || [];
  var dist = depotConnDist(S, loser, a, a);
  var cands = [];
  ADJ[a].forEach(function (c) {
    if (isOffmapFor(c.to, loser)) return;
    if (cnt(S, c.to, winner) > 0) return;
    if (isAtt) { if (entL.indexOf(c.to) < 0) return; }
    else { if (entW.indexOf(c.to) >= 0 && entL.indexOf(c.to) < 0) return; }
    cands.push({ to: c.to, d: dist[c.to] === undefined ? 999 : dist[c.to] });
  });
  var anyAllowed = (ctx.retreatAny && ctx.retreatAny[loser]);
  if (anyAllowed) { cands = []; ADJ[a].forEach(function (c) { if (isOffmapFor(c.to, loser)) return; if (cnt(S, c.to, winner) > 0) return; cands.push({ to: c.to, d: dist[c.to] === undefined ? 999 : dist[c.to] }); }); }
  var lds = leadersIn(S, a, loser).slice();
  var noPath = false, best = null;
  if (cands.length) { var bd = Math.min.apply(null, cands.map(function (c) { return c.d; })); best = cands.filter(function (c) { return c.d === bd; }); }
  else {
    noPath = true; var all = [];
    ADJ[a].forEach(function (c) { if (isOffmapFor(c.to, loser)) return; all.push({ to: c.to, d: dist[c.to] === undefined ? 999 : dist[c.to] }); });
    if (!all.length) { // sin salida: todos eliminados
      units.forEach(function (u) { killUnit(S, u.id); }); return; }
    var bd2 = Math.min.apply(null, all.map(function (c) { return c.d; })); best = all.filter(function (c) { return c.d === bd2; });
    // la mitad (redondeo arriba) de SP frescos se agota
    var fr = units.filter(function (u) { return u.f; }); var nEx = Math.ceil(fr.length / 2);
    var pk = yield { k: 'retreatExhaust', side: loser, n: nEx, options: fr.map(function (u) { return u.id; }), area: a };
    var chosen = (pk || []).filter(function (id) { return S.units[id] && S.units[id].f && S.units[id].a === a; }).slice(0, nEx);
    for (var i = 0; chosen.length < nEx && i < fr.length; i++) if (chosen.indexOf(fr[i].id) < 0) chosen.push(fr[i].id);
    chosen.forEach(function (id) { S.units[id].f = false; });
    yield { k: 'info', side: 'ALL', title: 'Retirada sin camino válido', text: SIDENAME[loser] + ' no tiene camino de retirada válido: ' + nEx + ' SP frescos quedan agotados antes de retirarse.', area: a };
  }
  // fuerza sin líder con >4 SP: el resto agotados
  var dec = yield { k: 'retreat', side: loser, area: a, options: best.map(function (c) { return c.to; }), units: units.map(function (u) { return u.id; }), leaders: lds, noPath: noPath };
  // dec = {groups:[{dest, units:[ids], leaders:[ids]}]} ; si solo un destino: todo junto
  var groups = (dec && dec.groups) || [{ dest: best[0].to, units: units.map(function (u) { return u.id; }), leaders: lds }];
  var okDest = best.map(function (c) { return c.to; });
  var assigned = {};
  groups = groups.filter(function (g) { return okDest.indexOf(g.dest) >= 0; });
  if (!groups.length) groups = [{ dest: best[0].to, units: units.map(function (u) { return u.id; }), leaders: lds }];
  groups.forEach(function (g) { g.units = (g.units || []).filter(function (id) { if (assigned[id] || !S.units[id] || S.units[id].a !== a) return false; assigned[id] = 1; return true; }); });
  units.forEach(function (u) { if (!assigned[u.id]) groups[0].units.push(u.id); });
  var lassigned = {};
  groups.forEach(function (g) { g.leaders = (g.leaders || []).filter(function (l) { if (lassigned[l] || lds.indexOf(l) < 0) return false; lassigned[l] = 1; return true; }); });
  lds.forEach(function (l) { if (!lassigned[l]) groups[0].leaders.push(l); });
  for (var g = 0; g < groups.length; g++) {
    var G = groups[g];
    if (!G.units.length) continue;
    var hasL = G.leaders.length > 0;
    if (!hasL && G.units.length > 4) { // todos más allá de los primeros 4 se agotan (elige quien se retira)
      var frU = G.units.filter(function (id) { return S.units[id].f; }), nEx2 = Math.max(0, frU.length - 4);
      if (nEx2 > 0) {
        var pk2 = yield { k: 'retreatExhaust', side: loser, n: nEx2, options: frU, area: a, why: 'Retirada sin líder con más de 4 SP: los SP más allá de los 4 primeros quedan agotados. Elige los que se agotan.' };
        var ch2 = (pk2 || []).filter(function (id, i, ar) { return frU.indexOf(id) >= 0 && ar.indexOf(id) === i; }).slice(0, nEx2);
        for (var i2 = 0; ch2.length < nEx2 && i2 < frU.length; i2++) if (ch2.indexOf(frU[i2]) < 0) ch2.push(frU[i2]);
        ch2.forEach(function (id) { S.units[id].f = false; });
      }
    }
    G.units.forEach(function (id) { moveUnit(S, id, G.dest); S.units[id].retreated = 1; S.units[id].entFrom = a; S.units[id].attacker = hasEnemyAt(S, G.dest, loser) ? 1 : 0; S.units[id].viaBridge = 0; });
    G.leaders.forEach(function (l) { var L = S.leaders[l]; var ld = S.areas[a].ld; ld.splice(ld.indexOf(l), 1); L.a = G.dest; S.areas[G.dest].ld.push(l); });
    var d = S.areas[G.dest]; d.ent = d.ent || {}; d.ent[loser] = d.ent[loser] || []; if (d.ent[loser].indexOf(a) < 0) d.ent[loser].push(a);
    if (hasEnemyAt(S, G.dest, loser)) d.battle = true; else d.sole = loser;
    updateControl(S, G.dest);
  }
  yield* cleanupLeaders(S);
}
function hasEnemyAt(S, a, side) { return cnt(S, a, OTHER[side]) > 0; }
function* flushDiscards(S) {
  while (S.pendingKey && S.pendingKey.length) {
    var ka = S.pendingKey.shift();
    if (S.hand.RU.indexOf('RU22') >= 0) {
      var rk = yield { k: 'playEvents', side: 'RU', phase: 'resp:keycity', hand: ['RU22'], opsCard: 0 };
      if (rk && rk.length) {
        S.hand.RU.splice(S.hand.RU.indexOf('RU22'), 1); S.discard.RU.push('RU22');
        yield { k: 'info', side: 'ALL', title: 'Evento jugado', text: 'Rusia juega «¡Ciudad en llamas!» en ' + D.nodes[ka].name + ': roba una carta, la devastación sube a 3 y el marcador de PV avanza 1 a favor de Rusia' + (S.init.side === 'FR' ? ' (y la Iniciativa 1 a favor de Rusia)' : '') + '.', card: 'RU22' };
        yield* drawCard(S, 'RU'); S.areas[ka].dev = 3; shiftVP(S, 'RU', 1); if (S.init.side === 'FR') shiftInit(S, 'RU', 1);
      }
    }
  }
  while (S.pendingDiscard && S.pendingDiscard.length) {
    var side = S.pendingDiscard.shift();
    if (S.hand[side].length) {
      var c = yield { k: 'discardCard', side: side, options: S.hand[side].slice(), why: 'Depósito capturado: debes descartar una carta' };
      if (S.hand[side].indexOf(c) < 0) c = S.hand[side][0];
      S.hand[side].splice(S.hand[side].indexOf(c), 1); S.discard[side].push(c);
    }
  }
}
function* resolveAllBattles(S) {
  var guard = 0;
  while (guard++ < 200) {
    var pend = battlesPending(S); if (!pend.length) break;
    // orden: menos líderes, luego menos SP; empates los decide el jugador con la Iniciativa
    var keys = pend.map(function (a) { var s = battleSize(S, a); return { a: a, ld: s.ld, sp: s.sp }; });
    keys.sort(function (x, y) { return x.ld - y.ld || x.sp - y.sp; });
    var minK = keys[0]; var ties = keys.filter(function (k) { return k.ld === minK.ld && k.sp === minK.sp; });
    var a = ties[0].a;
    if (ties.length > 1) { var pick = yield { k: 'chooseBattle', side: S.init.side, options: ties.map(function (t) { return t.a; }) }; if (ties.some(function (t) { return t.a === pick; })) a = pick; }
    yield* resolveBattle(S, a);
    if (S.over) return;
  }
}
