# Tunkay — candidatos de efectos de combate

Catálogo de los 11 MP3 originales subidos a GitHub el 4 de diciembre de 2026 (commit fe92ce0). Los nombres originales se conservan. Las rutas descriptivas de la tabla son alias conceptuales, no archivos adicionales. Los 11 archivos están registrados en el banco de sonido; los 10 efectos sin voz se asignan a los luchadores actuales y el impacto con voz masculina se reserva para Beat. Clasificación basada en los nombres y catálogo previo; verificar audición, niveles y licencia de cada fuente.

| Archivo original | Ruta relativa en esta carpeta | Uso propuesto | Duración |
|---|---|---|---:|
| freesound_community-kung-fu-punch-4-105262.mp3 | impacts/punch-kung-fu.mp3 | Puño de artes marciales | 1.10 s |
| freesound_community-whips01-94043.mp3 | aria/braid-whip.mp3 | Latigazo de trenza de Aria | 1.06 s |
| freesound_community-punch-in-the-air-81750.mp3 | nayla/drumstick-spin.mp3 | Giro repetitivo de baquetas; activo | 8.45 s |
| dragon-studio-punch-431475.mp3 | impacts/punch-heavy-01.mp3 | Puño fuerte; revisar pico de volumen | 1.22 s |
| khoamthanh-hit3-566905.mp3 | impacts/hit-short-01.mp3 | Impacto corto | 0.53 s |
| eaglaxle-not-seriuos-kick-3-530804.mp3 | impacts/kick-light-01.mp3 | Patada ligera | 0.60 s |
| khoamthanh-kick-bright-medium-504170.mp3 | impacts/kick-medium-01.mp3 | Patada media | 0.82 s |
| khoamthanh-punch-sound-effect-7ehhx2evi5k-500092.mp3 | impacts/punch-heavy-02.mp3 | Puño fuerte alternativo | 1.15 s |
| freesound_community-big-punch-short-with-male-moan-83735.mp3 | voices/male-hit-grunt-01.mp3 | Impacto con gemido masculino; no usar como voz femenina | 0.53 s |
| universfield-punch-04-383965.mp3 | impacts/punch-short-01.mp3 | Puño corto alternativo | 1.06 s |
| alice_soundz-spin_300ms_03-224071.mp3 | specials/spin-short.mp3 | Giro corto en patadas y acrobacias | — |

## Integración de combate
- Ligero, agachado y aéreo: alternar hit3, punch-04 y kung-fu-punch-4.
- Fuerte, gancho y contraataque: alternar dragon-studio-punch y khoamthanh-punch-sound-effect. Compensar silencio inicial medido en los archivos originales.
- Patadas ligeras, barridos y slide: kick-light; fuertes, aéreas y giratorias: kick-medium. Solo en contacto con daño.
- Aria: látigo en la extensión de trenza y portal; mantener la voz de ataque e impacto por separado.
- Nayla: giro largo durante el vuelo y retorno de la baqueta, con volumen progresivo y fade al caer, recuperar o terminar. Sin lanzamiento genérico. Pausar y reiniciar limpia el bucle.
- Giro corto: patada giratoria, doble salto y esquivas con giro.
- Impacto con voz masculina: golpes fuertes recibidos por Beat cuando esté disponible como luchador; no se aplica a las mujeres.
- Mantener los sonidos anteriores como respaldo. No cambiar daño, alcance, hitstop ni sprites.
- La asignación de giro largo y corto es provisional según catálogo y análisis, falta confirmar por audición en combate y revisar licencias.
