// ===== Política aleatoria legal (base de pruebas e IA nivel base) y bucle de ejecución =====
function pick(S, a) { return a[Math.floor(rngNext(S) * a.length)]; }
function reachable(S, side, a0, steps, forced, units) {
  // devuelve rutas posibles (lista de arrays) hasta 'steps' pasos
  var out = []; var ent = S.areas[a0].ent && S.areas[a0].ent[OTHER[side]] || [];
  var enemyHere = cnt(S, a0, OTHER[side]) > 0;
  function rec(cur, path) {
    if (path.length) out.push(path.slice());
    if (path.length >= steps) return;
    if (path.length && hasEnemy(S, cur, side)) return;
    ADJ[cur].forEach(function (c) {
      if (isOffmapFor(c.to, side)) return;
      if (!path.length && enemyHere && ent.indexOf(c.to) >= 0) return;
      if (path.indexOf(c.to) >= 0 || c.to === a0) return;
      path.push(c.to); rec(c.to, path); path.pop();
    });
  }
  rec(a0, []);
  return out;
}
function randomMove(S, req) {
  var side = req.side, a0 = req.area, forced = req.forced;
  var avail = req.avail.map(function (id) { return S.units[id]; });
  var enemy = cnt(S, a0, OTHER[side]); var total = cnt(S, a0, side);
  var maxMove = Math.max(0, total - enemy);
  var lds = leadersIn(S, a0, side).filter(function (l) { return !S.leaders[l].mv; });
  var chosen = avail.slice(); shuffle(S, chosen);
  var useLeader = lds.length && rngNext(S) < 0.6;
  var n = useLeader ? Math.min(chosen.length, maxMove) : Math.min(chosen.length, 4, maxMove);
  if (rngNext(S) < 0.5 && n > 1) n = 1 + Math.floor(rngNext(S) * n);
  chosen = chosen.slice(0, n);
  if (!chosen.length) return null;
  var best = [];
  for (var tries = 0; tries < 6 && !best.length; tries++) {
    var sub = tries < 3 ? chosen : chosen.slice(0, Math.max(1, chosen.length - tries));
    var sp = forceSpeed(S, sub, forced);
    var routes = reachable(S, side, a0, sp, forced, sub);
    var act = { units: sub.map(function (u) { return u.id; }), leaders: useLeader ? [lds[0]] : [] };
    var ok = routes.filter(function (p) { act.path = p; return checkMove(S, side, a0, act, forced).ok; });
    if (ok.length) { best = ok; chosen = sub; }
  }
  if (!best.length) return null;
  return { units: chosen.map(function (u) { return u.id; }), leaders: useLeader ? [lds[0]] : [], path: pick(S, best) };
}
function randomPolicy(S, r) {
  var side = r.side;
  switch (r.k) {
    case 'info': case 'patrolReveal': case 'battleTable': case 'roll': case 'end': return true;
    case 'startHand': return r.choices.filter(function () { return rngNext(S) < 0.5; });
    case 'extraRepl': {
      var o = { discard: [], picks: [] }; if (!r.places.length || !r.options.length) return o;
      r.hand.forEach(function (id) { if (rngNext(S) < 0.25) { var op = r.options[Math.floor(rngNext(S) * r.options.length)]; o.discard.push(id); o.picks.push({ types: op.slice(), wheres: op.map(function () { return r.places[Math.floor(rngNext(S) * r.places.length)]; }) }); } });
      return o; }
    case 'monthCard': return pick(S, r.options);
    case 'opsCard': { var h = r.hand.filter(function (id) { return !hasIcon(id, 'M') && cardInfo(id).ops > 0; }); if (!h.length || rngNext(S) < 0.3) return { card: 0 }; return { card: pick(S, h) }; }
    case 'playEvents': return [];
    case 'selectOrders': {
      var types = []; var av = r.avail; var bag = [];
      Object.keys(av).forEach(function (t) { if (t === 'DM') return; if (t === 'FM' && r.noForced) return; if (t === 'FG' && r.noForage) return; for (var i = 0; i < av[t]; i++) bag.push(t); });
      shuffle(S, bag); return bag.slice(0, r.n);
    }
    case 'placeOrder': { var t = pick(S, r.pending); return { type: t, area: pick(S, r.areas) }; }
    case 'whoFirst': return rngNext(S) < 0.8 ? r.side : OTHER[r.side];
    case 'chooseOrder': return pick(S, r.options);
    case 'moveForce': return randomMove(S, r);
    case 'patrolTarget': return pick(S, r.options);
    case 'evadeForce': {
      var ids = r.avail.slice(); shuffle(S, ids); var ld = leadersIn(S, r.area, side);
      return { units: ld.length ? ids : ids.slice(0, 4), leaders: ld, dest: pick(S, r.options) };
    }
    case 'chooseUnit': return pick(S, r.options);
    case 'battleCards': { if (!r.options.length) return [0]; if (rngNext(S) < 0.5) return []; return [pick(S, r.options)]; }
    case 'assignLosses': return autoLossOrder(S, r.fresh.map(function (id) { return S.units[id]; }), r.n, r.mustCav, r.firstCav, []);
    case 'pursuitLoss': { var o = r.options.slice(); shuffle(S, o); return o.slice(0, r.n); }
    case 'retreatExhaust': return r.options.slice(0, r.n);
    case 'retreat': return { groups: [{ dest: pick(S, r.options), units: r.units, leaders: r.leaders }] };
    case 'chooseBattle': return pick(S, r.options);
    case 'discardCard': return pick(S, r.options);
    case 'rally': { var o2 = r.options.slice(); shuffle(S, o2); return r.two ? r.infOptions.slice(0, 2) : [o2[0]]; }
    case 'raidTarget': return pick(S, r.options);
    case 'removeDepots': return [];
    case 'attLoss': {
      var acts = [], f = r.fresh.slice(), L = r.L; var cavs = f.filter(function (id) { return isCav(S.units[id].t); });
      var need = r.cavNeeded; var used = {};
      for (var i = 0; i < L; i++) { var cid = cavs.filter(function (c) { return !used[c]; })[0]; var uid = (i < need && cid !== undefined) ? cid : f.filter(function (c) { return !used[c]; })[0]; if (uid === undefined) break; used[uid] = 1; acts.push({ x: uid }); }
      return acts;
    }
    case 'leaderAbility': return (r.options.length && rngNext(S) < 0.4) ? { index: Math.floor(rngNext(S) * r.options.length), discard: r.hand[0] } : null;
    case 'chooseArea': return pick(S, r.options);
    case 'chooseAreas': return [];
    case 'choose2': return r.options[0];
    case 'goodLeadership': case 'newPosting': case 'garrison': return null;
    case 'removeFrOrder': return pick(S, r.options);
  }
  return null;
}
// Bucle: controllers = {FR: fn(S,req), RU: fn(S,req)}; 'ALL' usa el de FR (info)
function runGame(S, ctl, maxSteps) {
  CUR = S;
  var g = game(S), step = 0, ans, r;
  ans = undefined;
  while (step++ < (maxSteps || 1e6)) {
    r = g.next(ans);
    if (r.done) break;
    var req = r.value;
    var side = req.side === 'ALL' || !ctl[req.side] ? 'FR' : req.side;
    ans = ctl[side](S, req);
    if (S.over && req.k === 'end') break;
  }
  return S;
}
