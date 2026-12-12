# La Flama Blanca: cierre de la etapa de fluidez
12 de diciembre de 2026 · Lista para revisión privada. No es el lanzamiento público ni el modo Live.

## Cómo retomar
1. Abre la prueba directa, pulsa «Ver combate con sonido» y observa primero Lore–Nayla y luego Joziel–Aria. Los manda el juego, no es un video ni un resultado escrito.
2. La copia jugable está en este Site privado. La carpeta que se sirve es `dist/tunkay/`. El original del proyecto es `Yanzsmartwood2025/ajnliq128-web-km`, en `public/tunkay/`. No asumir que las mejoras privadas ya están en main o producción. Base del ensayo local: `4536f1254529d0a0024ed207167da210daf1c9b0`; comprobar diferencias contra el checkout actual antes de portar.
3. Haz los cambios de uno en uno. Valida cada luchadora y ambas orientaciones a velocidad normal, luego repite despacio. Conserva los originales y no publiques ni fusiones a producción sin una indicación posterior de Juan.

## Qué ya se probó en el juego
- Marcha y retroceso acompasados al desplazamiento: al bloquear contra un borde deja de caminar en sitio. La primera pisada al terminar un ataque aéreo tiene arte de aterrizaje sin eliminar la recuperación del golpe.
- Lore: nueve hojas revisadas, incluyendo el combo enlazado, daño aéreo, evasión y caída de espaldas. El combo de dos puños y patada no vuelve a reposo entre golpes. Se verificaron contactos .10/.21/.42 y que el lanzamiento no adopta pose de éxito si falla.
- Dos reacciones de arranque que alternan por puesto y ronda. Durante el anuncio, la guardia sigue moviéndose en vez de clavarse en un solo cuadro. No adelantar «FIGHT» ni abrir el control antes del anuncio.
- Las cuatro tienen un final de derrota boca arriba y otro boca abajo. Lore boca abajo ya deja la cabeza apoyada; boca arriba estira y relaja los brazos. Joziel boca arriba deja ambas piernas extendidas. En un KO final no entra la levantada; una caída normal sí conserva recuperación.
- Aria tiene una victoria serena de cuatro poses por sentido: baja los brazos, mano al pecho, pausa y se queda firme. Se quitó su baile; no se tocó la variante de teléfono ni las demás victorias.
- Joziel: 51 pares de hojas, 529 celdas auditadas. Su tamaño se calibra una vez por hoja y orientación, no por cuadro. Su salto vertical usa una sola hoja para no encogerse al pasar de un dibujo a otro. No redimensionar todo el cuerpo por el rectángulo de una pose (agachada, giro o caída se comprimen de forma natural).

## Qué se guarda como sprite y qué no se instala todavía
- Las ocho hojas nuevas de doble salto y recuperación aérea (dos por luchadora, ocho poses por orientación) están aprobadas como arte de referencia y guardadas con transparencia, pero no sustituyen las animaciones de esta pelea. Están en el paquete «Flama-Blanca-Sprites-Saltos-Lore-y-Aria.zip» entregado a Juan. Próxima etapa: integrar por separado y probar en combate. En el juego de hoy se ven las secuencias instaladas y comprobadas, no esas ocho hojas nuevas.
- Para cada cambio aprobado, conserva atlas WebP/PNG con alfa, nombre de movimiento, mapa de celdas y ambos sentidos independientes. El video no sustituye al archivo fuente. Cada hoja puede usar distinto tamaño de celda: lee su manifiesto.
- Aria: chaqueta y pantalón plateados y una sola trenza, en su lado original; no duplicarla. Joziel: usar la versión de este juego; tatuaje solo en el brazo derecho anatómico, nunca reflejarlo al izquierdo. Nayla y Lore conservan caras, proporciones y vestuario de sus sprites originales.
- Para el próximo pase aéreo: despegue desde los pies, segunda recogida con voltereta compacta, abrir antes de caer, doblar rodillas al apoyar y volver a guardia. Tras un golpe, reacción rápida con rodillas al pecho y brazos protegiendo, sin confundirla con el doble salto ni sustituir la caída normal cuando no se activa el comando.

## Mapa de archivos y prueba de regresión
- `main.mjs`, `fighter-entry.mjs`, `gesture-art.mjs`, `victory-motion.mjs`: arranques, guardias de anuncio y celebraciones.
- `scene.mjs`, `fighter-scale.mjs`, `gait-visual.mjs`, `jump-motion.mjs`: escala y fases visuales. `combat.mjs` conserva tiempos, daño, física, colisiones y ventanas.
- `lore-fighter.mjs`, `lore-review-pose.mjs`, `ko-motion.mjs`: variantes de caída y sus atlas. Lore frontal usa `lore-review-art/lore-138.webp` y supina `lore-review-art/lore-139.webp`. Joziel supina usa `sprites/joziel-ko-supine-{left,right}.webp`; Aria serena usa `gesture-art/aria-serena.webp`.
- `air-recovery.mjs`, `recovery-art.mjs`: recuperación rápida y punto de apoyo. No alterar la ventana del comando al cambiar un dibujo.
- Prueba caminar, frenar, borde de arena, salto simple, corto y doble, golpe aéreo acertado y fallado, combo, daño en aire, recuperación con y sin comando, las dos entradas y ambas derrotas. Comprueba que la escala de torso/cabeza no cambie al unir poses. Verifica que HP, tiempos, contacto y colisiones coincidan con la base antes de integrar.
- La muestra usa audio existente del juego. Los clips nuevos de ElevenLabs de prueba no se incluyeron en el enlace. No cargarlos al CDN o publicar hasta resolver el permiso de uso.
