import models from './models.mjs'
import relayModels from './relay-models.mjs'

const modules={
 '01':[
  ['Toda ruta empieza con una puerta. La de Joziel no promete un regreso.','Este umbral abre el recorrido de prueba de la primera puerta.'],
  ['Every path starts at a door. Joziel’s door makes no promise of return.','This threshold opens the first door’s preview route.']],
 '02':[
  ['No todo lo que aguarda abajo quiere que Joziel siga avanzando.','El calabozo es el primer descenso de esta ruta.'],
  ['Not everything waiting below wants Joziel to keep going.','The dungeon is the first descent on this route.']],
 '03':[
  ['A veces las cornisas no señalan el camino. Son el camino.','El barranco conecta con el puente bajo el aguacero.'],
  ['Sometimes the ledges do not mark the way. They are the way.','The ravine connects to the bridge in the rain.']],
 '04':[
  ['Escucha el puente. A veces el mundo avisa antes de moverse.','El puente de madera conecta dos alturas del barranco.'],
  ['Listen to the bridge. Sometimes the world warns you before it moves.','The wooden bridge connects two heights of the ravine.']],
 '05':[
  ['El borde de abajo guarda más silencio que el de arriba.','La repisa es un paso inferior del recorrido.'],
  ['The ledge below keeps its silence better than the one above.','The shelf provides a lower passage through this part of the route.']],
 '06':[
  ['Desde aquí se ve más lejos. Eso no significa que se vea mejor.','Este mirador está en el ramal del bosque.'],
  ['You can see farther from here. That does not mean you can see better.','This lookout sits on the forest branch of the route.']],
 '07':[
  ['Joziel puede llegar más alto de lo que parece. La pregunta es cuánto puede sostenerse allí.','Este tramo sube por bloques y cornisas.'],
  ['Joziel can climb higher than it seems. How long can she hold on?','This section climbs through blocks and ledges.']],
 '08':[
  ['Mira la mano que encuentra el borde. Después, lo que le cuesta sostenerse.','La reja de hierro sirve para ensayar agarre y ascenso.'],
  ['Watch the hand find the edge. Then watch what it costs her to hold on.','The iron gate room lets us test grabbing and climbing.']],
 '09':[
  ['Mover una palanca es sencillo. Saber qué despierta es otra cosa.','La sala de mecanismos comunica con la puerta de roble.'],
  ['Moving a lever is easy. Knowing what it wakes is another thing.','The mechanism room links to the oak gate.']],
 '10':[
  ['La madera oculta lo que el hierro deja entrever.','La puerta de roble está en el corredor defensivo.'],
  ['Wood hides what iron lets you glimpse.','The oak gate is part of the defensive passage.']],
 '11':[
  ['No todo descenso sigue una escalera.','Aquí comienza el acceso al pozo.'],
  ['Not every descent follows a staircase.','This is the approach to the well.']],
 '12':[
  ['Escucha las cadenas antes de mirar hacia abajo.','El pozo conecta niveles en vertical por las cadenas.'],
  ['Listen to the chains before you look down.','The well joins levels vertically through the chains.']],
 '13':[
  ['Hay lugares que parecen una pausa porque todavía no pasa nada.','El vestíbulo subterráneo enlaza las salas interiores.'],
  ['Some places feel like a pause because nothing has happened yet.','The underground vestibule links the inner rooms.']],
 '14':[
  ['No sabemos quién dejó esto así. Quizá sea mejor no preguntarlo.','El laboratorio alquímico es una cámara lateral.'],
  ['We do not know who left this here. Perhaps it is better not to ask.','The alchemy laboratory is a side chamber.']],
 '15':[
  ['Bajo el agua Joziel mide dos distancias: la que le falta y la que puede respirar.','En la cisterna probamos flotación, nado y oxígeno.'],
  ['Underwater Joziel measures two distances: how far remains and how far she can breathe.','The cistern is where we test floating, swimming and oxygen.']],
 '16':[
  ['El agua ya quedó atrás. El silencio no.','Este módulo está en el ramal interior de la primera puerta.'],
  ['The water lies behind us. The silence does not.','This module sits on the inner branch of the first door.']],
 '17':[
  ['Aquí todavía prefiero mirar el camino detrás de Joziel.','Este tramo continúa por las cámaras interiores.'],
  ['Here I would still keep an eye on the way behind Joziel.','This section continues through the inner chambers.']],
 '18':[
  ['Eso que ves parece piedra. Dejémoslo en parece.','El castillo central conecta varios ramales. La figura todavía duerme.'],
  ['What you see looks like stone. Let us leave it at looks.','The central castle links several branches. The figure is still asleep.']],
 '19':[
  ['Hay caminos que te llevan al punto de partida, pero nunca igual.','Esta sala queda en el ramal exterior de la ruta interior.'],
  ['Some paths bring you back to the beginning, but never quite the same.','This room sits on the outer branch of the inner route.']],
 '20':[
  ['La torre cambia la perspectiva, no lo que acecha al otro lado.','En la Torre del Umbral corregimos el apoyo al subir desde el borde.'],
  ['The tower changes the view, not what waits on the other side.','At the Threshold Tower we corrected the footing on the climb.']],
}
const fixed={
 es:{
  sample:['Soy Luciana. En Lumenfall, lo que calla una puerta habla más que sus bisagras.','Soy Emilia. Esta es una prueba: aquí verás cómo estamos construyendo Lumenfall.'],
  intro:['Bienvenidos a AJNLIQ128. Hoy seguimos a Joziel en Lumenfall, un juego en desarrollo. Desde La Flama Blanca, nuestras voces cruzan a esta pesadilla.','Aquí comienza la prueba de Lumenfall con Joziel, en AJNLIQ128 y con las comentaristas de La Flama Blanca. Veremos el juego en desarrollo sin revelar todos sus secretos.'],
  return:['Volvemos a Lumenfall. En este bosque el silencio nunca es señal de calma.','Terminó la pausa. Regresamos a Lumenfall y al juego que seguimos construyendo.'],
  outro:['Gracias por acompañar a Joziel. Lumenfall todavía guarda puertas que hoy no vamos a abrir.','Gracias por ver cómo avanza Lumenfall. Cerramos esta prueba, no la historia.'],
 },
 en:{
  sample:['I’m Luciana. In Lumenfall, what the door keeps quiet says more than its hinges.','I’m Emilia. This is a preview of how we are building Lumenfall.'],
  intro:['Welcome to AJNLIQ128. Today we follow Joziel into Lumenfall, a game still in development. The voices of La Flama Blanca cross into this nightmare.','This is the Lumenfall preview, with Joziel on AJNLIQ128 and the hosts of La Flama Blanca. We will see the game in development without revealing every secret.'],
  return:['We are back in Lumenfall. Here, silence does not mean the forest is calm.','The break is over. We are back to Lumenfall and the game we are building.'],
  outro:['Thank you for keeping Joziel company. Lumenfall still has doors we will not open today.','Thank you for watching Lumenfall take shape. We are closing the preview, not the story.'],
 },
}
const actionLines={
 es:{
  jump:['Joziel se impulsa. En este lugar, hasta el vacío exige atención.','Joziel acaba de saltar. Fíjate en cómo toma impulso.'],
  door:['Joziel cruza la puerta. Lo que queda atrás no siempre desaparece.','Joziel atravesó una puerta. Ahora veremos el espacio al otro lado del umbral.'],
  hit:['Ese golpe alcanzó a Joziel. Aquí, confiarse cuesta.','Joziel recibió un impacto. Mira cómo cambia su ritmo al encajar el golpe.'],
  defeat:['Joziel derrotó a un enemigo. La pesadilla no ha terminado.','Joziel venció a su oponente. Ahora puede seguir por el módulo.'],
 },
 en:{
  jump:['Joziel pushes off. Here, even empty space demands attention.','Joziel just jumped. Watch how she gains momentum.'],
  door:['Joziel crosses the door. What she leaves behind does not always disappear.','Joziel crossed a door. Now we can see the space on the other side.'],
  hit:['That hit reached Joziel. Getting careless costs her here.','Joziel took a hit. Watch how her rhythm changes on impact.'],
  defeat:['Joziel defeated an enemy. The nightmare is not over.','Joziel overcame her opponent. Now she can continue through the room.'],
 },
}
const actionCues=new Set(Object.keys(actionLines.es))
const roomCueSet=new Set(['module',...actionCues])
const cueSet=new Set(['sample','intro','hello','return','outro',...roomCueSet])
const fields=new Set(['speaker','voice','locale','cue','moduleId'])
const voiceSet=new Set(models)
export const allowedNarrationVoice=(voice,locale)=>typeof voice==='string'&&voiceSet.has(voice)&&voice.endsWith('-'+locale)
export const voiceModelIds=Object.freeze([...voiceSet])
const relayVoiceSet=new Set(relayModels.filter(id=>voiceSet.has(id)))
export const relayVoiceIds=Object.freeze([...relayVoiceSet])
export const allowedRelayVoice=voice=>relayVoiceSet.has(voice)
export function resolveLumenNarration(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||
    Object.keys(input).some(k=>!fields.has(k)))return null
 const {speaker,voice,locale,cue,moduleId=null}=input
 if((speaker!=='story'&&speaker!=='build')||(locale!=='es'&&locale!=='en')||
    !cueSet.has(cue)||!allowedNarrationVoice(voice,locale))return null
 const role=speaker==='story'?0:1
 let line
 if(roomCueSet.has(cue)){
  if(typeof moduleId!=='string'||!Object.hasOwn(modules,moduleId))return null
  line=cue==='module'?modules[moduleId][locale==='es'?0:1][role]:actionLines[locale][cue][role]
 }else{
  if(moduleId!==null)return null
  line=fixed[locale][cue==='hello'?'intro':cue][role]
 }
 // Both choices contain the same project-owned fact, never user-provided text.
 // Gemini may choose framing; it may not write or change the fact.
 const lead=locale==='es'?(role===0?'Escucha. ':'En esta prueba. '):(role===0?'Listen closely. ':'In this preview. ')
 return Object.freeze({speaker,voice,locale,cue,moduleId,variants:Object.freeze([line,lead+line])})
}
