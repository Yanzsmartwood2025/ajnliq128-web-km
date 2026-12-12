# La Flama Blanca: cierre de la etapa de fluidez
12 de diciembre de 2026 · Cierre de la etapa para el juego público en Vercel. La copia aislada privada se conserva como respaldo. El modo Live no se modifica.

## Cómo retomar
1. Abre la prueba directa, pulsa «Ver combate con sonido» y observa primero Lore–Nayla y luego Joziel–Aria. Los manda el juego, no es un video ni un resultado escrito.
2. En Vercel: [Lore–Nayla](https://ajnliq128.vercel.app/tunkay/index.html?combate=lore-nayla&v=flama-integral-r4) y [Joziel–Aria](https://ajnliq128.vercel.app/tunkay/index.html?combate=joziel-aria&v=flama-integral-r4). El código está en `public/tunkay/` en `Yanzsmartwood2025/ajnliq128-web-km`. La base anterior al cierre fue `4536f1254529d0a0024ed207167da210daf1c9b0`.
3. Haz los cambios de uno en uno. Valida cada luchadora y ambas orientaciones a velocidad normal, luego repite despacio. Conserva los originales y no publiques ni fusiones a producción sin una indicación posterior de Juan.

## Qué ya se probó en el juego
- Marcha y retroceso acompasados al desplazamiento: al bloquear contra un borde deja de caminar en sitio. La primera pisada al terminar un ataque aéreo tiene arte de aterrizaje sin eliminar la recuperación del golpe.
- Lore: nueve hojas revisadas, incluyendo el combo enlazado, daño aéreo, evasión y caída de espaldas. El combo de dos puños y patada no vuelve a reposo entre golpes. Se verificaron contactos .10/.21/.42 y que el lanzamiento no adopta pose de éxito si falla.
- Dos reacciones de arranque que alternan por puesto y ronda. Durante el anuncio, la guardia sigue moviéndose en vez de clavarse en un solo cuadro. No adelantar «FIGHT» ni abrir el control antes del anuncio.
- Las cuatro tienen un final de derrota boca arriba y otro boca abajo. Lore boca abajo ya deja la cabeza apoyada; boca arriba estira y relaja los brazos. Joziel boca arriba deja ambas piernas extendidas. En un KO final no entra la levantada; una caída normal sí conserva recuperación.
- Aria tiene una victoria serena de cuatro poses por sentido: baja los brazos, mano al pecho, pausa y se queda firme. Se quitó su baile; no se tocó la variante de teléfono ni las demás victorias.
- Joziel: 51 pares de hojas, 529 celdas auditadas. Su tamaño se calibra una vez por hoja y orientación, no por cuadro. Su salto vertical usa una sola hoja para no encogerse al pasar de un dibujo a otro. No redimensionar todo el cuerpo por el rectángulo de una pose (agachada, giro o caída se comprimen de forma natural).

## Qué se guarda como sprite y cómo se usa
- Los ocho atlas nuevos de doble salto y recuperación aérea (dos por luchadora y ocho poses por orientación) están en `public/tunkay/aerial-approved/` y en el ZIP entregado a Juan. `aerial-approved.mjs` selecciona poses del atlas según la fase del motor: despegue, recogida, inversión, apertura, apoyo y guardia. No altera el estado de combate. Si falta un recurso, conserva el sprite anterior.
- Para cada cambio aprobado, conserva atlas WebP/PNG con alfa, nombre de movimiento, mapa de celdas y ambos sentidos independientes. El video no sustituye al archivo fuente. Cada hoja puede usar distinto tamaño de celda: lee su manifiesto.
- Aria: chaqueta y pantalón plateados y una sola trenza, en su lado original; no duplicarla. Joziel: usar la versión de este juego; tatuaje solo en el brazo derecho anatómico, nunca reflejarlo al izquierdo. Nayla y Lore conservan caras, proporciones y vestuario de sus sprites originales.
- Para el próximo pase aéreo: despegue desde los pies, segunda recogida con voltereta compacta, abrir antes de caer, doblar rodillas al apoyar y volver a guardia. Tras un golpe, reacción rápida con rodillas al pecho y brazos protegiendo, sin confundirla con el doble salto ni sustituir la caída normal cuando no se activa el comando.

## Mapa de archivos y prueba de regresión
- `main.mjs`, `fighter-entry.mjs`, `gesture-art.mjs`, `victory-motion.mjs`: arranques, guardias de anuncio y celebraciones.
- `scene.mjs`, `fighter-scale.mjs`, `gait-visual.mjs`, `jump-motion.mjs`: escala y fases visuales. `combat.mjs` conserva tiempos, daño, física, colisiones y ventanas.
- `lore-fighter.mjs`, `lore-review-pose.mjs`, `ko-motion.mjs`: variantes de caída y sus atlas. En knockdowns, KO de ronda y KO final, Lore frontal usa `lore-review-art/lore-138.webp` y supina `lore-review-art/lore-139.webp`. Joziel supina usa `sprites/joziel-ko-supine-{left,right}.webp`; Aria serena usa `gesture-art/aria-serena.webp`.
- `air-recovery.mjs`, `recovery-art.mjs`: recuperación rápida y punto de apoyo. No alterar la ventana del comando al cambiar un dibujo.
- Prueba caminar, frenar, borde de arena, salto simple, corto y doble, golpe aéreo acertado y fallado, combo, daño en aire, recuperación con y sin comando, las dos entradas y ambas derrotas. Comprueba que la escala de torso/cabeza no cambie al unir poses. Verifica que HP, tiempos, contacto y colisiones coincidan con la base antes de integrar.
- La muestra usa audio existente del juego. Los clips nuevos de ElevenLabs de prueba no se incluyeron en el enlace. No cargarlos al CDN o publicar hasta resolver el permiso de uso.

## Revisión integral de producción
- [Pruebas de animaciones](https://ajnliq128.vercel.app/tunkay/celebraciones.html?v=flama-integral-r4): seleccionar luchadora y orientación. Probar las dos entradas, doble salto, recuperación aérea, ambas caídas de la primera ronda y victorias. Usa el mismo motor y render que el duelo; no es un video.
- Las caídas de Lore llaman sus dos atlas aprobados en ronda y KO final. Joziel usa su hoja de piernas extendidas al quedar boca arriba, también en rondas y caídas normales. Aria y Joziel usan su pose frontal de derrota cuando se les acaba la vida en una ronda, no la pose frontal de una luchadora consciente. Nayla mantiene sus dos caídas direccionales ya instaladas. No cambian daño, controles, ventana de recuperación ni resultado del encuentro.
- Aria conserva la victoria principal serena en ambos sentidos. Entra por el menú nuevo o el enlace de arriba, no por el ensayo privado anterior.
- Las variantes de arte no aprobadas y los clips de voz de prueba se conservan fuera de producción. El alcance de esta fusión es la etapa de animación ya revisada, no modelos de Blender ni variantes descartadas.
