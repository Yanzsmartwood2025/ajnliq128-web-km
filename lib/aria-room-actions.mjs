export function roomAction(text) {
  const line = text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
    .replace(/[^a-z ]/g,' ').trim().replace(/\s+/g,' ')
    .replace(/^(?:hola )?aria /,'').replace(/^(?:por favor |puedes )+/,'').replace(/ por favor$/,'')
  if (/^(?:camina|caminar|da (?:unos|dos|tres) pasos)(?: hacia adelante| un poco| un momento| por la habitacion)?$/.test(line)) return 'caminar'
  if (/^(?:salta|saltar|da un salto)$/.test(line)) return 'saltar'
  if (/^(?:mira|voltea|gira)(?: hacia)?(?: a| para)?(?: la)? (izquierda|derecha)$/.test(line)) return 'mirar-'+line.split(' ').at(-1)
  if (/^(?:pestanea|parpadea|cierra y abre los ojos)$/.test(line)) return 'parpadear'
  if (/^(?:asiente|mueve la cabeza (?:de arriba a abajo|hacia abajo))$/.test(line)) return 'asentir'
  if (/^(?:para|detente|quedate quieta)$/.test(line)) return 'quieta'
  return null
}
