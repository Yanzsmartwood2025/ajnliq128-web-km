// Defense in depth. The server pins the raw bytes to a reviewed hash;
// the opaque iframe gets neither parent storage, tokens, nor external network.
import { validCinematicNonce } from './cinematic-spec.mjs'
import { validModelNonce } from './model-spec.mjs'
/** @param {string} raw @param {string} [modelNonce] @param {string} [hostOrigin] @param {string} [cinematicNonce] @param {string} [saveNonce] */
export function isolateDemoDocument(raw,modelNonce,hostOrigin=undefined,cinematicNonce=undefined,saveNonce=undefined){
  if(typeof raw!=='string'||raw.length>4_000_000||!/^\s*<!doctype html>/i.test(raw))throw Error('Invalid demo document')
  const withModel=modelNonce!==undefined
  if(hostOrigin!==undefined&&(!withModel||hostOrigin!=='https://ajnliq128.com'||/<meta\b[^>]*\bname\s*=\s*(?:"ajn-game-host-origin"|\x27ajn-game-host-origin\x27|ajn-game-host-origin(?:\s|\/?>))/i.test(raw)))throw Error('Invalid model host origin')
  if(withModel&&(!validModelNonce(modelNonce)||/<meta\b[^>]*\bname\s*=\s*(?:"ajn-game-asset-nonce"|\x27ajn-game-asset-nonce\x27|ajn-game-asset-nonce(?:\s|\/?>))/i.test(raw)))throw Error('Invalid model nonce')
  if(cinematicNonce!==undefined&&(!validCinematicNonce(cinematicNonce)||withModel||/<meta\b[^>]*\bname\s*=\s*(?:"ajn-aria-cinematic-nonce"|\x27ajn-aria-cinematic-nonce\x27|ajn-aria-cinematic-nonce(?:\s|\/?>))/i.test(raw)))throw Error('Invalid cinematic nonce')
  if(saveNonce!==undefined&&(!/^[a-f0-9]{48}$/.test(saveNonce)||/<meta\b[^>]*\bname\s*=\s*(?:"ajn-game-save-nonce"|\x27ajn-game-save-nonce\x27|ajn-game-save-nonce(?:\s|\/?>))/i.test(raw)))throw Error('Invalid save nonce')
  const saveMeta=saveNonce===undefined?'':'<meta name="ajn-game-save-nonce" content="'+saveNonce+'">'
  // Aria and existing non-model Nayla shells retain byte-for-byte existing CSP.
  // V13 only: allow GLTFLoader's local blob texture resources. No remote URLs.
  const policy="<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:"+(withModel?' blob:':'')+"; media-src data:; font-src data:; connect-src "+(withModel?"blob:":"'none'")+"; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'\"><meta name=\"referrer\" content=\"no-referrer\">"+(withModel?'<meta name="ajn-game-asset-nonce" content="'+modelNonce+'">':'')
  const hostMeta=hostOrigin===undefined?'':'<meta name="ajn-game-host-origin" content="'+hostOrigin+'">'
  const cinematic=cinematicNonce===undefined?'':'<meta name="ajn-aria-cinematic-nonce" content="'+cinematicNonce+'">'
  if(/<head(?:\s[^>]*)?>/i.test(raw))return raw.replace(/<head(?:\s[^>]*)?>/i,tag=>tag+policy+hostMeta+cinematic+saveMeta)
  if(/<html(?:\s[^>]*)?>/i.test(raw))return raw.replace(/<html(?:\s[^>]*)?>/i,tag=>tag+policy+hostMeta+cinematic+saveMeta)
  throw Error('Invalid demo document')
}
