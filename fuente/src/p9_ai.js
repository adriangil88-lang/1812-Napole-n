// ===== IA de autoaprendizaje =====
// Política softmax lineal por tipo de decisión. Cada decisión opcional (incluida "no hacer nada") sale de la política aprendida
// (REINFORCE con línea base sobre partidas de autojuego). El nivel sólo fija cuánto explora (temperatura + epsilon).
var AI_D = 64;
var AI_LEVELS = { easy: { T: 2.2, eps: 0.30 }, medium: { T: 1.0, eps: 0.10 }, hard: { T: 0.35, eps: 0.02 } };
var OT = ['FM', 'CP', 'MA', 'EV', 'DF', 'RA', 'CR', 'PD', 'FG'];
var AI_DM = null;
function aiDistMoscow() {
  if (AI_DM) return AI_DM;
  var m = area('Moscow'), d = {}; d[m] = 0; var q = [m];
  while (q.length) { var z = q.shift(); ADJ[z].forEach(function (c) { if (d[c.to] === undefined) { d[c.to] = d[z] + 1; q.push(c.to); } }); }
  AI_DM = d; return d;
}
function aiPad(v) { var o = new Array(AI_D); for (var i = 0; i < AI_D; i++) o[i] = v[i] || 0; return o; }
function aiAreaF(S, side, a, cx) {
  cx = cx || {}; cx.af = cx.af || {};
  if (cx.af[a]) return cx.af[a];
  var en = OTHER[side], n = D.nodes[a];
  var own = cnt(S, a, side), enm = cnt(S, a, en), adj = 0;
  ADJ[a].forEach(function (c) { adj += cnt(S, c.to, en); });
  var sup = 0; try { sup = inSupply(S, side, a) ? 1 : 0; } catch (e) { }
  var dm = (aiDistMoscow()[a] || 0) / 20;
  var f = [own / 10, enm / 10, n.fortress ? 1 : 0, n.keyCity ? 1 : 0, (n.keyCity || 0) / 5, S.areas[a].depot === side ? 1 : 0, S.areas[a].depot === en ? 1 : 0, dm, sup, S.areas[a].dev / 3, adj / 10, n.offmap === side ? 1 : 0, S.areas[a].ctrl === side ? 1 : 0, S.areas[a].ctrl === en ? 1 : 0, leadersIn(S, a, side).length ? 1 : 0, leadersIn(S, a, en).length ? 1 : 0];
  cx.af[a] = f; return f;
}
function aiCardF(id) {
  var c = cardInfo(id), v = new Array(AI_D).fill(0);
  v[0] = (c.ops || 0) / 4; v[1] = hasIcon(id, 'B') ? 1 : 0; v[2] = hasIcon(id, 'R') ? 1 : 0; v[3] = hasIcon(id, 'M') ? 1 : 0; v[4] = hasIcon(id, 'rm') ? 1 : 0;
  v[5] = c.season === 'winter' ? 1 : 0; v[6] = c.season === 'summer' ? 1 : 0;
  v[8 + ((c.n | 0) % 50)] = 1;
  return v;
}
function aiMat(a, b) { var o = a.slice(); for (var i = 0; i < AI_D; i++) o[i] = (o[i] || 0) + (b[i] || 0); return o; }
function aiSitF(S, side) { return [S.vp.side === side ? S.vp.n / 20 : -S.vp.n / 20, S.init.side === side ? S.init.n / 4 : -S.init.n / 4, S.winter ? 1 : 0, (S.month - 6) / 5]; }

// ---------- Generadores de candidatos ----------
function aiGenMoves(S, r, side, rng, K) {
  var a0 = r.area, forced = r.forced, avail = r.avail.map(function (id) { return S.units[id]; });
  var enemy = cnt(S, a0, OTHER[side]), total = cnt(S, a0, side), maxMove = Math.max(0, total - enemy);
  var lds = leadersIn(S, a0, side).filter(function (l) { return !S.leaders[l].mv; });
  var out = [], seen = {};
  for (var t = 0; t < K; t++) {
    var chosen = avail.slice(); for (var i = chosen.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var x = chosen[i]; chosen[i] = chosen[j]; chosen[j] = x; }
    var useL = lds.length && rng() < 0.5;
    var lim = useL ? Math.min(chosen.length, maxMove) : Math.min(chosen.length, 4, maxMove);
    var n = Math.max(1, Math.min(lim, 1 + Math.floor(rng() * lim)));
    if (rng() < 0.35) n = lim;
    var sub = chosen.slice(0, n); if (!sub.length) continue;
    var sp = forceSpeed(S, sub, forced), routes = reachable(S, side, a0, sp, forced, sub);
    if (!routes.length) continue;
    var act = { units: sub.map(function (u) { return u.id; }), leaders: useL ? [lds[0]] : [], path: null };
    for (var tr = 0; tr < 4; tr++) {
      act.path = routes[Math.floor(rng() * routes.length)];
      var key = act.units.slice().sort().join(',') + '|' + act.leaders.join(',') + '|' + act.path.join('>');
      if (seen[key]) continue;
      if (checkMove(S, side, a0, act, forced).ok) { seen[key] = 1; out.push({ units: act.units.slice(), leaders: act.leaders.slice(), path: act.path.slice() }); break; }
    }
  }
  return out;
}
function aiMoveF(S, side, r, m, cx) {
  var dest = m.path[m.path.length - 1], v = new Array(AI_D).fill(0);
  var avail = r.avail.length, mv = m.units.length, own = cnt(S, r.area, side);
  var af = aiAreaF(S, side, dest, cx), o = aiAreaF(S, side, r.area, cx);
  var en = cnt(S, dest, OTHER[side]);
  v[1] = m.path.length / 3; v[2] = mv / Math.max(1, avail); v[3] = (own - mv) / 10; v[4] = mv / 10; v[5] = m.leaders.length;
  for (var i = 0; i < 16; i++) { v[8 + i] = af[i]; v[24 + i] = af[i] - o[i]; }
  v[40] = en / 10; v[41] = Math.min(3, mv / (en + 0.5)) / 3; v[42] = en > 0 ? 1 : 0; v[43] = r.forced ? 1 : 0;
  var dm = aiDistMoscow(); v[44] = ((dm[r.area] || 0) - (dm[dest] || 0)) / 5;
  v[45] = (side === 'FR' ? 1 : -1) * v[44];
  var br = 0, cur = r.area; m.path.forEach(function (p) { var c = conn(cur, p); if (c && c.bridge) br = 1; cur = p; }); v[46] = br;
  v[47] = en > 0 && mv / (en + 0.1) < 0.7 ? 1 : 0;
  var sit = aiSitF(S, side); v[48] = sit[0]; v[49] = sit[1] * v[44];
  // riesgo para los líderes (eliminar un líder da PV al rival): un líder que se queda sin SP amigos en su área es eliminado
  var stay = leadersIn(S, r.area, side).filter(function (l) { return m.leaders.indexOf(l) < 0; }), strand = 0;
  if (mv >= own) stay.forEach(function (l) { strand += D.leaders[l].vp || 0; });
  var carry = 0; m.leaders.forEach(function (l) { carry += D.leaders[l].vp || 0; });
  v[50] = strand / 5; v[51] = (carry / 5) * (en > 0 ? Math.min(2, en / (mv + 0.5)) : 0); v[52] = carry / 10;
  return v;
}
function aiOrderBags(S, r, rng, K) {
  var av = r.avail, out = [], seen = {};
  for (var k = 0; k < K; k++) {
    var bag = []; Object.keys(av).forEach(function (t) { if (t === 'DM') return; if (t === 'FM' && r.noForced) return; if (t === 'FG' && r.noForage) return; if (t === 'PD' && r.noPD) return; for (var i = 0; i < av[t]; i++) bag.push(t); });
    for (var i2 = bag.length - 1; i2 > 0; i2--) { var j = Math.floor(rng() * (i2 + 1)); var x = bag[i2]; bag[i2] = bag[j]; bag[j] = x; }
    var sel = bag.slice(0, r.n), key = sel.slice().sort().join(',');
    if (!seen[key]) { seen[key] = 1; out.push(sel); }
  }
  return out;
}
function aiOrdersF(S, side, sel) {
  var v = new Array(AI_D).fill(0), sit = aiSitF(S, side), n = Math.max(1, sel.length);
  sel.forEach(function (t) { var i = OT.indexOf(t); if (i >= 0) { v[i] += 1 / n; v[9 + i] += (1 / n) * sit[1]; v[18 + i] += (1 / n) * sit[0]; v[27 + i] += (1 / n) * (S.winter ? 1 : 0); } });
  var en = 0, ownS = 0; for (var a = 0; a < N; a++) { var o = cnt(S, a, side), e = cnt(S, a, OTHER[side]); if (o) ownS += o; if (e) en += e; }
  v[36] = (sel.filter(function (t) { return t === 'MA' || t === 'FM'; }).length / n) * (ownS - en) / 60;
  return v;
}
function aiPlaceCands(S, r, side, rng, cx) {
  var out = [], types = r.pending.filter(function (t, i, ar) { return ar.indexOf(t) === i; });
  var areas = r.areas.slice(); for (var i = areas.length - 1; i > 0; i--) { var j = Math.floor(rng() * (i + 1)); var x = areas[i]; areas[i] = areas[j]; areas[j] = x; }
  areas = areas.slice(0, 14);
  types.forEach(function (t) { areas.forEach(function (a) { out.push({ type: t, area: a }); }); });
  return out;
}
function aiPlaceF(S, side, c, cx) {
  var v = new Array(AI_D).fill(0), af = aiAreaF(S, side, c.area, cx), ti = OT.indexOf(c.type);
  var base = [1, af[0], af[10], af[1], af[5], af[8], af[3]];
  for (var i = 0; i < base.length; i++) v[ti * 7 + i] = base[i];
  return v;
}

// ---------- Manejadores por tipo de petición ----------
var AIH = {};
function aiOne(cands, feats, key) { return { cands: cands, feats: feats, key: key }; }
AIH.moveForce = function (S, r, side, ai) {
  var mv = aiGenMoves(S, r, side, ai.rng, 22), cx = {};
  var cands = r.must ? [] : [null], feats = r.must ? [] : [aiPad([1, 0, 0, 0, 0, 0, 0, 0, r.forced ? 1 : 0])];
  cands = cands.concat(mv);
  mv.forEach(function (m) { feats.push(aiMoveF(S, side, r, m, cx)); });
  if (!cands.length) return null;
  return aiOne(cands, feats, 'moveForce' + (r.forced ? 'F' : ''));
};
AIH.selectOrders = function (S, r, side, ai) {
  var bags = aiOrderBags(S, r, ai.rng, 18);
  return aiOne(bags, bags.map(function (b) { return aiOrdersF(S, side, b); }), 'selectOrders');
};
AIH.placeOrder = function (S, r, side, ai) {
  var cx = {}, c = aiPlaceCands(S, r, side, ai.rng, cx);
  return aiOne(c, c.map(function (x) { return aiPlaceF(S, side, x, cx); }), 'placeOrder');
};
AIH.chooseOrder = function (S, r, side, ai) {
  var cx = {}, ti = OT.indexOf(r.type);
  return aiOne(r.options, r.options.map(function (o) { var f = aiAreaF(S, side, o.area, cx), v = new Array(AI_D).fill(0); for (var i = 0; i < 16; i++) v[i] = f[i]; v[16 + Math.max(0, ti)] = 1; return v; }), 'chooseOrder');
};
function aiAreaChoice(key, S, side, options, ai, extra) {
  var cx = {}, ex = extra || 0;
  return aiOne(options, options.map(function (a) { var f = aiAreaF(S, side, a, cx), v = new Array(AI_D).fill(0); for (var i = 0; i < 16; i++) v[i] = f[i]; v[20] = ex; return v; }), key);
}
AIH.patrolTarget = function (S, r, side, ai) { return aiAreaChoice('patrolTarget', S, side, r.options, ai); };
AIH.raidTarget = function (S, r, side, ai) { return aiAreaChoice('raidTarget', S, side, r.options, ai); };
AIH.chooseBattle = function (S, r, side, ai) { return aiAreaChoice('chooseBattle', S, side, r.options, ai); };
AIH.chooseArea = function (S, r, side, ai) { return aiAreaChoice('chooseArea', S, side, r.options, ai); };
AIH.evadeForce = function (S, r, side, ai) {
  var cx = {}, ids = r.avail.slice(), cands = [], feats = [];
  var lds = leadersIn(S, r.area, side);
  r.options.forEach(function (d) {
    [ids, ids.slice(0, Math.max(1, Math.ceil(ids.length / 2)))].forEach(function (sub, k) {
      if (k === 1 && ids.length < 2) return;
      var v = new Array(AI_D).fill(0), f = aiAreaF(S, side, d, cx); for (var i = 0; i < 16; i++) v[i] = f[i];
      v[16] = sub.length / Math.max(1, ids.length); v[17] = k; cands.push({ units: ids.length > 4 && !lds.length ? sub.slice(0, 4) : sub, leaders: sub.length === ids.length ? lds : [], dest: d }); feats.push(v);
    });
  });
  return aiOne(cands, feats, 'evadeForce');
};
AIH.retreat = function (S, r, side, ai) {
  var cx = {};
  return aiOne(r.options.map(function (d) { return { groups: [{ dest: d, units: r.units, leaders: r.leaders }] }; }), r.options.map(function (d) { var f = aiAreaF(S, side, d, cx), v = new Array(AI_D).fill(0); for (var i = 0; i < 16; i++) v[i] = f[i]; return v; }), 'retreat');
};
AIH.battleCards = function (S, r, side, ai) {
  var opts = r.options, cands = [[]], feats = [aiPad([1])], cx = {};
  var af = aiAreaF(S, side, r.area, cx), maxc = r.max || 1;
  function mk(set) { var v = new Array(AI_D).fill(0); set.forEach(function (id) { var cf = aiCardF(id); for (var i = 0; i < AI_D; i++) v[i] += cf[i]; }); v[60] = set.length / 4; v[61] = af[14]; v[62] = r.attacker === side ? 1 : 0; v[63] = af[0] - af[1]; return v; }
  opts.forEach(function (id) { if (id === 0) return; cands.push([id]); feats.push(mk([id])); });
  if (maxc >= 2) { for (var i = 0; i < opts.length; i++) for (var j = i + 1; j < opts.length; j++) { if (cands.length > 18) break; cands.push([opts[i], opts[j]]); feats.push(mk([opts[i], opts[j]])); } }
  return aiOne(cands, feats, 'battleCards');
};
AIH.playEvents = function (S, r, side, ai) {
  var hand = r.hand, cands = [[]], feats = [aiPad([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, r.phase === 'ops' ? 1 : 0])];
  var sit = aiSitF(S, side);
  hand.forEach(function (id) {
    if (r.phase === 'ops' && !(CARD[id] && CARD[id].m && CARD[id].m.indexOf('ops') >= 0)) return;
    if (r.phase === 'ops' && !canPlayEvent(S, side, id, 'ops')) return;
    var v = aiCardF(id); v[62] = sit[0]; v[63] = sit[1]; cands.push([id]); feats.push(v);
  });
  return aiOne(cands, feats, 'playEvents');
};
AIH.opsCard = function (S, r, side, ai) {
  var cands = [{ card: 0 }], feats = [aiPad([1])], sit = aiSitF(S, side);
  r.hand.forEach(function (id) { if (hasIcon(id, 'M') || cardInfo(id).ops <= 0) return; var v = aiCardF(id); v[62] = sit[0]; v[63] = sit[1]; cands.push({ card: id }); feats.push(v); });
  return aiOne(cands, feats, 'opsCard');
};
AIH.monthCard = function (S, r, side, ai) { return aiOne(r.options, r.options.map(function (id) { return aiCardF(id); }), 'monthCard'); };
AIH.discardCard = function (S, r, side, ai) { return aiOne(r.options, r.options.map(function (id) { return aiCardF(id); }), 'discardCard'); };
AIH.startHand = function (S, r, side, ai) {
  // decisión por carta: se resuelve en decide() con una lista de Bernoulli
  return { multi: r.choices, key: 'startHand', featF: function (id) { return aiCardF(id); } };
};
AIH.whoFirst = function (S, r, side, ai) { return aiOne([r.side, OTHER[r.side]], [aiPad([1]), aiPad([0, 1])], 'whoFirst'); };
AIH.choose2 = function (S, r, side, ai) { return aiOne(r.options, r.options.map(function (o, i) { var v = new Array(AI_D).fill(0); v[i % 8] = 1; return v; }), 'choose2'); };
AIH.rally = function (S, r, side, ai) {
  var cx = {}, af = aiAreaF(S, side, r.area, cx), cands = [], feats = [];
  var inf = r.infOptions, all = r.options;
  all.forEach(function (id) { var u = S.units[id], v = new Array(AI_D).fill(0), ti = ['I', 'C', 'G', 'K', 'P', 'A'].indexOf(u.t); v[Math.max(0, ti)] = 1; v[10] = af[5]; v[11] = af[1]; cands.push([id]); feats.push(v); });
  if (r.two && inf.length >= 2) { for (var i = 0; i < Math.min(3, inf.length - 1); i++) { var v2 = new Array(AI_D).fill(0); v2[0] = 2; v2[12] = 1; cands.push([inf[i], inf[i + 1]]); feats.push(v2); } }
  return aiOne(cands, feats, 'rally');
};
AIH.assignLosses = function (S, r, side, ai) {
  var ids = r.fresh.slice(), cands = [], feats = [];
  for (var k = 0; k < 8; k++) {
    var o = ids.slice(); for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(ai.rng() * (i + 1)); var x = o[i]; o[i] = o[j]; o[j] = x; }
    if (k === 0) o.sort(function (a, b) { var rk = { K: 0, I: 1, P: 1, A: 1, C: 2, G: 3 }; return rk[S.units[a].t] - rk[S.units[b].t]; });
    var v = new Array(AI_D).fill(0), TI = ['I', 'C', 'G', 'K', 'P', 'A'];
    o.slice(0, r.n).forEach(function (id, idx) { var ti = TI.indexOf(S.units[id].t); v[(idx % 2 === 0 ? 0 : 6) + ti] += 1 / Math.max(1, r.n); });
    cands.push(o); feats.push(v);
  }
  return aiOne(cands, feats, 'assignLosses');
};
AIH.pursuitLoss = function (S, r, side, ai) {
  var ids = r.options.slice(), cands = [], feats = [], TI = ['I', 'C', 'G', 'K', 'P', 'A'];
  for (var k = 0; k < 6; k++) {
    var o = ids.slice(); for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(ai.rng() * (i + 1)); var x = o[i]; o[i] = o[j]; o[j] = x; }
    var v = new Array(AI_D).fill(0); o.slice(0, r.n).forEach(function (id) { var u = S.units[id]; v[TI.indexOf(u.t) + (u.f ? 0 : 6)] += 1 / Math.max(1, r.n); });
    cands.push(o.slice(0, r.n)); feats.push(v);
  }
  return aiOne(cands, feats, 'pursuitLoss');
};
AIH.retreatExhaust = function (S, r, side, ai) {
  var ids = r.options.slice(), cands = [], feats = [], TI = ['I', 'C', 'G', 'K', 'P', 'A'];
  for (var k = 0; k < 6; k++) {
    var o = ids.slice(); for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(ai.rng() * (i + 1)); var x = o[i]; o[i] = o[j]; o[j] = x; }
    var v = new Array(AI_D).fill(0); o.slice(0, r.n).forEach(function (id) { v[TI.indexOf(S.units[id].t)] += 1 / Math.max(1, r.n); });
    cands.push(o.slice(0, r.n)); feats.push(v);
  }
  return aiOne(cands, feats, 'retreatExhaust');
};
AIH.attLoss = function (S, r, side, ai) {
  var cands = [], feats = [];
  for (var k = 0; k < 6; k++) {
    var f = r.fresh.slice(); for (var i = f.length - 1; i > 0; i--) { var j = Math.floor(ai.rng() * (i + 1)); var x = f[i]; f[i] = f[j]; f[j] = x; }
    var cav = f.filter(function (id) { return isCav(S.units[id].t); }), pickL = [], used = {};
    for (var q = 0; q < r.L; q++) { var c = cav.filter(function (id) { return !used[id]; })[0]; var uid = (q < r.cavNeeded && c !== undefined) ? c : f.filter(function (id) { return !used[id]; })[0]; if (uid === undefined) break; used[uid] = 1; pickL.push({ x: uid }); }
    var v = new Array(AI_D).fill(0); pickL.forEach(function (p) { v[isCav(S.units[p.x].t) ? 1 : 0] += 1; });
    cands.push(pickL); feats.push(v);
  }
  return aiOne(cands, feats, 'attLoss');
};
AIH.leaderAbility = function (S, r, side, ai) {
  var cands = [null], feats = [aiPad([1])], cx = {}, sit = aiSitF(S, side);
  r.options.forEach(function (o, i) {
    var v = new Array(AI_D).fill(0), af = aiAreaF(S, side, o.area, cx); for (var q = 0; q < 16; q++) v[q] = af[q];
    var ti = OT.indexOf(o.to); v[16 + Math.max(0, ti)] = 1; var fi = OT.indexOf(o.from); if (fi >= 0) v[26 + fi] = 1; v[36] = o.kind === 'place' ? 1 : 0; v[37] = sit[0]; v[38] = sit[1];
    cands.push({ index: i, discard: r.hand.length ? r.hand[0] : undefined }); feats.push(v);
  });
  return aiOne(cands, feats, 'leaderAbility');
};
AIH.removeDepots = function (S, r, side, ai) {
  var cx = {}, cands = [[]], feats = [aiPad([1])];
  r.options.forEach(function (a) { var f = aiAreaF(S, side, a, cx), v = new Array(AI_D).fill(0); for (var i = 0; i < 16; i++) v[i] = f[i]; cands.push([a]); feats.push(v); });
  return aiOne(cands, feats, 'removeDepots');
};
AIH.extraRepl = function (S, r, side, ai) {
  return { custom: function (choose) {
    var out = { discard: [], picks: [] }, pool = {}, opts = r.options.slice(), places = r.places.slice(), sit = aiSitF(S, side), cx = {};
    ['I', 'G', 'C', 'K', 'P', 'A'].forEach(function (t) { pool[t] = poolCount(S, side, t); });
    if (!places.length) return out;
    var TI = ['I', 'G', 'C', 'K', 'P', 'A'];
    r.hand.forEach(function (id) {
      var live = opts.filter(function (o) { return o.length === 2 ? pool.I >= 2 : pool[o[0]] >= 1; });
      if (!live.length) return;
      var f1 = aiCardF(id); f1[60] = sit[0]; f1[61] = sit[1]; f1[62] = r.hand.length / 8; f1[63] = (pool.I || 0) / 10;
      if (choose(side, 'replDiscard', [aiPad([1]), f1]) !== 1) return;
      var feats = live.map(function (o) { var v = new Array(AI_D).fill(0); v[TI.indexOf(o[0])] = 1; v[8] = o.length === 2 ? 1 : 0; v[9] = (o.length === 2 ? pool.I : pool[o[0]]) / 10; v[10] = sit[0]; v[11] = sit[1]; return v; });
      var o = live[choose(side, 'replType', feats)];
      var wh = o.map(function () { var pf = places.map(function (a) { var f = aiAreaF(S, side, a, cx), v = new Array(AI_D).fill(0); for (var i = 0; i < 16; i++) v[i] = f[i]; return v; }); return places[choose(side, 'replPlace', pf)]; });
      o.forEach(function (t) { pool[t]--; });
      out.discard.push(id); out.picks.push({ types: o.slice(), wheres: wh });
    });
    return out;
  } };
};

// ---- Cartas con acciones libres: todo sale de la política aprendida (incluida la opción de no hacer nada) ----
function aiAreaV(S, side, a, cx, extra) { var f = aiAreaF(S, side, a, cx), v = new Array(AI_D).fill(0); for (var i = 0; i < 16; i++) v[i] = f[i]; if (extra) for (var k in extra) v[+k] = extra[k]; return v; }
AIH.goodLeadership = function (S, r, side, ai) {
  return { custom: function (choose) {
    var out = {}, cx = {}, sit = aiSitF(S, side), cands = [null], feats = [aiPad([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, sit[0], sit[1]])];
    for (var a = 0; a < N; a++) {
      if (!(cnt(S, a, 'FR') > 0 && cnt(S, a, 'RU') === 0)) continue;
      OT.forEach(function (t, ti) {
        if (!(S.blocks.FR[t] > 0)) return;
        var v = aiAreaV(S, side, a, cx); v[16 + ti] = 1; v[28] = 0; v[29] = sit[0]; v[30] = sit[1]; cands.push({ place: { area: a, type: t } }); feats.push(v);
      });
      S.areas[a].orders.filter(function (o) { return o.side === 'FR' && !o.done; }).forEach(function (o) {
        OT.forEach(function (t, ti) {
          if (t === o.type || !(S.blocks.FR[t] > 0)) return;
          var v = aiAreaV(S, side, a, cx); v[16 + ti] = 1; v[28] = 1; v[29] = sit[0]; v[30] = sit[1]; cands.push({ place: { area: a, type: t }, change: { area: a, id: o.id } }); feats.push(v);
        });
      });
    }
    var pk = cands[choose(side, 'glPlace', feats)];
    if (pk) { out.place = pk.place; if (pk.change) out.change = pk.change; }
    // reubicación de un líder (sin sus SP): también opcional
    var lids = Object.keys(S.leaders).filter(function (id) { return S.leaders[id].side === 'FR' && S.leaders[id].a >= 0; });
    var lc = [null], lf = [aiPad([1])];
    lids.forEach(function (id) { var L = S.leaders[id], v = new Array(AI_D).fill(0); v[0] = (D.leaders[id].vp || 0) / 5; v[1] = cnt(S, L.a, 'FR') / 10; v[2] = cnt(S, L.a, 'RU') / 10; v[3] = leadersIn(S, L.a, 'FR').length / 3; v[4] = sit[0]; lc.push(id); lf.push(v); });
    var lid = lc[choose(side, 'glLeader', lf)];
    if (lid) {
      var dc = [], df = [];
      for (var b = 0; b < N; b++) { if (b === S.leaders[lid].a) continue; var v2 = aiAreaV(S, side, b, cx); v2[20] = S.areas[b].orders.some(function (o) { return o.side === 'FR'; }) ? 1 : 0; dc.push(b); df.push(v2); }
      if (dc.length) out.leader = { id: lid, area: dc[choose(side, 'glDest', df)] };
    }
    return out;
  } };
};
AIH.garrison = function (S, r, side, ai) {
  return { custom: function (choose) {
    var cx = {}, sit = aiSitF(S, side), tos = [];
    for (var a = 0; a < N; a++) if (seniorLeader(S, a, 'RU') && inSupply(S, 'RU', a)) tos.push(a);
    var pool = []; Object.keys(S.units).forEach(function (id) { var u = S.units[id]; if (u.side === 'RU' && u.a >= 0 && leadersIn(S, u.a, 'RU').length === 0 && inSupply(S, 'RU', u.a)) pool.push(u); });
    if (!tos.length || !pool.length) return { units: [], to: -1 };
    var feats = [aiPad([1])], cands = [null];
    tos.forEach(function (a) { var v = aiAreaV(S, side, a, cx); v[20] = sit[0]; v[21] = pool.filter(function (u) { return garrisonPathOK(S, u.a, a); }).length / 5; cands.push(a); feats.push(v); });
    var to = cands[choose(side, 'garrDest', feats)];
    if (to === null) return { units: [], to: -1 };
    var picked = [], el = pool.filter(function (u) { return garrisonPathOK(S, u.a, to); });
    el.forEach(function (u) {
      if (picked.length >= 5) return;
      var v = aiAreaV(S, side, u.a, cx), w = aiAreaV(S, side, to, cx), f1 = new Array(AI_D).fill(0);
      for (var i = 0; i < 16; i++) { f1[i] = v[i]; f1[16 + i] = w[i]; } f1[32] = u.f ? 1 : 0; f1[33] = ['I', 'C', 'G', 'K', 'P', 'A'].indexOf(u.t) / 5; f1[34] = sit[0];
      if (choose(side, 'garrUnit', [aiPad([1]), f1]) === 1) picked.push(u.id);
    });
    return { units: picked, to: to };
  } };
};
AIH.newPosting = function (S, r, side, ai) {
  return { custom: function (choose) {
    var cx = {}, sit = aiSitF(S, side), out = [];
    Object.keys(S.leaders).filter(function (id) { return S.leaders[id].side === 'RU' && S.leaders[id].a >= 0 && inSupply(S, 'RU', S.leaders[id].a); }).forEach(function (id) {
      var L = S.leaders[id], dc = [L.a], df = [aiAreaV(S, side, L.a, cx, { 20: 1, 21: sit[0] })];
      for (var b = 0; b < N; b++) { if (b === L.a || !(cnt(S, b, 'RU') > 0) || !inSupply(S, 'RU', b)) continue; dc.push(b); df.push(aiAreaV(S, side, b, cx, { 21: sit[0] })); }
      if (dc.length < 2) return;
      var to = dc[choose(side, 'npDest', df)];
      if (to !== L.a) out.push({ leader: id, area: to });
    });
    return out;
  } };
};
AIH.chooseUnit = function (S, r, side, ai) { var TI = ['I', 'C', 'G', 'K', 'P', 'A']; return aiOne(r.options, r.options.map(function (id) { var v = new Array(AI_D).fill(0), u = S.units[id]; v[TI.indexOf(u.t)] = 1; v[8] = u.f ? 1 : 0; return v; }), 'chooseUnit'); };
AIH.removeFrOrder = function (S, r, side, ai) { var cx = {}; return aiOne(r.options, r.options.map(function (o) { var f = aiAreaF(S, side, o.area, cx), v = new Array(AI_D).fill(0); for (var i = 0; i < 16; i++) v[i] = f[i]; return v; }), 'removeFrOrder'); };
AIH.chooseAreas = function (S, r, side, ai) {
  var cx = {}, o = r.options.slice(), cands = [[]], feats = [aiPad([1])];
  for (var k = 0; k < 6; k++) {
    for (var i = o.length - 1; i > 0; i--) { var j = Math.floor(ai.rng() * (i + 1)); var x = o[i]; o[i] = o[j]; o[j] = x; }
    var sel = o.slice(0, Math.min(r.max || 1, o.length)), v = new Array(AI_D).fill(0);
    sel.forEach(function (a) { var f = aiAreaF(S, side, a, cx); for (var q = 0; q < 16; q++) v[q] += f[q] / sel.length; });
    cands.push(sel); feats.push(v);
  }
  return aiOne(cands, feats, 'chooseAreas');
};

// ---------- Agente ----------
function aiNewWeights() {
  // Valores iniciales (sesgo previo suave); el autoaprendizaje los modifica con la experiencia
  var W = {};
  ['moveForce', 'moveForceF'].forEach(function (k) {
    var f = aiW(W, 'FR', k); f[50] = -3; f[51] = -1.5; f[45] = 1.0; f[16] = 0.4; f[41] = 0.5; f[11] = 0.3; f[44] = 0.2;
    var r = aiW(W, 'RU', k); r[50] = -3; r[51] = -1.5; r[16] = 0.4; r[41] = 0.5; r[47] = -0.5; r[42] = 0.2;
  });
  return W;
}
function aiW(W, side, key) { var k = side + ':' + key; if (!W[k]) W[k] = new Float64Array(AI_D); return W[k]; }
function aiMakeRng(seed) { var s = seed >>> 0; return function () { s += 0x6D2B79F5; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function aiMakeAgent(opt) {
  var lv = AI_LEVELS[opt.level || 'medium'];
  var ai = { W: opt.W, rng: aiMakeRng(opt.seed || 1), log: [], T: opt.T !== undefined ? opt.T : lv.T, eps: opt.eps !== undefined ? opt.eps : lv.eps };
  function choose(side, key, feats) {
    var w = aiW(ai.W, side, key), n = feats.length, sc = new Array(n), mx = -1e9;
    for (var i = 0; i < n; i++) { var s = 0, f = feats[i]; for (var d = 0; d < AI_D; d++) s += w[d] * f[d]; sc[i] = s / ai.T; if (sc[i] > mx) mx = sc[i]; }
    var ps = new Array(n), z = 0; for (var i2 = 0; i2 < n; i2++) { ps[i2] = Math.exp(sc[i2] - mx); z += ps[i2]; }
    for (var i3 = 0; i3 < n; i3++) ps[i3] /= z;
    var idx;
    if (ai.rng() < ai.eps) idx = Math.floor(ai.rng() * n);
    else { var u = ai.rng(), c = 0; idx = n - 1; for (var i4 = 0; i4 < n; i4++) { c += ps[i4]; if (u <= c) { idx = i4; break; } } }
    if (n > 1) ai.log.push({ side: side, key: key, feats: feats, idx: idx, ps: ps, t: ai.S ? (ai.S.turnN || 0) : 0 });
    return idx;
  }
  ai.decide = function (S, r) {
    var side = r.side === 'ALL' ? 'FR' : r.side, h = AIH[r.k]; ai.S = S;
    if (!h) return randomPolicy(S, r);
    var o = h(S, r, side, ai);
    if (o === null) return randomPolicy(S, r);
    if (o.custom) return o.custom(choose);
    if (o.multi) {
      var out = []; o.multi.forEach(function (id) { var f0 = aiPad([1]), f1 = o.featF(id); var i = choose(side, 'startHand', [f0, f1]); if (i === 1) out.push(id); }); return out;
    }
    if (!o.cands.length) return randomPolicy(S, r);
    var idx = choose(side, o.key, o.feats);
    return o.cands[idx];
  };
  return ai;
}
// Aprendizaje: REINFORCE con línea base. reward en [-1,1] desde el punto de vista de 'side'.
function aiLearn(W, log, side, reward, baseline, lr, S) {
  var mine = log.filter(function (e) { return e.side === side; });
  if (!mine.length) return;
  var sgn = side === 'FR' ? 1 : -1, hist = S && S.vpHist, finalV = S ? (S.vp.side === 'FR' ? 1 : -1) * S.vp.n : 0;
  var step0 = lr / Math.sqrt(mine.length);
  mine.forEach(function (e) {
    var local = 0;
    if (hist && e.t) { var v0 = hist[e.t], v1 = hist[e.t + 1] !== undefined ? hist[e.t + 1] : finalV; if (v0 !== undefined) local = Math.max(-1, Math.min(1, sgn * (v1 - v0) / 4)); }
    var adv = 0.5 * (reward - baseline) + 0.5 * local;
    var step = step0 * adv;
    var w = aiW(W, side, e.key), n = e.feats.length, D = AI_D, avg = new Float64Array(D);
    for (var i = 0; i < n; i++) for (var d = 0; d < D; d++) avg[d] += e.ps[i] * e.feats[i][d];
    var f = e.feats[e.idx];
    for (var d2 = 0; d2 < D; d2++) { w[d2] += step * (f[d2] - avg[d2]); if (w[d2] > 6) w[d2] = 6; else if (w[d2] < -6) w[d2] = -6; }
  });
}
function aiSigned(S, side) { return (S.vp.side === side ? 1 : -1) * S.vp.n; }
function aiReward(S, side, start) {
  var win = S.winner ? (S.winner === side ? 1 : -1) : 0;
  var d = start === undefined ? aiSigned(S, side) / 10 : (aiSigned(S, side) - start) / 10;
  return Math.max(-1, Math.min(1, 0.4 * win + 0.6 * Math.max(-1, Math.min(1, d))));
}
function aiExport(W) { var o = {}; Object.keys(W).forEach(function (k) { o[k] = Array.prototype.map.call(W[k], function (x) { return Math.round(x * 1e4) / 1e4; }); }); return o; }
function aiImport(o) { var W = {}; Object.keys(o || {}).forEach(function (k) { W[k] = Float64Array.from(o[k]); }); return W; }

// ---------- Modelo del rival humano (imitación en línea) y entrenamiento contra su estilo ----------
// aiObserve: tras cada decisión del humano, un paso de regresión softmax sobre los mismos rasgos que usa la IA.
function aiObserve(S, r, ans, Hm, lr) {
  var h = AIH[r.k]; if (!h || !r.side || r.side === 'ALL') return 0;
  var side = r.side, sc = { W: {}, rng: aiMakeRng(7), log: [], T: 1, eps: 0, S: S }, o;
  try { o = h(S, r, side, sc); } catch (e) { return 0; }
  if (!o || !o.cands || o.cands.length < 2) return 0;
  var key = JSON.stringify(ans), idx = -1;
  for (var i = 0; i < o.cands.length; i++) if (JSON.stringify(o.cands[i]) === key) { idx = i; break; }
  if (idx < 0) return 0;
  var w = aiW(Hm, side, o.key), n = o.feats.length, D = AI_D, sc2 = new Array(n), mx = -1e9;
  for (var a = 0; a < n; a++) { var s = 0, f = o.feats[a]; for (var d = 0; d < D; d++) s += w[d] * f[d]; sc2[a] = s; if (s > mx) mx = s; }
  var z = 0; for (var b = 0; b < n; b++) { sc2[b] = Math.exp(sc2[b] - mx); z += sc2[b]; }
  var avg = new Float64Array(D); for (var c = 0; c < n; c++) for (var e2 = 0; e2 < D; e2++) avg[e2] += (sc2[c] / z) * o.feats[c][e2];
  var fc = o.feats[idx];
  for (var g = 0; g < D; g++) { w[g] += (lr || 0.35) * (fc[g] - avg[g]); if (w[g] > 6) w[g] = 6; else if (w[g] < -6) w[g] = -6; }
  return 1;
}
// Entrena a la IA (aiSide) jugando n partidas contra el modelo del humano; devuelve {wins, n}
function aiTrainVsModel(W, Hm, aiSide, scn, n, seed0, level, rules, base0) {
  var wins = 0, played = 0, base = base0 || 0, hs = OTHER[aiSide];
  for (var g = 0; g < n; g++) {
    var S = newState(scn, { seed: seed0 + g, rules: rules || {} }), st = (S.vp.side === aiSide ? 1 : -1) * S.vp.n;
    var a = aiMakeAgent({ W: W, level: level || 'hard', seed: seed0 + g * 3 + 1, T: 0.8, eps: 0.05 });
    var h = aiMakeAgent({ W: Hm, level: 'hard', seed: seed0 + g * 3 + 2, T: 0.7, eps: 0.03 });
    var ctl = {}; ctl[aiSide] = function (S, r) { return a.decide(S, r); }; ctl[hs] = function (S, r) { return h.decide(S, r); };
    try { runGame(S, ctl, 400000); } catch (e) { continue; }
    var R = aiReward(S, aiSide, st); aiLearn(W, a.log, aiSide, R, base, 1.0, S); base = 0.9 * base + 0.1 * R;
    played++; if (S.winner === aiSide) wins++;
  }
  return { wins: wins, n: played, base: base };
}
