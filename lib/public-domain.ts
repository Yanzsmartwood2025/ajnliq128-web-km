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
