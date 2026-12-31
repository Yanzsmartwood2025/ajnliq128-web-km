// Defense in depth. The server pins the raw bytes to a reviewed hash;
// the opaque iframe gets neither parent storage, tokens, nor external network.
import { validModelNonce } from './model-spec.mjs'
/** @param {string} raw @param {string} [modelNonce] @param {string} [hostOrigin] */
export function isolateDemoDocument(raw,modelNonce,hostOrigin=undefined){
  if(typeof raw!=='string'||raw.length>4_000_000||!/^\s*<!doctype html>/i.test(raw))throw Error('Invalid demo document')
  const withModel=modelNonce!==undefined
  if(hostOrigin!==undefined&&(!withModel||hostOrigin!=='https://ajnliq128.com'||/<meta\b[^>]*\bname\s*=\s*(?:"ajn-game-host-origin"|\x27ajn-game-host-origin\x27|ajn-game-host-origin(?:\s|\/?>))/i.test(raw)))throw Error('Invalid model host origin')
  if(withModel&&(!validModelNonce(modelNonce)||/<meta\b[^>]*\bname\s*=\s*(?:"ajn-game-asset-nonce"|\x27ajn-game-asset-nonce\x27|ajn-game-asset-nonce(?:\s|\/?>))/i.test(raw)))throw Error('Invalid model nonce')
  // Aria and existing non-model Nayla shells retain byte-for-byte existing CSP.
  // V13 only: allow GLTFLoader's local blob texture resources. No remote URLs.
  const policy="<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:"+(withModel?' blob:':'')+"; media-src data:; font-src data:; connect-src "+(withModel?"blob:":"'none'")+"; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'\"><meta name=\"referrer\" content=\"no-referrer\">"+(withModel?'<meta name="ajn-game-asset-nonce" content="'+modelNonce+'">':'')
  const hostMeta=hostOrigin===undefined?'':'<meta name="ajn-game-host-origin" content="'+hostOrigin+'">'
  if(/<head(?:\s[^>]*)?>/i.test(raw))return raw.replace(/<head(?:\s[^>]*)?>/i,tag=>tag+policy+hostMeta)
  if(/<html(?:\s[^>]*)?>/i.test(raw))return raw.replace(/<html(?:\s[^>]*)?>/i,tag=>tag+policy+hostMeta)
  throw Error('Invalid demo document')
}
