// Defense in depth. The server pins the raw bytes to a reviewed hash;
// the opaque iframe gets neither parent storage, tokens, nor network.
export function isolateDemoDocument(raw){
  if(typeof raw!=='string'||raw.length>4_000_000||!/^\s*<!doctype html>/i.test(raw))throw Error('Invalid demo document')
  const policy="<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; media-src data:; font-src data:; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'\"><meta name=\"referrer\" content=\"no-referrer\">"
  if(/<head(?:\s[^>]*)?>/i.test(raw))return raw.replace(/<head(?:\s[^>]*)?>/i,tag=>tag+policy)
  if(/<html(?:\s[^>]*)?>/i.test(raw))return raw.replace(/<html(?:\s[^>]*)?>/i,tag=>tag+policy)
  throw Error('Invalid demo document')
}
