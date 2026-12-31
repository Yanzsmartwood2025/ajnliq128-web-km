Additive module for the existing deployed eorliq128-full-reader, not a new deployment.
Keep full audio and /lyrics/v1/ dispatch unchanged. Add only:

import karaokeReader from '../infra/eorliq128-karaoke-reader/karaoke.mjs'
if(new URL(request.url).pathname.startsWith('/lyrics/v2/'))return karaokeReader.fetch(request,env)

Keep the module name infra/eorliq128-karaoke-reader/karaoke.mjs in the multipart upload; its relative manifest import already resolves to lib/music/karaoke-private-manifest.mjs. Include the manifest validation module under lib/music/ as the existing full-manifest module is already shipped. New SHA pin: EORLIQ_KARAOKE_MANIFEST_SHA256, separate from v1 lyrics and full audio. Reuse the existing lyrics-only secret and FULL_MASTERS binding. Upload only the exact privately staged v2 gzip objects/manifest after user approval; no other changes, no public access. No worker update or bucket writes were made by this candidate.
