export const GAME_SAVE_HEADER="X-AJN-Game-Save"
export const ARIA_V28_SAVE_PIN=Object.freeze({"version":"V28","path":"/v1/aria/v28.html","bytes":3991631,"sha256":"6be153286f5e33497cbf97554dc30604fb88badadfef02607974a19f01b5ec76"})
export const NAYLA_V20_SAVE_PIN=Object.freeze({"version":"V20","path":"/v1/nayla/v20.html","bytes":3397198,"sha256":"4d61797443c363c4635075270d1afe758d912b87010a5bede88cc816fe3ad486"})
export const enabledNaylaV20=entry=>Object.entries(NAYLA_V20_SAVE_PIN).every(([k,v])=>entry?.[k]===v)
export const enabledAriaV28=entry=>Object.entries(ARIA_V28_SAVE_PIN).every(([k,v])=>entry?.[k]===v)
export const GAME_SAVE_PINS=Object.freeze({aria:ARIA_V28_SAVE_PIN,nayla:NAYLA_V20_SAVE_PIN})
export const enabledGameSave=(game,entry)=>game==="aria"&&enabledAriaV28(entry)||game==="nayla"&&enabledNaylaV20(entry)
