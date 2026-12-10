// ===== 1812 Napoleon's Fateful March — motor: núcleo =====
var D = GDATA;
var N = D.nodes.length;
var ADJ = []; for (var i = 0; i < N; i++) ADJ.push([]);
D.edges.forEach(function (e) {
  ADJ[e[0]].push({ to: e[1], track: e[2], bridge: e[3] });
  ADJ[e[1]].push({ to: e[0], track: e[2], bridge: e[3] });
});
function conn(a, b) { var l = ADJ[a]; for (var i = 0; i < l.length; i++) if (l[i].to === b) return l[i]; return null; }
var BYNAME = {}; D.nodes.forEach(function (n) { BYNAME[n.name] = n.id; });
function area(name) { if (BYNAME[name] === undefined) throw new Error('area?' + name); return BYNAME[name]; }
var OTHER = { FR: 'RU', RU: 'FR' };
var SIDENAME = { FR: 'Francia', RU: 'Rusia' };
var TYPENAME = { I: 'Infantería', G: 'Guardia', C: 'Caballería', K: 'Cosaco', P: 'Prusiano', A: 'Austriaco' };
function isInf(t) { return t === 'I' || t === 'P' || t === 'A'; }   // infantería (rally x2)
function isCav(t) { return t === 'C' || t === 'K'; }
// Totales de contadores SP (de los .vsav del módulo): el pool es lo que no está en mapa ni en bajas
var TOTALS = { FR: { I: 112, C: 14, G: 4, P: 5, A: 6 }, RU: { I: 133, C: 14, K: 14 } };
var ORDER_COUNTS = {
  FR: { CP: 1, DF: 1, DM: 4, EV: 3, FG: 3, FM: 5, MA: 5, PD: 1, RA: 2 },
  RU: { DF: 2, CP: 2, CR: 2, DM: 4, EV: 4, FG: 2, FM: 4, MA: 5, PD: 1, RA: 2 }
};
var ORDER_NAME = { FM: 'Marcha forzada', CP: 'Patrullas de caballería', MA: 'Marcha', EV: 'Evadir', DF: 'Defender', RA: 'Reagrupar', CR: 'Incursión cosaca', PD: 'Colocar depósito', FG: 'Forrajeo', DM: 'Señuelo' };
var ORDER_SEQ = ['FM', 'CP', 'MA', 'EV', 'BATTLE', 'RA', 'CR', 'PD', 'ATT', 'LOC'];
var DEPOT_LIMIT = { FR: 7, RU: 14 };
var MONTHNAME = ['', 'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

// RNG determinista (mulberry32)
function rngNext(S) {
  S.seed = (S.seed + 0x6D2B79F5) | 0; var t = S.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function rollD6(S) { return 1 + Math.floor(rngNext(S) * 6); }
function shuffle(S, a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rngNext(S) * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

// ---------- Estado ----------
function newState(scnId, opts) {
  opts = opts || {};
  var scn = D.scenarios.filter(function (s) { return s.id === scnId; })[0];
  var S = {
    scn: scn, seed: (opts.seed === undefined ? 12345 : opts.seed) | 0, opts: opts, rules: opts.rules || {},
    month: scn.start[0], turn: scn.start[1], first: true, over: false, winner: null,
    vp: { side: scn.vpSide, n: scn.vp }, init: { side: scn.initiative[0], n: scn.initiative[1] },
    nextId: 1, units: {}, areas: [], leaders: {}, frCas: { I: 0, C: 0, G: 0, P: 0, A: 0 },
    hand: { FR: [], RU: [] }, draw: { FR: [], RU: [] }, discard: { FR: [], RU: [] }, removed: { FR: [], RU: [] },
    blocks: { FR: {}, RU: {} }, log: [], stats: { battles: 0 }, flags: { moscowTaken: false, moscowEverFR: false },
    turnFlags: {}, winter: false, ev: {}
  };
  for (var i = 0; i < N; i++) S.areas.push({ u: [], ld: [], depot: null, dev: 0, ctrl: 'RU', orders: [], bridgeAtk: {} });
  for (var sd in ORDER_COUNTS) for (var k in ORDER_COUNTS[sd]) S.blocks[sd][k] = ORDER_COUNTS[sd][k];
  // Reglas opcionales oficiales ("Official Additional Optional Rules"): Rusia empieza con 1 solo bloque de Rally hasta Nombramiento de Kutuzov (no en el escenario 6)
  if (S.rules.ruRally && scn.id !== 6) { S.blocks.RU.RA = Math.max(0, S.blocks.RU.RA - 1); S.ruRallyOut = true; }
  // despliegue
  var setup = scn.setupData;
  ['RU', 'FR'].forEach(function (sd) {
    setup[sd].forEach(function (e) {
      for (var t in e.units) for (var c = 0; c < e.units[t]; c++) addUnit(S, sd, t, true, e.area);
      for (var t2 in e.xunits) for (var c2 = 0; c2 < e.xunits[t2]; c2++) addUnit(S, sd, t2, false, e.area);
      if (e.depot) S.areas[e.area].depot = sd;
      e.leaders.forEach(function (l) { S.leaders[l] = { side: sd, a: e.area }; S.areas[e.area].ld.push(l); });
    });
  });
  for (var lid in D.leaders) if (!S.leaders[lid]) S.leaders[lid] = { side: D.leaders[lid].side, a: -1 }; // fuera (pool)
  var removeLeaders = [];
  (scn.special || []).forEach(function (s) { if (s.indexOf('removeLeaders:') === 0) removeLeaders = s.split(':')[1].split(','); });
  removeLeaders.forEach(function (l) { S.leaders[l].a = -2; });
  // devastación
  for (var aid in setup.dev) S.areas[+aid].dev = setup.dev[aid];
  // bajas francesas iniciales
  for (var tt in setup.frCas) S.frCas[tt] = setup.frCas[tt];
  // control inicial
  for (var a = 0; a < N; a++) { var f = frCount(S, a), r = ruCount(S, a); if (f > 0 && r === 0) S.areas[a].ctrl = 'FR'; }
  winterCheck(S);
  buildDecks(S);
  return S;
}
function winterCheck(S) {
  var sp = S.scn.special || [];
  S.winter = sp.indexOf('winterFromStart') >= 0 || (sp.indexOf('winterInOctober') >= 0 && S.month >= 10) || (S.month >= 10 && S.scn.id === 6);
}
function addUnit(S, side, t, fresh, a) {
  var u = { id: S.nextId++, side: side, t: t, f: fresh, a: a, mv: 0 };
  S.units[u.id] = u; S.areas[a].u.push(u.id); return u;
}
function killUnit(S, id, toCas) {
  var u = S.units[id]; if (!u) return;
  var l = S.areas[u.a].u; l.splice(l.indexOf(id), 1);
  if (u.side === 'FR' && toCas !== false) S.frCas[u.t]++;
  delete S.units[id];
}
function moveUnit(S, id, to) {
  var u = S.units[id]; var l = S.areas[u.a].u; l.splice(l.indexOf(id), 1); u.a = to; S.areas[to].u.push(id);
}
function unitsIn(S, a, side) { return S.areas[a].u.filter(function (id) { return !side || S.units[id].side === side; }).map(function (id) { return S.units[id]; }); }
function frCount(S, a) { return unitsIn(S, a, 'FR').length; }
function ruCount(S, a) { return unitsIn(S, a, 'RU').length; }
function cnt(S, a, side) { return unitsIn(S, a, side).length; }
function hasEnemy(S, a, side) { return cnt(S, a, OTHER[side]) > 0; }
function occupant(S, a) { var f = frCount(S, a), r = ruCount(S, a); return f && !r ? 'FR' : r && !f ? 'RU' : f && r ? 'BOTH' : null; }
function poolCount(S, side, t) {
  var tot = TOTALS[side][t] || 0, used = 0;
  for (var id in S.units) { var u = S.units[id]; if (u.side === side && u.t === t) used++; }
  if (side === 'FR') used += S.frCas[t] || 0;
  return tot - used;
}
function seniorLeader(S, a, side) {
  // Mando: más estrellas; en caso de empate manda el que eligió el jugador (S.areas[a].cmd), hasta que alguno salga y vuelva (reglamento, Seniority)
  var best = null, bs = -1;
  S.areas[a].ld.forEach(function (l) { if (S.leaders[l].side !== side) return; var st = D.leaders[l].stars; if (st > bs) { bs = st; best = l; } });
  var c = S.areas[a].cmd && S.areas[a].cmd[side];
  if (c && S.areas[a].ld.indexOf(c) >= 0 && S.leaders[c].side === side && D.leaders[c].stars === bs) return c;
  return best;
}
function leadersIn(S, a, side) { return S.areas[a].ld.filter(function (l) { return !side || S.leaders[l].side === side; }); }
function isOffmapFor(a, side) { var o = D.nodes[a].offmap; return o && o !== side; } // zona fuera de mapa del otro bando: prohibido
function logmsg(S, m) { S.log.push(m); if (S.log.length > 400) S.log.shift(); }

// ---------- VP e iniciativa ----------
function shiftVP(S, side, n) {
  if (n <= 0 || S.suddenDeath) return;   // muerte súbita: la partida termina al instante, el marcador ya no se mueve
  if (S.vp.side === side) S.vp.n += n;
  else { S.vp.n -= n; if (S.vp.n < 0) { S.vp.side = side; S.vp.n = -S.vp.n; } else if (S.vp.n === 0) { /* en 0: se conserva el lado hasta cruzar */ } }
  if (S.vp.n >= 20) { S.vp.n = 20; S.over = true; S.winner = S.vp.side; S.suddenDeath = true; }
  logmsg(S, 'PV: ' + SIDENAME[side] + ' +' + n + ' → ' + SIDENAME[S.vp.side] + ' ' + S.vp.n);
}
// Iniciativa 1..4 ; bajar de 1 voltea
function shiftInit(S, side, n) {
  for (var i = 0; i < n; i++) {
    if (S.init.side === side) { if (S.init.n < 4) S.init.n++; }
    else { if (S.init.n > 1) S.init.n--; else { S.init.side = side; S.init.n = 1; } }
  }
}
var VP_SHIFT = [[0, 1, 0], [2, 4, 1], [5, 7, 2], [8, 11, 3], [12, 999, 5]];
function vpShiftFor(elim) { for (var i = 0; i < VP_SHIFT.length; i++) if (elim >= VP_SHIFT[i][0] && elim <= VP_SHIFT[i][1]) return VP_SHIFT[i][2]; return 0; }
var BATTLE_TABLE = [[0, 2, 0], [3, 5, 1], [6, 9, 2], [10, 13, 3], [14, 17, 4], [18, 22, 5], [23, 27, 6], [28, 33, 7], [34, 9999, 8]];
function battleLosses(cv) { if (cv < 0) return 0; for (var i = 0; i < BATTLE_TABLE.length; i++) if (cv >= BATTLE_TABLE[i][0] && cv <= BATTLE_TABLE[i][1]) return BATTLE_TABLE[i][2]; return 0; }
// Dados de batalla
var DIE = {
  FR: [{ v: -1 }, { v: -1, w: 1 }, { v: 2 }, { v: 2 }, { v: 3 }, { v: 4, s: 1 }],
  RU: [{ v: -2 }, { v: 1 }, { v: 1 }, { v: 1, d: 1 }, { v: 2 }, { v: 3 }]
};
function dieValue(S, side, face, defender) { var f = DIE[side][face]; if (f.w && !S.winter) return 0; if (f.s && S.winter) return 0; if (f.d && !defender) return 0; return f.v; }
// Clima (1..6)
var WEATHER = { summer: [-2, -1, 'RU-1', 0, 1, 1], winter: [-1, 0, 'FR+1', 1, 2, 3] };
function weatherValue(S, side, die) {
  var v = (S.winter ? WEATHER.winter : WEATHER.summer)[die - 1];
  if (typeof v === 'number') return v;
  if (v === 'RU-1') return side === 'RU' ? -1 : 0;
  return side === 'FR' ? 1 : 0; // 'FR+1' (invierno: -, 0 si ruso / +1 si francés)
}
