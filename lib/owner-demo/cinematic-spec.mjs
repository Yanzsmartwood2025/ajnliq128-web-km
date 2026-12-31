import {enabledGameSave} from "./game-save-spec.mjs"
export const CINEMATIC_HEADER='X-AJN-Aria-Cinematic'
export const ARIA_CINEMATIC=Object.freeze({
  id:'aria-first-portal-v25',shellVersion:'V25',
  shellPath:'/v1/aria/v25.html',shellBytes:3_971_998,
  shellSha256:'22b990531494c8582ff56a06f20785f036e13beeae1540be416b93c7fa578f87',
  path:'/v1/aria/first-portal-v25.ajncin',
  endpoint:'/api/owner-demo/aria/cinematic/v25',
  bytes:998_034,sha256:'c28788aedce80df39d96201d365f5ca24681bcecfed5de5a3e2f680bb64d4347',
})
export const enabledCinematic=entry=>enabledGameSave("aria",entry)||entry?.version===ARIA_CINEMATIC.shellVersion&&entry.path===ARIA_CINEMATIC.shellPath&&entry.bytes===ARIA_CINEMATIC.shellBytes&&entry.sha256===ARIA_CINEMATIC.shellSha256
export const validCinematicNonce=nonce=>typeof nonce==='string'&&/^[A-Za-z0-9_-]{22,86}$/.test(nonce)
