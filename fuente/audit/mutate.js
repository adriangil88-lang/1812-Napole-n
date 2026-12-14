// Prueba de mutación: rompe una regla a propósito en una copia del motor y comprueba que el oráculo la detecta.
var fs = require('fs'), cp = require('child_process');
var src = fs.readFileSync(__dirname + '/../engine.js', 'utf8');
var M = [
  ['tabla atrición', "[3, '- - - - 1D 1D 2D']", "[3, '- - - - 1D 2D 2D']", 'ATT-TABLE'],
  ['tabla batalla', '[10, 13, 3]', '[10, 14, 3]', 'TAB-BATTLE'],
  ['sendero cuenta 1', 'c.track ? 2 : 1', 'c.track ? 1 : 1', 'ATT-DIST'],
  ['caballería en fortaleza', "if (u.t === 'C' && D.nodes[ctx.a].fortress) m *= 0.5;", '', 'BAT-CV'],
  ['Murat atrición', "size += 1;\n", "size += 0;\n", 'ATT-SIZE'],
  ['Tormasov atrición', "=== 'tormasov') size -= 2;", "=== 'tormasov') size -= 1;", 'ATT-SIZE'],
  ['dado FR cara 4', '{ v: 4, s: 1 }', '{ v: 3, s: 1 }', 'BAT-DIE'],
  ['invierno desde noviembre', "(sp.indexOf('winterInOctober') >= 0 && S.month >= 10)", "(sp.indexOf('winterInOctober') >= 0 && S.month >= 11)", 'WINTER|BAT-DIE|WEATHER'],
  ['clima verano', "summer: [-2, -1, 'RU-1', 0, 1, 1]", "summer: [-2, -1, 'RU-1', 0, 1, 2]", 'WEATHER'],
  ['líderes: estrellas Eugenio', '"stars":3,"vp":3,"battle":{"maxCards":3', '"stars":2,"vp":3,"battle":{"maxCards":3', 'LDR-DATA'],
  ['tabla PV (5-7 SP)', '[5, 7, 2]', '[5, 7, 1]', 'TAB-VP'],
  ['atrición simultánea (distancia tras bajas)', 'plan.push({ side: side, ar: ar, size: size, dist: dist, cell: cell });', 'plan.push({ side: side, ar: ar, size: size, dist: dist + 1, cell: cell });', 'ATT-DIST|ATT-TABLE'],
  ['PV bajas francesas /2', "var v = Math.floor(tot / 3);", "var v = Math.floor(tot / 2);", 'SCN-OBJ'],
  ['objetivo Moscú invierno', "key === 'winterTurnMoscowSupplied' && S.winter && moscowOccupiedSupplied(S)) { shiftVP(S, 'FR', v)", "key === 'winterTurnMoscowSupplied' && S.winter && moscowOccupiedSupplied(S)) { shiftVP(S, 'FR', v - 1)", 'SCN-OBJ', 400],
  ['reemplazo gratuito Kovno', "var fr = [{ area: area('Kovno'), t: 'I' }];", "var fr = [];", 'RES-FREE'],
  ['carta FR1 iniciativa 2', "def('FR1', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) { shiftInit(S, 'FR', 1);", "def('FR1', { m: ['ops'], can: function () { return true; }, fx: function* (S, side) { shiftInit(S, 'FR', 2);", 'CARD-INIT'],
  ['último turno esc.2', '"last":[9,5]', '"last":[9,4]', 'SCN-LAST|SCN-END'],
  ['mano inicial esc.4', '"hand":2,"dummy":true,"mayChoose":[5,7]', '"hand":1,"dummy":true,"mayChoose":[5,7]', 'SCN-HAND'],
  ['Retirada defensor sin restricción de conexión', 'if (entW.indexOf(c.to) >= 0 && entL.indexOf(c.to) < 0) return;', '', 'RET-OPT', 300, 32000],
  ['Retirada sin camino: mitad abajo', 'Math.ceil(fr.length / 2)', 'Math.floor(fr.length / 2)', 'RET-EXH', 400, 33000],
  ['Habilidad sin comandante', "if (seniorLeader(S, a, side) !== l) return [];", '', 'LDR-ABIL', 300, 34000],
  ['Rally sin fuente de suministro', "var bonus = S.areas[a].depot === side || D.nodes[a].supply === side;", "var bonus = S.areas[a].depot === side;", 'RAL-', 200, 35000],
  ['Incursión no elimina', "killUnit(S, u.id);\n  }\n}\nfunction depotLineOK", "}\n}\nfunction depotLineOK", 'RAID-ELIM', 200, 36000],
  ['Colocar depósito sin línea', "if (!special && !depotLineOK(S, side, a))", "if (false)", 'PD-', 200, 37000],
  ['RU49 no elimina agotado', "killUnit(S, uu.id); } } });", "} } });", 'CARD-FX', 250, 38000],
  ['FR40 retira depósitos ocupados', "S.areas[a].depot === 'FR' && cnt(S, a, 'FR') === 0) S.areas[a].depot = null; } } });", "S.areas[a].depot === 'FR') S.areas[a].depot = null; } } });", 'CARD-FX', 300, 39000],
  ['FR39 sin límite de área', "if (us.some(function (u) { return u.f; }) || us.length >= 2) cand.push(a);", "cand.push(a);", 'CARD-FX', 300, 40000],
  ['Líder no comandante (rally)', "seniorLeader(S, a, 'RU') === 'kutuzov'", "(S.leaders.kutuzov && S.leaders.kutuzov.a === a)", 'RAL-', 300, 41000],
  ['RU28 -2 por pista', 'ctx.cvAdd.FR -= 3 * tr', 'ctx.cvAdd.FR -= 2 * tr', 'BAT-CV-CARD', 600, 31000],
  ['muerte súbita a 21', 'if (S.vp.n >= 20) {', 'if (S.vp.n >= 21) {', 'SCN-SUDDEN|VP-'],
];
var out = [];
M.forEach(function (m) {
  var i = src.indexOf(m[1]); if (i < 0) { out.push([m[0], 'NO APLICABLE (texto no encontrado)']); return; }
  var mut = src.slice(0, i) + m[2] + src.slice(i + m[1].length); fs.writeFileSync(__dirname + '/../engine_mut.js', mut);
  var r = cp.spawnSync('node', [__dirname + '/oracle.js', String(m[4] || 120), String(m[5] || 4000)], { env: Object.assign({}, process.env, { ENGINE: '../engine_mut.js' }), encoding: 'utf8', timeout: 200000 });
  var txt = (r.stdout || '') + (r.stderr || ''); var re = new RegExp(m[3]); var det = re.test(txt.split('VIOLACIONES')[1] || '') || /ENGINE-EXC/.test(txt);
  out.push([m[0], det ? 'DETECTADA' : 'NO DETECTADA']);
});
try { fs.unlinkSync(__dirname + '/../engine_mut.js'); } catch (e) { }
out.forEach(function (o) { console.log(o[1].padEnd(28), o[0]); });
