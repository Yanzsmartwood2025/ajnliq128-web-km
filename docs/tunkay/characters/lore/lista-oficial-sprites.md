# Lista oficial de producción de sprites de Lore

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

## Bandas publicadas

El reposo tiene tres variantes. Caminar, caminar hacia atrás, correr, frenar, retroceder rápido y agacharse con levantada tienen una banda cada uno. Cada banda contiene cuatro poses por dirección. La fila superior mira a la derecha y la inferior a la izquierda. La cabeza y la mirada siguen la orientación de combate, incluso cuando Lore se desplaza hacia atrás.

El salto normal, el salto corto y el doble salto con voltereta usan una hoja por movimiento, con una tira independiente de cuatro fotogramas por dirección. Las tres hojas se conservan al doble de la resolución lógica para acercamientos de cámara.

El aterrizaje, el puño ligero y el puño fuerte conservan este formato. Cada hoja contiene cuatro poses por dirección.

14–16 y 22 tienen sus propias hojas de cuatro fotogramas por dirección. La barrida giratoria fuerte usa el control común de todos los peleadores. Consulta los [controles de combate](../../controles-de-combate.md).
