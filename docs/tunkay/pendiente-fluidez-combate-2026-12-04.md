# Tunkay — pendiente de fluidez del combate

Fecha: 4 de diciembre de 2026. Retomar a partir del 10 de diciembre de 2026, cuando Juan vuelva a disponer de tokens. No se autoriza regenerar todos los sprites ni cambiar el combate con este documento.

## Referencia aprobada
Video de Mortal Kombat 1, Scorpion vs Sub-Zero: https://youtu.be/0HEE78L_CnA . Fragmento compartido por Juan de aproximadamente 31 s: salto hacia adelante con mortal y rodillas recogidas; gancho ascendente; barrida giratoria a ras de suelo; encadenamiento aéreo. Usar como referencia de movimiento, no copiar arte ni audio del juego.

## Auditoría de partida
En main, commit 04efd5c41349fa466373d84012efa462bc2abe74, combat.mjs y scene.mjs: salto normal, salto corto, doble salto con voltereta, uppercut, low-spin, golpes aéreos y reglas básicas de cadenas ya implementados. No hay estado específico de mortal completo en el primer salto. La barrida fuerte tiene hoja de cuatro poses por dirección; el gancho usa cuatro poses por dirección. La calidad visual de cada hoja aún requiere inspección. Black comparte recursos de Joziel. Lore, Aria, Nayla y Joziel tienen renderizadores/recursos que deben revisarse individualmente.

## Tareas aprobadas para retomar
- [ ] Inventariar y abrir las hojas reales antes de generar arte; registrar por personaje y dirección poses existentes y ausentes.
- [ ] Salto mortal hacia delante en el primer salto direccional, sin exigir doble salto. Mantener salto vertical/corto y doble salto diferenciados. Flexión, despegue, recogida de rodillas, giro compacto, apertura y aterrizaje. Objetivo orientativo 8–12 poses por dirección; reutilizar las existentes si son adecuadas.
- [ ] Gancho ascendente (abajo + puño fuerte; teclado abajo+V): guardia baja, impulso, extensión vertical, recuperación. Mirando derecha levanta brazo derecho; mirando izquierda levanta brazo izquierdo. Mantener rostro, vestuario, trenza y tatuaje correctos; no espejo indiscriminado. Sin saltar como parte del gancho. Sincronizar impacto y lanzamiento del rival.
- [ ] Barrida giratoria baja (abajo + patada fuerte; teclado abajo+N): cuerpo bajo, giro de cadera, pierna extendida cerca del piso, vuelta y recuperación. Objetivo orientativo 8 poses por dirección. No confundir con patada giratoria alta ni barrida simple. Conservar derribo y bloqueo bajo.
- [ ] Encadenar gancho -> lanzamiento -> salto -> puño/patada aérea -> caída/recuperación. Input buffer, ventanas de cancelación, hitstop breve, hitstun, gravedad y límites de juggle para evitar bucles infinitos no intencionales. No volver a idle entre ataques enlazados. Sin IA ni llamadas API por fotograma.
- [ ] Mantener pivote/escala, línea de suelo, hitbox/hurtbox e impacto coherentes, cadencia variable por fase, render 60 FPS cuando sea viable. Probar móvil, teclado y mando, ambos lados, cada luchador y recuperación tras fallo/bloqueo.
- [ ] Registrar evidencias visuales y pruebas; publicar solo tras comprobar el resultado. No regenerar los 44 movimientos.

## Prioridad actual separada
Clasificar efectos de sonido por evento y personaje; reutilizar el audio local y lógica determinista. Evaluar Deepgram para comandos por voz y/o comentarista accesible, fuera del bucle de combate. No implica integrar una API ni usar créditos todavía.
