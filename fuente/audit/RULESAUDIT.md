# Auditoría con oráculo independiente — 1812 Napoleon's Fateful March

Ejecutar: `node audit/oracle.js <partidas> <semilla>` · mutaciones: `node audit/mutate.js`.
El oráculo no reutiliza código del motor: recalcula desde las tablas/reglas del Living Rules 1.1 y las tarjetas de líder.

## Cubierto (partidas IA vs IA y política aleatoria, 6 escenarios)
Tablas (batalla, PV, atrición, dados), PV y marcador, movimiento (velocidades, Platov, Alexander), clima y invierno,
atrición (distancia simultánea, tamaño modificado, Tormasov/Murat, forrajeo, desbordamiento), batalla sin cartas
(CV, dado, pérdidas, fortaleza, Riga, Defender, ganador, empates), persecución, PV por eliminados, iniciativa.
Mutaciones: 12/12 detectadas.

## Violaciones reales corregidas en el motor
Atrición simultánea; Tormasov (−2) y Murat (+1) en atrición; mando de Platov (solo caballería/cosacos, límite 4 SP);
Alexander debe moverse con otro líder; elección de comandante en empates de estrellas.

## Falsos positivos del oráculo (corregidos)
Modelo de pérdidas reales (1 por SP fresco), distancia con nodos fuera de mapa, Riga −1 rusas, Retaguardia obstinada (FR30/RU23).

## Ampliación (9-dic, 2ª pasada)
- Preparación de los 6 escenarios: `audit/parse_setup.py` extrae las tablas del PDF del playbook y `audit/cmp_setup.py` las compara con el motor (unidades, agotados, depósitos, líderes): 0 diferencias.
- Escenario (oráculo): inicio, último turno, PV/iniciativa inicial, mano, cartas retiradas, mazos por estación (verano/invierno), objetivos de fin de turno y de escenario, ganador, muerte súbita.
- Fase de recursos: reemplazos gratuitos, reemplazos adicionales (forma, lugar, suministro), carta del mes.
- Cartas: efectos de PV/iniciativa de 9 cartas (FR1, FR2, FR3, FR15, RU2, RU15, RU20, RU22, RU48) y pila final (retirada/descarte) de toda carta jugada.
- Real corregido: tras muerte súbita el marcador de PV quedaba descender de 20 a 19 (ahora se congela).
- Mutaciones: 18/19 detectadas; la de «Moscú en invierno» no se activa en 400 partidas (situación rarísima).

## Sin verificar de forma independiente
Resto de efectos de cartas (≈95; solo PV/iniciativa y pilas están auditados), tamaño de mano durante la partida, evasión/retirada/rally/incursión/depósitos,
habilidades de líder no listadas. Ambigüedades documentadas: orden forrajeo/+1 desbordamiento, persistencia del control.

## Rendimiento
≈3,5 s por 60 partidas; 600 partidas ≈ 35 s.

## 3.ª pasada (9-dic, "Verifícalo con el oráculo")
Cubierto ahora (0 violaciones en semillas 5000–31000, 600 partidas c/u):
- ~30 cartas de batalla: rango de valor de combate (BAT-CV-CARD) y modificadores de pérdidas (BAT-LOSS-CARD), incl. RU28 (−3 por conexión de pista), RU32+FR16 (+1 extra), FR36 (×2 hasta 3 infantes, también con SP recuperado por FR50), fortaleza +1 con recuperación FR33/FR50.
- Fallos reales del motor corregidos: «Defender» exigía infantería fresca; FR28/RU33 sin comprobar infantería/duplicar; FR33 recuperaba antes del CV en vez de antes de asignar pérdidas; FR35 (recuperación tras la batalla) no estaba implementada; FR33/FR35/FR50 elegían ellos el SP (ahora elige el jugador, la IA por aprendizaje); muerte súbita seguía moviendo PV.
- Falsos positivos del oráculo corregidos: campo `track` ausente, RU28 usaba las conexiones del rival, RU32+FR16.
Mutaciones: 20 detectadas salvo «objetivo Moscú invierno» (necesita ≥400 partidas) y combinaciones raras (RU32+FR16, FR36 con ≥3 infantes) no detectables en barridos cortos.
Sin verificar aún: ~60 cartas no de batalla (órdenes, colocación, movimiento de líderes, depósitos/atrición), tamaño de mano durante la partida, evasión/retirada/incursión/depósitos, habilidades de líder no listadas, y las dos ambigüedades (SP prusiano/austriaco como infantería en reemplazos; orden de forrajeo vs +1 de desbordamiento), que siguen documentadas con la interpretación de diseño.
