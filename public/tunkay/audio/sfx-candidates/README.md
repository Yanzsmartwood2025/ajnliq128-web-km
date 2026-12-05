# Tunkay — candidatos de efectos de combate

Catálogo de los 11 MP3 originales subidos a GitHub el 4 de diciembre de 2026 (commit fe92ce0). Los nombres originales se conservan. Las rutas descriptivas de la tabla son alias conceptuales, no archivos adicionales. Cinco impactos de puño están conectados al motor en esta fase; los demás quedan reservados. Clasificación basada en los nombres y catálogo previo; verificar audición, niveles y licencia de cada fuente.

| Archivo original | Ruta relativa en esta carpeta | Uso propuesto | Duración |
|---|---|---|---:|
| freesound_community-kung-fu-punch-4-105262.mp3 | impacts/punch-kung-fu.mp3 | Puño de artes marciales | 1.10 s |
| freesound_community-whips01-94043.mp3 | aria/braid-whip.mp3 | Latigazo de trenza de Aria | 1.06 s |
| freesound_community-punch-in-the-air-81750.mp3 | nayla/drumstick-spin.mp3 | Giro repetitivo de baquetas; candidato | 8.45 s |
| dragon-studio-punch-431475.mp3 | impacts/punch-heavy-01.mp3 | Puño fuerte; revisar pico de volumen | 1.22 s |
| khoamthanh-hit3-566905.mp3 | impacts/hit-short-01.mp3 | Impacto corto | 0.53 s |
| eaglaxle-not-seriuos-kick-3-530804.mp3 | impacts/kick-light-01.mp3 | Patada ligera | 0.60 s |
| khoamthanh-kick-bright-medium-504170.mp3 | impacts/kick-medium-01.mp3 | Patada media | 0.82 s |
| khoamthanh-punch-sound-effect-7ehhx2evi5k-500092.mp3 | impacts/punch-heavy-02.mp3 | Puño fuerte alternativo | 1.15 s |
| freesound_community-big-punch-short-with-male-moan-83735.mp3 | voices/male-hit-grunt-01.mp3 | Impacto con gemido masculino; no usar como voz femenina | 0.53 s |
| universfield-punch-04-383965.mp3 | impacts/punch-short-01.mp3 | Puño corto alternativo | 1.06 s |

| alice_soundz-spin_300ms_03-224071.mp3 | specials/spin-short.mp3 | Giro corto, pendiente de audición y asignación | — |

## Primera fase: puñetazos
- Ligero, agachado y aéreo: alternar hit3, punch-04 y kung-fu-punch-4.
- Fuerte, gancho y contraataque: alternar dragon-studio-punch y khoamthanh-punch-sound-effect, con volumen moderado.
- El motor emite un evento por contacto confirmado con daño; no hay impacto nuevo al golpear al aire ni al bloquear. La voz existente permanece y el impacto antiguo se conserva como respaldo. No se cambian daño, alcance ni animaciones.
- El clip con gemido masculino no se activa como impacto común.

## Integración posterior
- Trenza: sincronizar látigo con extensión de la trenza, una vez por ataque.
- Baquetas: reproducir durante el giro y detener con fundido breve. No reproducir los 8.45 s completos en cada ataque.
- Impactos: disparar en contacto confirmado; separar esfuerzo, aire e impacto.
- Mantener voces individuales. El clip masculino incluye impacto y voz.
- Revisar niveles del puño fuerte 01. No reemplazar sonidos actuales hasta probar.
