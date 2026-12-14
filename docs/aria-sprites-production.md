# Producción de sprites de Aria

Antes de crear o actualizar **cada movimiento**, abre las referencias oficiales del [rostro y la trenza](aria/rostro.webp) y del [vestuario y cuerpo completo](aria/vestuario.webp). Usa ambas imágenes como referencias de generación. Compara el resultado con ellas y con el sprite de reposo vigente.

## Reglas de aceptación

- Realismo fotográfico, máxima nitidez, rostro original, ojos azules naturales y anatomía humana. Conserva la ropa plateada y las botas originales. Evita estilos de muñeca, anime, caricatura o plástico.
- Cabello largo y lacio, rubio platino con mechones rosas, azules y violetas. Una sola trenza con cuatro adornos turquesas, en la misma sien anatómica en cada fotograma. A la derecha queda visible cerca de la mejilla. A la izquierda queda en el lado lejano, con oclusión natural.
- Una fila mirando a la derecha arriba y una fila mirando a la izquierda abajo. Dibuja las dos direcciones por separado. Prohibido espejar cuadros, duplicar o trasladar la trenza.
- Cuerpo completo, escala y cámara constantes, separación suficiente. Cada secuencia debe tener poses y transiciones coherentes.
- Entrega fuente PNG RGBA con fondo de alfa cero, sin velo ni restos entre figuras. Sin letras, números, suelo, sombras ni efectos. La energía y las partículas se dibujan en el juego.
- Empaqueta los fotogramas en celdas de 192 × 192, por dirección, con pivote horizontal estable. Para todos los luchadores, calibra la bota de apoyo al borde inferior de la celda y verifica que toque el mismo suelo de colisión que usa el motor, incluyendo la altura del puente. Conserva la elevación de los cuadros que representan vuelo.
- Revisa sobre fondos claro y oscuro, compara la altura de reposo con Joziel, comprueba ambas direcciones en el juego y actualiza el estado aquí. Para una animación provisional, indica qué gesto reutiliza.

## Fase I · Movimientos básicos

- [x] 01. Reposo con respiración natural (Idle).
- [x] 02. Caminar con elegancia (Walk).
- [x] 03. Caminar hacia atrás (Walk Backward).
- [x] 04. Correr con fuerza y velocidad (Run).
- [x] 05. Frenar después de correr (Run Stop).
- [x] 06. Retroceso rápido (Backdash).
- [x] 07. Agacharse y levantarse (Crouch).
- [x] 08. Salto normal (Jump). Usa la flexión para preparar, la extensión para despegar y las rodillas recogidas cerca del punto alto.
- [x] 09. Salto corto de combate (Short Hop).
- [x] 10. Doble salto con voltereta (Double Jump). El primer salto hacia delante reutiliza las poses direccionales originales de esta voltereta; el salto vertical y el corto permanecen distintos.
- [x] 11. Aterrizaje (Landing).

## Fase II · Ataques físicos

- [x] 12. Golpe de puño ligero (Light Punch).
- [x] 13. Golpe de puño fuerte (Heavy Punch).
- [x] 14. Patada ligera (Light Kick).
- [x] 15. Patada alta fuerte (Heavy Kick).
- [x] 16. Puñetazo estando agachada (Crouching Punch).
- [x] 17. Patada baja o barrida (Low Kick).
- [x] 18. Patada giratoria (Spinning Kick).
- [x] 19. Patada en el aire (Air Kick).
- [x] 20. Puñetazo en el aire (Air Punch).
- [x] 21. Patada deslizante con las botas (Slide Attack).
- [x] 22. Golpe ascendente de puño (Uppercut).
- [x] 23. Combo de dos puños y una patada alta (Melee Combo).

## Fase III · Defensa y evasión

- [x] 24. Defensa de pie (Standing Guard).
- [x] 25. Defensa agachada (Crouching Guard).
- [x] 26. Rodar hacia adelante (Forward Roll).
- [x] 27. Rodar hacia atrás (Backward Roll).
- [x] 28. Esquivar inclinando el cuerpo (Dodge).
- [x] 29. Contraataque (Counterattack).
- [x] 30. Agarre y lanzamiento del enemigo (Throw).

## Fase IV · Daño y recuperación

- [x] 31. Reacción de dolor por golpe ligero (Light Hit).
- [x] 32. Reacción de dolor por golpe fuerte (Heavy Hit).
- [x] 33. Reacción de daño mientras está en el aire (Air Hit).
- [x] 34. Caída boca abajo (Front Knockdown).
- [x] 35. Caída de espaldas (Back Knockdown).
- [x] 36. Levantarse después de caer boca abajo (Front Recovery).
- [x] 37. Levantarse después de caer de espaldas (Back Recovery).
- [x] 38. Derrota definitiva (KO).

## Fase V · Personalidad y habilidades

- [x] 39. Gesto con teléfono plegable durante la inactividad (Phone Idle).
- [x] 40. Acomodarse el cabello durante la inactividad (Hair Adjustment).
- [x] 41. Preparar los puños y adoptar una posición de combate (Combat Ready).
- [x] 42. Entrada elegante al combate (Intro). En el saludo hablado, las dos filas y ambos lados del sprite original tienen capas de labios registradas; no hay cuadro independiente.
- [x] 43. Celebración de victoria (Victory). Baile y llamada se extienden con pasos y giros de entrada de las dos hojas aprobadas, poses frontales propias y balanceo alrededor del pie fijo. Se reutilizan celdas direccionales originales; no se espeja ni se vuelve a dibujar la trenza.
- [x] 44. Recarga de energía con el cabello elevándose (Energy Charge).

Las casillas marcadas indican secuencias propias montadas en el juego. Aria usa la guardia como pose provisional para parte de las acciones defensivas . Soltar la dirección después de correr inicia el frenado. Dos pulsaciones hacia atrás en menos de 260 ms activan el retroceso rápido, incluso con el joystick. Mantener atrás activa la caminata de retroceso o la guardia ante un ataque. En el mando o el joystick táctil, la inclinación parcial activa la caminata y la inclinación amplia activa la carrera. En teclado, usa Mayús con las flechas para caminar.

Aria hace un salto corto con abajo + salto o empujando el joystick en diagonal arriba. Abajo + ataque básico ejecuta un puñetazo agachado, abajo + patada ligera hace barrida y abajo + patada fuerte activa el giro. Abajo + avanzar + ataque básico activa el deslizamiento. En el aire, los botones de puño y patada usan sus ataques aéreos.

Nuevos controles de Aria: abajo + puño fuerte ejecuta el ascendente. Carga + patada fuerte encadena el combo. Carga + puño fuerte ejecuta el agarre de cerca. Abajo + proyectil esquiva en el sitio o rueda si se mantiene una dirección. Ataque básico justo después de bloquear activa el contraataque.

## Poderes de Aria

- Proyectil: esfera de 0 y 1 que se forma en la mano antes de salir y se desintegra al tocar al rival.
- Recarga: campo blanco con dígitos ascendentes y una esfera pequeña en la mano.
- Carga + proyectil en el suelo: ataque de trenza, con más alcance que el puño.
- Carga + proyectil en el aire: abre un portal alto y se balancea con la trenza hacia el otro lado del rival. Consume 20 de energía.

## Integración visual: trenza y escala

- La extensión de combate sigue puntos de referencia de la sien derecha en las celdas direccionales `spin` y `airhit`; en la vista izquierda la cabeza y el hombro ocultan el arranque. La trenza dibujada no reemplaza ni espeja los sprites originales. Sus 12 tramos visuales responden en cadena al impulso y a la recogida. El perfil en reposo, la sien, el anclaje del portal y el alcance de combate se mantienen.
- Alturas de referencia: Aria 175 cm, Nayla 178 cm, Joziel y Black 150 cm, Lore 170 cm. Beat tiene 190 cm como referencia de diseño; sigue en vista previa, sin hojas de combate. El escalado conserva el ancho propio de cada luchador y la flexión de las poses.

## Preparación en la selección (solo menú)

- [x] Aria: misma imagen oficial y dirección por lado; el movimiento del cabello, cuello y brazos se deriva de esos píxeles sin espejar la trenza. No se sustituye ninguna hoja del combate.
- [x] Contacto fijo de las botas, movimiento limitado a cabeza, torso y brazos. Retrato de enfrentamiento derivado de la misma imagen.
