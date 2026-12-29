import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8')
const exports={}
const memory=new Map()
let unavailable=false
const storage={getItem:k=>{if(unavailable)throw Error('blocked');return memory.get(k)??null},setItem:(k,v)=>{if(unavailable)throw Error('blocked');memory.set(k,v)}}
vm.runInNewContext(ts.transpileModule(read('lib/privacy-consent.ts'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports,URL,localStorage:storage,Date})
const {CONSENT_KEY,parseConsent,readConsent,persistConsent,redactPageview,privateYoutubeEmbed,shouldAvoidRuntimeCache}=exports
const plain=x=>JSON.parse(JSON.stringify(x))

test('absent, invalid, old version, extra account key and unavailable storage fail closed',()=>{
 memory.clear();assert.equal(readConsent(),null)
 for(const invalid of ['garbage','{}','null',JSON.stringify({version:0,analytics:true,externalMedia:true,decidedAt:1}),JSON.stringify({version:1,analytics:true,externalMedia:true,decidedAt:1,uid:'test'}),JSON.stringify({version:1,analytics:'true',externalMedia:false,decidedAt:1})])assert.equal(parseConsent(invalid),null)
 unavailable=true;assert.equal(readConsent(),null);assert.equal(persistConsent({analytics:true,externalMedia:true}),null);unavailable=false
})
test('opt-in and rejection are versioned, independent, per-origin local choice only',()=>{
 memory.clear();const accepted=persistConsent({analytics:true,externalMedia:false})
 assert.equal(accepted.analytics,true);assert.equal(accepted.externalMedia,false)
 assert.deepEqual(Object.keys(JSON.parse(memory.get(CONSENT_KEY))).sort(),['analytics','decidedAt','externalMedia','version'])
 assert.equal(readConsent().analytics,true)
 persistConsent({analytics:false,externalMedia:true});assert.equal(readConsent().analytics,false);assert.equal(readConsent().externalMedia,true)
 persistConsent({analytics:false,externalMedia:false});assert.equal(readConsent().externalMedia,false)
})
test('analytics only pageviews when allowed on explicit public routes, strip URL queries and deny sensitive/referrer paths',()=>{
 const origin='https://ajnliq128.com'
 const event={type:'pageview',url:origin+'/aria?utm_source=test'}
 assert.deepEqual(plain(redactPageview(event,origin+'/aria?example=anything',true)),{type:'pageview',url:origin+'/aria'})
 assert.equal(redactPageview(event,origin+'/aria',false),null)
 assert.equal(redactPageview({...event,type:'event'},origin+'/aria',true),null)
 for(const path of ['/aria/aria','/aria/session','/joziel/lumenfall','/aria/starlight-log','/juegos/fuego','/login','/registro','/api/aria/data','/unknown','/?login=true','/?next=/aria/aria','/#sensitive','/aria?token=secret']) {
  assert.equal(redactPageview({type:'pageview',url:origin+path},origin+'/aria',true),null,path)
  assert.equal(redactPageview(event,origin+path,true),null,path)
 }
 assert.equal(redactPageview({type:'pageview',url:'https://example.invalid/aria'},origin+'/aria',true),null)
})
test('YouTube uses existing ID only and no autoplay; off-domain or unexpected paths rejected',()=>{
 assert.equal(privateYoutubeEmbed('https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1'),'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')
 assert.equal(privateYoutubeEmbed('https://example.invalid/embed/dQw4w9WgXcQ'),null)
 assert.equal(privateYoutubeEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),null)
})
test('runtime cache exclusion before broad defaults protects private APIs and telemetry',()=>{
 const base='https://ajnliq128.com'
 for(const path of ['/api/aria/data','/_vercel/insights/script.js','/cdn-cgi/rum','/aria/aria','/aria/session','/login','/joziel/lumenfall','/burbuja','/juegos/fuego/aria-sala','/?token=secret'])assert.equal(shouldAvoidRuntimeCache(new URL(base+path),false),true,path)
 for(const url of ['https://static.cloudflareinsights.com/beacon.min.js','https://va.vercel-scripts.com/v1/script.js','https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ','https://i.ytimg.com/test.jpg'])assert.equal(shouldAvoidRuntimeCache(new URL(url),false),true,url)
 assert.equal(shouldAvoidRuntimeCache(new URL(base+'/assets/home/fuego.png'),false),false)
 assert.equal(shouldAvoidRuntimeCache(new URL(base+'/aria'),true),true)
 const sw=read('app/sw.ts');assert.ok(sw.indexOf('shouldAvoidRuntimeCache(url, request.headers.has("Authorization"))')<sw.indexOf('request.mode === "navigate"'))
})
test('root analytics not unconditional; preference and media are independently gated with no autoplay',()=>{
 const layout=read('app/layout.tsx'), provider=read('components/privacy-consent.tsx'),youtube=read('components/consented-youtube.tsx')
 assert.doesNotMatch(layout,/<Analytics\b/)
 assert.match(provider,/consent\?\.analytics && guest\.current && allowedLocation/)
 assert.match(provider,/readConsent\(\)\?\.analytics === true/)
 assert.match(youtube,/loaded && choices\.externalMedia && src/)
 assert.doesNotMatch(youtube,/allow="[^"]*autoplay/)
 assert.doesNotMatch(read('components/starlight-book.tsx'),/<iframe\b/)
 for(const file of ['components/home-account-options.tsx','components/character-menu.tsx','components/starlight-book.tsx'])assert.match(read(file),/<PrivacyPreferencesButton/)
})

test('compact choices keep provider details accessible in the technical document',()=>{
 const panel=read('components/privacy-consent.tsx'),technical=read('app/cookies/page.tsx')
 for(const k of ['privacyEssential','privacyAnalytics','privacyMedia']){
  assert.match(panel,new RegExp(`${k}Short`));assert.match(technical,new RegExp(`${k}Text`))
 }
 assert.match(panel,/href="\/cookies"/)
 for(const locale of ['es','en','pt','fr','it','de','ru','ja','ko','zh']) {
  const dict=JSON.parse(read(`lib/i18n/messages/${locale}.json`))
  for(const key of ['privacyBannerText','privacyEssentialShort','privacyAnalyticsShort','privacyMediaShort','privacyRevocationShort'])assert.doesNotMatch(dict[key],/Vercel|Firebase|YouTube/i)
  assert.match(dict.privacyEssentialText,/Firebase/i);assert.match(dict.privacyAnalyticsText,/Vercel/i);assert.match(dict.privacyMediaText,/YouTube/i)
 }
})
