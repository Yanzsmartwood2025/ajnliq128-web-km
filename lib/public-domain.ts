// The actual browser origin is authoritative. Cloudflare apex rewrites the
// upstream request hostname to the Vercel alias, so server-side host checks
// cannot distinguish the two origins and can redirect the apex to itself.
const PUBLIC_AJN_ROUTES=new Map([
  ['/aria','https://ajn-aria.ajnliq128.com'],
  ['/joziel','https://ajn-joziel.ajnliq128.com'],
  ['/nayla','https://ajnliq128.com'],
  ['/musica','https://ajnliq128.com'],
]);
const safeQuery=(url:URL)=>Array.from(url.searchParams.entries()).every(([key,value]) => key==='lang'?/^[a-z]{2,3}(?:-[A-Za-z]{2,8})?$/.test(value):key==='skipIntro'?/^[01]$/.test(value):false);
export function publicDomainDestination(url:URL,topLevel:boolean,standalone:boolean):URL|null{
  if(url.protocol!=='https:'||url.hostname!=='ajnliq128.vercel.app'||!topLevel||standalone||url.hash)return null;
  const path=url.pathname.replace(/\/$/,'')||'/';
  const origin=PUBLIC_AJN_ROUTES.get(path);
  if(!origin||!safeQuery(url))return null;
  const target=new URL(origin);target.pathname=url.pathname;target.search=url.search;return target;
}

// Games and the full private music library accept only the actual apex origin.
// Never copy tokens, arbitrary query parameters, or an unrelated URL between hosts.
const DEMO_CANONICAL='https://ajnliq128.com';
const DEMO_ALIAS_HOSTS=new Set(['ajnliq128.vercel.app','www.ajnliq128.com','ajn-aria.ajnliq128.com','ajn-joziel.ajnliq128.com','ajn-nayla.ajnliq128.com']);
const DEMO_MUSIC_PATHS=new Map<string,string>([
 ['/aria/demo','/aria/demo'],['/nayla/demo','/nayla/demo'],['/eorliq128','/eorliq128'],
 ['/musica','/eorliq128'],['/musica/aria','/eorliq128/aria'],['/musica/joziel','/eorliq128/joziel'],['/musica/nayla','/eorliq128/nayla'],
 ['/eorliq128/aria','/eorliq128/aria'],['/eorliq128/joziel','/eorliq128/joziel'],['/eorliq128/nayla','/eorliq128/nayla']
]);
export function canonicalProtectedDestination(url:URL,topLevel:boolean):URL|null{
 if(url.protocol!=='https:'||!DEMO_ALIAS_HOSTS.has(url.hostname)||url.username||url.password||url.port||!topLevel||url.hash||!safeQuery(url))return null;
 const path=DEMO_MUSIC_PATHS.get(url.pathname.replace(/\/$/,''));if(!path)return null;
 const target=new URL(path,DEMO_CANONICAL);target.search=url.search;return target;
}
