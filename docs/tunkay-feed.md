# Comentarios y archivos del torneo en directo

## Qué funciona sin cuentas de redes

- El operador puede agregar comentarios moderados durante el ensayo. El panel los muestra como texto y conserva un historial acotado en memoria; no publica, da reacciones, inicia emisiones, ni guarda comentarios de espectadores en Supabase.
- `public/tunkay/tournament-feed.mjs` también permite incorporar un futuro adaptador de lectura previamente autorizado: `feed.push({source:'tiktok'|'youtube'|'facebook', id, author, text})`. La fuente externa necesita un ID estable; se desduplican eventos, se limitan nombre y mensaje y se quitan controles de texto. Renderizar siempre con `textContent`. No insertar comentarios en instrucciones de IA ni enviarlos a locución automática.

## Qué se puede reutilizar del concierto

- El [PR #662 de arIA-LLM](https://github.com/Yanzsmartwood2025/arIA-LLM/pull/662) sigue en borrador, **no fusionado**. El servidor consulta YouTube y Facebook y devuelve eventos recientes con nombre, tipo e ID; las locutoras agradecen sin leer el mensaje. Es la referencia más directa para las mismas pausas en Tunkay, no un servicio confirmado para integraciones. El PR no confirma las Estrellas de Facebook.
- **YouTube:** [Live Streaming API](https://developers.google.com/youtube/data/reference/rest/v3/liveChatMessages/streamList?hl=es). Para el flujo de la cuenta propietaria, verificar OAuth del canal y el chat ID del LIVE de prueba. No confundir una clave de catálogo con la autorización de un chat.
- **Facebook:** [Graph API, comentarios del vídeo en directo](https://developers.facebook.com/docs/graph-api/reference/live-video/comments/). Verificar permisos de lectura de la Página y su ID de LIVE; el token solo en el servidor. No asumir que también entrega Estrellas.
- **TikTok:** la conexión anterior mencionaba [TikFinity](https://tikfinity.zerody.one/es/tiktok/actionsandevents) como posible proveedor. Confirmar cuál está autorizado, qué campos entrega y ensayar en privado con un comentario de otra cuenta. No se confirmó una API estándar de TikTok LIVE que pueda sustituirlo. No copiar secretos de otro repositorio; configurar solo en el entorno servidor que corresponda.
- Si se habilita un puente, que se autentique con la cuenta de operación, solo lea del canal/directo autorizado, tenga expiración y no acepte URLs arbitrarias. La moderación y el botón de emisión quedan separados del puente.

## Publicidad y Storage

- No se localizó vídeo de publicidad en el repositorio Tunkay. `public/tunkay/flame-mark.mp4` es el video de marca del juego, no un anuncio. Usar el archivo propio/autorizado que el operador seleccione; si falla, mostrar una cortinilla y devolver el control al siguiente combate.
- El sitio ya dispone de Firebase Admin y de un adaptador **solo servidor** para el Supabase central en `lib/supabase-admin.ts`. La conexión llamada Ajnliq128 muestra `naylacore` activo y `Lore` inactivo; el repositorio no permite afirmar cuál se usa para los medios de este torneo. **No se creó bucket ni se cambió ningún proyecto en producción.**
- Tras confirmar proyecto y derechos del video: preparar un bucket privado de publicidad, permitir escrituras solo al operador autorizado vía servidor, validar tipo/tamaño, emitir URLs firmadas de corta duración y almacenar en la agenda solo ruta del objeto, título y duración. No usar el secreto de servicio como credencial de navegador. Si no hay archivo o caduca, el director debe continuar con la cortinilla local. No compartir los archivos ni los comentarios automáticamente con redes.
