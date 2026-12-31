// Only public channel landing pages and music catalogue routes. No session or editor handoff.
const PUBLIC_AJN_ROUTES=new Map([
  ['/aria','https://ajn-aria.ajnliq128.com'],
  ['/joziel','https://ajn-joziel.ajnliq128.com'],
  ['/nayla','https://ajnliq128.com'],
  ['/musica','https://ajnliq128.com'],
]);
const AUTH_QUERY=/(?:token|auth|oauth|code|state|session|login|requestid|nonce|flow|returnto|redirect|callback|source|credential)/i;
export function publicDomainDestination(url:URL,method:string,headers:Headers):URL|null{
  if(url.hostname!=='ajnliq128.vercel.app'||method!=='GET'||headers.get('sec-fetch-dest')!=='document'||headers.get('sec-fetch-mode')!=='navigate'||!headers.get('accept')?.includes('text/html'))return null;
  const path=url.pathname.replace(/\/$/,'')||'/';
  const origin=PUBLIC_AJN_ROUTES.get(path);
  if(!origin||Array.from(url.searchParams.keys()).some(name=>AUTH_QUERY.test(name)))return null;
  const target=new URL(origin);target.pathname=url.pathname;target.search=url.search;return target;
}
