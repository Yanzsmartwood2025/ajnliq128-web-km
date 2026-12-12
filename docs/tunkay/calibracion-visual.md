# Calibración del combate: base de La Flama Blanca

Base pública de referencia: `947fd2e`. Este pase ordena y prueba las rutas visuales; no sustituye sprites por dibujos nuevos ni cambia daño, botones, velocidad, física o ventanas de contacto.

## Dónde tocar cada cosa
- `fighter-tracks.mjs`: hojas y ritmo visual de Aria y Joziel. Black comparte las hojas de Joziel. El arte revisado tiene precedencia explícita: caída en el suelo, KO boca arriba, victoria, gancho, reacción, pose aérea y, por último, hoja normal. Si llega un estado sin hoja propia, usa reposo en vez de romper el dibujo.
- `aerial-approved.mjs`: los cuatro pares de hojas de salto y recuperación. Por hoja se registra una sola altura y una sola línea de apoyo para las dos orientaciones. El fotograma nunca reescala al personaje. Las filas derecha e izquierda son dibujos separados.
- `scene.mjs` compone la escena y tuerce la pose cuando corresponde. `nayla-fighter.mjs` y `lore-fighter.mjs` conservan su arte y sus secuencias específicas. `combat.mjs` es el dueño del movimiento, daño, ataque y recuperación; no lee los fotogramas del dibujo para decidir un golpe.

## Criterios de revisión
- Caminar, retroceder y correr: pies al ritmo del avance; al tocar borde, no correr en el sitio.
- Salto y doble salto: leer impulso, recogida, inversión del segundo impulso, apertura y apoyo con rodillas. Un golpe aéreo mantiene su recuperación aunque se vea el apoyo. Probar también salto corto, recuperación aérea con comando y caída normal sin comando.
- Contacto: distinguir inicio, fase activa y recuperación. La pausa al contacto no equivale al tiempo de reacción del rival; un golpe que falla no recibe pausa de impacto. Confirmar combo a corta distancia y ausencia de cancelación si falla o es bloqueado cuando la regla lo exige.
- Derrota: boca arriba y abajo en ambas direcciones. Lore apoya la cabeza boca abajo y conserva brazos extendidos boca arriba; Joziel boca arriba conserva piernas extendidas. Una derrota definitiva no se levanta.
- Entradas y celebración: dos reacciones de entrada, guardia durante el anuncio y victoria serena de Aria. Conservar trenza, tatuaje, caras y vestuario; nunca espejar un detalle asimétrico.

## Verificación
```sh
node scripts/check-tunkay-geometry.mjs
node --test tests/tunkay-*.test.mjs
```
En el juego, probar `tunkay/celebraciones.html` para cada una de Aria, Joziel, Nayla y Lore, por izquierda y derecha, y después los duelos Lore–Nayla y Joziel–Aria. La verificación de geometría protege las hojas originales; la prueba de calibración comprueba los ocho atlas aéreos y el anclaje de cada celda. Revisar primero la salida de las pruebas, luego repasar caras, extremidades y distancia de los golpes a velocidad real.

Referencias usadas: [temporización de ataques en Street Fighter V](https://game.capcom.com/cfn/sfv/column/131432?lang=en), [pausa de impacto y reacción](https://game.capcom.com/cfn/sfv/column/131545?lang=en), [ventaja de fotogramas](https://game.capcom.com/cfn/sfv/column/131611?lang=en) y [recuperación rápida](https://game.capcom.com/manual/sfv/en-us/page.html?cat=2&subcat=2). Sirven para separar conceptos y formular pruebas, no para copiar valores ni equiparar dibujos a pasos de simulación.
