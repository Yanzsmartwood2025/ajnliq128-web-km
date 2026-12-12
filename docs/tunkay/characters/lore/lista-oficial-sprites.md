# Lista oficial de producción de sprites de Lore

Guía para retomar esta etapa: [relevo de fluidez, pruebas y archivos](../../guia-relevo-fluidez.md).

Referencia visual de cuerpo completo: [Lore](../../../../public/tunkay/brand/lore-full-body.webp).

## FASE I — MOVIMIENTOS BÁSICOS

1. Reposo con respiración natural (Idle).
2. Caminar con elegancia (Walk).
3. Caminar hacia atrás (Walk Backward).
4. Correr con fuerza y velocidad (Run).
5. Frenar después de correr (Run Stop).
6. Retroceso rápido (Backdash).
7. Agacharse y levantarse (Crouch).
8. Salto normal (Jump).
9. Salto corto de combate (Short Hop).
10. Doble salto con voltereta (Double Jump).
11. Aterrizaje (Landing).

## FASE II — ATAQUES FÍSICOS

12. Golpe de puño ligero (Light Punch).
13. Golpe de puño fuerte (Heavy Punch).
14. Patada ligera (Light Kick).
15. Patada alta fuerte (Heavy Kick).
16. Puñetazo estando agachada (Crouching Punch).
17. Patada baja o barrida (Low Kick).
18. Patada giratoria (Spinning Kick).
19. Patada en el aire (Air Kick).
20. Puñetazo en el aire (Air Punch).
21. Patada deslizante con las botas (Slide Attack).
22. Golpe ascendente de puño (Uppercut).
23. Combo de dos puños y una patada alta (Melee Combo).

## FASE III — DEFENSA Y EVASIÓN

24. Defensa de pie (Standing Guard).
25. Defensa agachada (Crouching Guard).
26. Rodar hacia adelante (Forward Roll).
27. Rodar hacia atrás (Backward Roll).
28. Esquivar inclinando el cuerpo (Dodge).
29. Contraataque (Counterattack).
30. Agarre y lanzamiento del enemigo (Throw).

## FASE IV — DAÑO Y RECUPERACIÓN

31. Reacción de dolor por golpe ligero (Light Hit).
32. Reacción de dolor por golpe fuerte (Heavy Hit).
33. Reacción de daño mientras está en el aire (Air Hit).
34. Caída boca abajo (Front Knockdown).
35. Caída de espaldas (Back Knockdown).
36. Levantarse después de caer boca abajo (Front Recovery).
37. Levantarse después de caer de espaldas (Back Recovery).
38. Derrota definitiva (KO).

## FASE V — PERSONALIDAD Y HABILIDADES

39. Gesto de pensamiento durante la inactividad (Thinking Idle).
40. Acomodarse el cabello durante la inactividad (Hair Adjustment).
41. Preparar los puños y adoptar una posición de combate (Combat Ready).
42. Entrada elegante al combate (Intro).
43. Celebración de victoria (Victory).
44. Recarga de energía con el cabello elevándose (Energy Charge).

## REGLAS OBLIGATORIAS PARA LOS 44 SPRITES

- Mantener el máximo realismo fotográfico.
- Conservar exactamente el rostro original.
- Mantener los ojos y el maquillaje de la referencia original de Lore.
- Respetar las proporciones humanas.
- Conservar la chaqueta blanca perlada entreabierta, la camiseta corta blanca opaca, la minifalda blanca plisada y los botines blancos hasta el tobillo.
- Mantener el cabello rubio recogido en dos mechones altos y los mechones sueltos alrededor del rostro, como en la referencia de Lore.
- Fila superior mirando hacia la derecha.
- Fila inferior mirando hacia la izquierda.
- No utilizar efecto espejo.
- Todos los fotogramas deben mostrar el cuerpo completo.
- Mantener dimensiones, escala y alineación uniformes.
- Dejar suficiente espacio entre cada fotograma.
- No permitir que los personajes se toquen.
- Fondo completamente transparente con canal alfa.
- Máxima resolución y nitidez.
- Sin textos, números, sombras, suelo ni efectos especiales.
- Los efectos de energía y partículas se implementarán mediante código.
- No convertir al personaje en muñeca, caricatura, anime ni figura de plástico.
- Cada movimiento debe tener una secuencia natural, coherente y fluida.

## Revisión de saltos y animación aérea · 12 de diciembre de 2026

Referencia de diseño, no calco de animaciones: [Capcom distingue salto neutro, hacia delante y hacia atrás](https://game.capcom.com/cfn/sfv/column/131382?lang=en). En [su explicación de la composición del ataque](https://game.capcom.com/cfn/sfv/column/131432?lang=en) separa preparación, actividad y recuperación. [Yoshinori Ono explica cómo Capcom afinó los arcos por personaje y por interacción con proyectiles](https://www.gamedeveloper.com/design/saving-street-fighter-yoshi-ono-on-building-street-fighter-iv-i-). No se encontró un conteo oficial de poses que debamos copiar. Los rangos de abajo son metas del equipo para La Flama Blanca, no fotogramas de simulación ni una promesa de más tiempo en el aire.

**Problema a corregir:** la figura no debe parecer arrastrada por el aire. El impulso tiene que salir de los pies, el torso y las piernas deben cambiar de forma durante el arco, y el contacto debe devolverle peso al cuerpo. Antes de generar intermedios, aprobar en silueta el impulso, punto alto y apoyo.

| Entrada existente | Poses clave por orientación, meta inicial | Qué debe verse |
| --- | --- | --- |
| #8 Salto normal, neutro | 8–10 | Carga corta de rodillas y cadera, empuje de pies, extensión breve, rodillas recogidas arriba, pies que buscan el suelo, contacto y regreso a guardia. El salto neutro no deriva lateralmente. |
| #8A / #8B Variantes del #8, avance y retroceso | 8–10 cada una | Inclinación y apoyo propios de la dirección. Al retirarse, la mirada permanece en combate. No usar el mismo cuerpo trasladado o invertido. No renumeran los 44 movimientos. |
| #9 Salto corto | 5–6 | Poco recorrido y silueta compacta; impulso y frenado breves. No es el salto normal acelerado. |
| #10 Doble salto con voltereta | 6–8 para el segundo impulso | Recoger rodillas, llevar talones hacia el cuerpo, cerrar la voltereta como una bolita, abrir antes de tocar tierra. No girar un cuerpo rígido ni estirar las piernas durante el giro. |
| #11 Aterrizaje | 4–5 | Pie de contacto en el instante real del suelo, rodillas absorben el peso y después vuelve la guardia. Aplicar también si termina con golpe, sin saltar la recuperación. |
| #19 Patada aérea / #20 Puño aéreo | 5–7 / 4–5 | Preparar, extender con silueta clara al impacto y retraer antes de apoyar. La pose activa coincide con el golpe; fallar no repite el impacto. |
| #33 Daño aéreo → #34 / #35 Caída → #36 / #37 Recuperación | 5–7 para reacción y transición; evaluar las caídas existentes | Desviar el cuerpo según el golpe y pasar a la caída correcta. Daño aéreo, aterrizaje normal y reacción rápida son estados distintos. |
| Puente aéreo de combo, solo donde ya esté permitido | Reutilizar poses aptas y añadir las transiciones que falten | La pose de salida de una acción debe preparar la siguiente. Sin salto a reposo, congelado ni reinicio de arco. Al fallar, recuperar normalmente. No crear cancelaciones nuevas por arte. |

**Dirección por luchadora (propuesta artística, no cambio de estadísticas):**
- **Lore, primero:** despegue elegante con peso en la cadera, voltereta compacta, abrir y plantar los botines; conservar cara, vestuario y silueta.
- **Aria:** subida limpia y controlada, recogida breve; su trenza continúa el movimiento y se asienta después del cuerpo.
- **Joziel:** impulso más brusco visualmente, caída firme y una sola trenza frontal; conservar el lado del tatuaje.
- **Nayla:** contrapeso claro de hombros y piernas; si lleva baquetas, deben acompañar el gesto sin teletransportarse entre poses.

**Instalación y prueba en pelea (pendiente de esta revisión):**
1. Auditar primero por luchadora y reutilizar solo cuadros que encajen. Hacer y aprobar el bloque de Lore antes de extrapolar al resto.
2. Ajustar las poses sobre la trayectoria real, con ritmo distinto al subir, llegar al punto alto y caer. Sin frenar artificialmente en el aire; separar el arco de la animación de pelo, ropa y efectos. Mantener punto de anclaje de la cadera en vuelo y pie firme en contacto.
3. Probar derecha e izquierda, neutro/avance/retroceso, salto corto, doble salto, golpe aéreo acertado y fallado, daño en el aire, borde de arena y contacto con el suelo. Grabar una pelea a velocidad normal y repetir el tramo lento para detectar pies flotantes, patinaje, cambios de tamaño o cortes de silueta.
4. Preservar controles, alturas, tiempos y colisiones en la primera pasada visual; si el arco real todavía se siente mal, probar una variante aparte y comparar alcance, respuesta y ventanas de combo antes de adoptarla. No corregir física duplicando cuadros.
5. Conservar ambas orientaciones independientes, fondo alfa y referencias oficiales. Los efectos y voces van aparte. Esta sección actualiza objetivos de producción; no implica instalación ni publicación de nuevos sprites.

### Lore · continuidad de despegue, giro y recuperación

- **#10, doble salto completo:** carga en el suelo → impulso de puntas → primera subida → segundo impulso con recogida → inversión de cabeza con las piernas cerradas → apertura en descenso → absorción con rodillas → guardia de pie. El giro solo ocurre cuando se activa el doble salto, no durante un salto simple.
- **#33R, reacción rápida tras golpe aéreo (variante, no renumera los 44):** retroceso por el golpe → rodillas al pecho y brazos de protección → recogida máxima → equilibrio → búsqueda de apoyo → primer pie toca → ambos pies y rodillas absorben → guardia de pie. Esta variante usa una recogida defensiva sin la voltereta del #10. Si no se activa la recuperación rápida en la ventana actual, sigue la caída normal #34/#35 y su levantada #36/#37; no recuperar automáticamente ni forzar aterrizaje visual antes del contacto real.
- **Material V2:** creados dos atlas WebP alfa de Lore, cada uno con 8 poses a la derecha y 8 a la izquierda, celdas de 384 px. Etiquetado histórico de los archivos de arte: en revisión de movimiento, aún no instalados: probar continuidad en ambos sentidos con una pelea real antes de reemplazar el arte en uso. Revisar la fase entre la recogida y la inversión en el doble salto, sin tocar tiempos ni colisiones.

### Aplicación a las cuatro luchadoras · revisión de sprites V2

Dos secuencias por personaje: doble salto completo (#10) y recogida defensiva tras un golpe aéreo (#33R). Cada secuencia tiene 8 poses por orientación. La versión de cierre usa estos atlas en los estados descritos, con el arte anterior como respaldo si falta un recurso.

- **Aria:** en los sprites anteriores de salto, gran parte del cambio era subir o bajar el cuerpo. En los nuevos se distinguen la pierna adelantada en el despegue, ambas rodillas al pecho durante el giro, la extensión al bajar y la flexión al apoyar. Antes de instalar, comprobar de cerca que su única trenza permanezca en el lado correcto y que no se confunda con el pelo suelto.
- **Joziel:** usar el modelo de la selección de La Flama Blanca, no mezclarlo con Lumenfall. Tatuaje comprobado contra ambos perfiles: en el brazo derecho anatómico; no trasladarlo al izquierdo cuando cambia de orientación. Si el derecho se oculta, el izquierdo queda limpio.
- **Nayla:** preservar cabello corto claro y conjunto negro. Marcar la transición entre una pierna de impulso, dos recogidas y apoyo, sin añadir accesorios fuera de su referencia.
- **Lore:** mantener los dos recogidos, botas y conjunto blanco; contrastar el giro compacto con la recogida sin voltereta de #33R.

Lista de prueba por luchadora: observar ambos sentidos de lado a lado, salto simple sin giro, doble salto con giro completo, recibir golpe sin recuperar y recibir golpe con la reacción rápida. Comprobar el retorno a pie y a guardia, sin retocar reglas de combate para disimular una pose.

### Arranque de pelea y derrota · revisión en copia privada

- **#42A y #42B, dos reacciones de arranque por luchadora.** Se conservan las dos variantes que ya alternaban por ronda y puesto. El anuncio no debe clavar a la luchadora en un cuadro fijo: al terminar cada reacción, pasa a los cuadros de guardia existentes hasta FIGHT, sin cambiar el momento de habilitar los controles. Queda anotado para un futuro pase de arte: revisar si hacen falta poses dibujadas entre cada gesto y su guardia; no contar cuadros repetidos como poses nuevas.
- **#38A, KO boca abajo.** Ceder al impacto, bajar hacia delante, apoyar manos o rodillas según su sprite y cerrar en el suelo. No reutilizar las poses de levantada en una derrota final.
- **#38B, KO boca arriba.** Para el lanzamiento hacia atrás, seguir la caída de espaldas y sostener la pose boca arriba al terminar. Reutilizar caídas direccionales existentes, no girar ni espejar un cuerpo boca abajo. Lore usa su hoja #35 para esta variante; Aria, Joziel y Nayla usan sus propias secuencias.
- Las caídas normales #34/#35 aún admiten #36/#37; #38A/#38B son variantes del KO final, sin renumerar el inventario. Mantener golpe y frase por separado del arte; en el KO sonoro, primero el grito y luego la frase, sin cambios de audio en esta pasada.

### Arte reutilizable y correcciones de pose final

- Cada animación que Juan apruebe se conserva como hoja de sprites con transparencia, celdas, orientación y secuencia verificables. El video es evidencia para revisar el movimiento, no sustituye al atlas ni implica que el arte esté instalado.
- Lore #38A: nueva pose final en ambos sentidos, con la cabeza abajo y apoyada, sin mirar hacia delante ni sostenerse en los codos. En producción se usa en la fase de contacto de las caídas frontales y al terminar un KO frontal. El KO boca arriba usa su propia hoja.
- Aria, victoria principal: cuatro poses de arte independiente por sentido. Baja los brazos, mano al pecho con un gesto breve y termina firme. Sin baile ni balanceo artificial; se conserva la variante de teléfono y no se retoca a las demás luchadoras.
- **#38B, pose final boca arriba:** Joziel descansa con las dos piernas extendidas y los talones bajos. Lore termina con los brazos y manos relajados a lo largo del cuerpo, no doblados ante la cara; se conserva su postura de piernas. Se dibujaron ambas orientaciones de cada luchadora, con el tatuaje de Joziel solo en su brazo derecho. El cambio es el último cuadro de la derrota de espaldas; los cuadros previos de la caída y el KO boca abajo no cambian.
- Las ocho hojas aprobadas de doble salto y recuperación aérea se conservaron como sprites y se probaron en los estados correspondientes de la versión de cierre.

### Joziel · escala consistente entre movimientos

Se inventariaron 102 archivos direccionales (51 pares, 529 celdas), además de los atlas separados de entrada, recuperación y gancho de práctica. No todas las poses deben tener la misma altura visible: agacharse, girar, rodar y caer conserva la flexión original. Solo se calibra la escala uniforme de una hoja y su orientación, tomando como referencia poses equivalentes; no se reescala cuadro por cuadro.

Se corrigieron discrepancias comprobables en el combo, la esquiva, los ataques aéreos y otras hojas que usaban diferente escala de origen. El salto vertical de Joziel usa una sola familia de sprites para no alternar tamaños al subir y bajar. Su aterrizaje y su guardia al recuperar mantienen la referencia del suelo. No se sustituyen caras, pelo, ropa ni tatuajes. Los archivos WebP originales quedan intactos; no cambian las demás luchadoras, Black, los tiempos, el daño ni las colisiones. Verificación en copia privada, sin publicar.

## Bandas publicadas (referencia del material existente)

El reposo tiene tres variantes. Caminar, caminar hacia atrás, correr, frenar, retroceder rápido y agacharse con levantada tienen una banda cada uno. Cada banda contiene cuatro poses por dirección. La fila superior mira a la derecha y la inferior a la izquierda. La cabeza y la mirada siguen la orientación de combate, incluso cuando Lore se desplaza hacia atrás.

El salto normal, el salto corto y el doble salto con voltereta usan una hoja por movimiento, con una tira independiente de cuatro fotogramas por dirección. Las tres hojas se conservan al doble de la resolución lógica para acercamientos de cámara.

El aterrizaje, el puño ligero y el puño fuerte conservan este formato. Cada hoja contiene cuatro poses por dirección.

14–16 y 22 tienen sus propias hojas de cuatro fotogramas por dirección. La barrida giratoria fuerte usa el control común de todos los peleadores. Consulta los [controles de combate](../../controles-de-combate.md).

En producción, la pose aprobada de caída boca arriba de Lore (#139) se usa desde el contacto y al iniciar la levantada; la frontal usa #138. Ver la [guía de relevo](../../guia-relevo-fluidez.md) para comprobar esta versión.
