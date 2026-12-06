// Comments are data supplied by an operator or a separately authorized adapter.
// This module intentionally has no network, storage, HTML rendering or publishing.
const SOURCES = new Set(['manual','tiktok','youtube','facebook'])
const INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/gu
const split = value => typeof Intl.Segmenter === 'function'
  ? Array.from(new Intl.Segmenter('es',{granularity:'grapheme'}).segment(value), part=>part.segment)
  : Array.from(value)
function plain(value, max){
  if(typeof value !== 'string') return ''
  // Bound before Unicode processing; retain joined emoji and valid accents.
  return split(value.slice(0,4096).normalize('NFC').replace(INVISIBLE,'').replace(/\s+/gu,' ').trim()).slice(0,max).join('')
}

export function createTournamentFeed({now=Date.now,limit=15}={}){
  const cap = Math.max(1,Math.min(30,Number.isSafeInteger(limit)?limit:15))
  const rows = [], ids = new Map()
  let seq = 0
  return {
    push(input){
      if(!input || typeof input!=='object' || Array.isArray(input)) return null
      const source = input.source??'manual'
      if(!SOURCES.has(source)) return null
      const text = plain(input.text,180)
      if(!text) return null
      const author = plain(input.author,40)||'Invitado'
      const provided = plain(input.id,90)
      if(source!=='manual'&&!provided) return null
      const id = provided ? source+':external:'+provided : 'manual:local:'+ ++seq
      if(ids.has(id)) return null
      const receivedAt=Number(now())
      if(!Number.isFinite(receivedAt)) return null
      const row=Object.freeze({id,source,author,text,receivedAt})
      ids.set(id,true)
      if(ids.size>cap*4)ids.delete(ids.keys().next().value)
      rows.push(row)
      if(rows.length>cap)rows.shift()
      return row
    },
    list:()=>rows.slice(),
    clear(){rows.length=0;ids.clear()},
  }
}
