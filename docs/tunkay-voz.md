# La Flama Blanca: locución del torneo

## Qué se encontró y qué se reutiliza

- **Concierto:** [arIA-LLM, arquitectura de voces](https://github.com/Yanzsmartwood2025/arIA-LLM/blob/main/docs/CONCERT_NATURAL_VOICES.md). Su dúo original en español es **Maia** (Deepgram Aura-2 Celeste) y **Noa** (Aura-2 Estrella). Ambos turnos pasan por [la ruta de voz privada del concierto](https://github.com/Yanzsmartwood2025/arIA-LLM/blob/main/src/app/api/voice/speak/route.ts), con autorización de operadora Firebase, y se reproducen de uno en uno. Se reaprovecha ese servicio; no hay una segunda copia de sus claves ni de su aplicación.
- **Muebles:** [PR de YAN’Z Smart Wood #1](https://github.com/Yanzsmartwood2025/yanzsmartwood/pull/1), aún abierto en la revisión. Su rama prepara Deepgram mediante los nombres de entorno `DEEPGRAM_API_KEY` y `DEEPGRAM_VOICE_MODEL`; el chat usa `GROQ_API_KEY`. Eso no prueba que estén activos en un entorno real. No se usó el sitio de muebles como proveedor ni se leyó/copió el valor de ninguna clave.
- **Google/Deepgram STT:** no hacen falta para narrar estados que ya emite el juego. No se solicita micrófono, no se habilitan otra API ni plan, y no se confirma gratuidad o cuota a partir de una variable de entorno. La comprobación real debe hacerse desde el panel de facturación autorizado, antes de habilitar esta conexión.

## Conexión opcional y segura

1. Verificar que el operador del concierto es el UID correcto y que la identidad Firebase de Tunkay pertenece al mismo proyecto. El servicio del concierto vuelve a validar el token y su `ARIA_LIVE_OPERATOR_UID`. Si no coinciden, **no** cambiar el UID de otro proyecto ni eludir ninguna validación.
2. Configurar el UID de operador en la configuración privada de Tunkay: `TUNKAY_LIVE_OPERATOR_UID` (o reutilizar el nombre `ARIA_LIVE_OPERATOR_UID` si ya existe en este proyecto). Habilitar `TUNKAY_CONCERT_VOICE_ENABLED=true` únicamente si se aceptó el uso de la cuota del concierto. El interruptor comienza apagado.
3. La interfaz puede enviar un token ID Firebase de corta duración, en memoria, al endpoint mismo origen `POST /api/tunkay/torneo/locucion`. El servicio verifica autenticación (incluida revocación) y el UID exacto; reenvía solo al endpoint fijo del concierto con redirecciones deshabilitadas. Las visitas públicas no pueden generar audio de proveedor. No se guarda el token ni se escribe en la URL.
4. Cuerpo JSON estricto: `speaker` (maia/noa), `cue` (intro/fight/hurt/lead/win/draw/ads/return/next/end), opcionalmente `fighter`, `opponent` (identificadores válidos del juego) y `hp` (entero). El servidor genera frases españolas delimitadas. No se envían comentarios de espectadores, texto libre, prompts o instrucciones a un proveedor.
5. La ruta devuelve audio solo al operador y `Cache-Control: private, no-store`. Tiene caché de audio temporal y límite local por instancia, no una garantía de cuota global. No bloquea la partida si la voz falta: hay voz en español del dispositivo o subtítulos según disponibilidad; no se debe saltar la pelea, forzar audio, empezar una transmisión real ni consumir otro proveedor como sustitución.

La voz sigue el estado real del juego para combate, poca vida, ventaja, victoria/empate, publicidad y regreso. Es un guion reactivo verificado, no acceso a los agentes musicales ni una conversación sin restricciones. Pruebas locales con proveedor/Firebase simulados:

```sh
node --test app/api/tunkay/torneo/locucion/service.test.mjs
```

Ensayo real pendiente con cuenta operadora autorizada y navegador Android: verificar contraste entre Maia y Noa, volumen, respuesta natural, que ambas se oigan en la fuente de captura elegida y que no se superpongan a los anuncios.
