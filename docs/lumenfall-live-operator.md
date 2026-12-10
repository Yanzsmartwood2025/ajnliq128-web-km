# Lumenfall live operator integration (draft)

This wires the studio to the same protected Firebase operator, Deepgram voice transport and Gemini project selector as Tunkay. It does not deploy an asset bundle, connect any social account, or start a stream. There are no new secrets. The authenticated UI is not available from a standalone, cross-origin Sites preview.

## Mount the operator station

1. Install a reviewed, immutable Lumenfall studio release as a first-party static bundle under `public/lumenfall-live/`. Keep the relative asset layout; the required entry is `public/lumenfall-live/comentario.html`. An external iframe, user-supplied URL, wildcard rewrite, or unreviewed bundle is not a substitute: audio, catalog, status and reserved Facebook ad URLs are for the authorized station only.
2. Set the non-secret `LUMENFALL_LIVE_BUNDLE_READY=true` flag only on a deployment that includes that exact local bundle. From that deployment’s exact origin, sign in as the existing verified operator and open AJNLIQ128 → Joziel → Lumenfall, then select **En vivo**. Direct owner-only route: `/joziel/lumenfall/en-vivo`. Do not set the flag or upload the bundle until the target deployment and access are approved.
3. Both `LUMENFALL_LIVE_EMAIL` and `TUNKAY_LIVE_OPERATOR_EMAIL` must contain exactly the same authorized owner email (case-insensitive); a missing or mismatched setting fails closed. The shell checks that verified Firebase identity plus the existing optional `TUNKAY_LIVE_OPERATOR_UID`. An unverified browser never mounts the frame. The iframe must have the same origin as the shell, and messages must come from that specific iframe window. The shell alone handles bearer tokens and sends bounded media over a dedicated MessagePort.
4. Verify two Deepgram samples in Spanish and English, verify at least one trusted module cue and whether it came from the Gemini selector or fixed text, then use an authorized Facebook ad break and check return-to-game. Provisioning or listing models is not proof that the provider account can synthesize all of them.

## Providers and safety

Narration accepts only `speaker` (story/build), `voice`, `locale` (es/en), a known `cue` and the exact room code for a module cue. The server resolves the 20 module facts, opening, intermission return and closing lines. The language model chooses between two server-owned phrasings; model text, live comments, gifts, arbitrary synthesis text, and client audio URLs cannot enter this endpoint. Captions remain usable when providers are unavailable.

A configured Tunkay Deepgram key uses the existing direct adapter. In relay-only mode the existing concert-enable flag gates forwarding to the fixed, guarded arIA voice endpoint; it sees the verified operator's bearer only, never the dedicated key. The direct catalog covers the documented ES/EN families; the relay shows only model IDs accepted in the concert code. Provider authorization remains authoritative. The Gemini selector follows the same existing preview-vs-production key selector as Tunkay, stays bounded, and falls back to a fixed phrase without changing providers.

Advertising reserves and reports outcomes through the existing Tunkay authenticated Facebook ad API. The existing catalog, host allowlist, reservation IDs and expiry are untouched. Nothing in this bridge reads live comments or sends any stream/chat action.

## Local checks

`node --test app/api/lumenfall/live/narration/service.test.mjs`

Local tests use mocked provider audio and do not use API credits. This draft has not been production deployed or auditioned with account credentials.

## Offline installation

From the official checkout, with Python 3.11+ and the approved, reviewed archive, use the SHA-256 independently recorded for that release:

```sh
python3 scripts/install-lumenfall-live.py /path/to/approved-release.tar.gz --sha256 <APPROVED_SHA256>
```

Add `--check` to validate without writing. The installer stages only the allowed static files under `dist/`, strips hidden hosting metadata, rejects unsafe paths and links, requires `comentario.html`, and refuses to replace an existing install. Run it against a clean checkout for upgrades. It never uploads, sets flags, reads provider credentials, or fetches an archive link. Use a trusted release only: unpacking and hashing do not audit the HTML or JavaScript. Verify that the archive is authorized for public static hosting: direct `/lumenfall-live/**` URLs expose the bundled assets even though the menu and APIs are operator-only. Do not include unreleased or private media, environment values, signed URLs or active storage links. The official build must receive the vetted assets before it can serve the studio; GitHub-connected deploys do not pick up files staged only on a local computer.

The Play cue is `intro` (alias: `hello`), with no room ID. It names Joziel, Lumenfall, La Flama Blanca, and AJNLIQ128 in either language. In addition to `module`, gameplay cues `jump`, `door`, `hit`, and `defeat` require a catalogued room ID (`01`–`20`). The studio should forward these only after the corresponding actual runtime event: successful jump, door transition, player impact, and a non-boss enemy defeated by Joziel (never a player KO). IDs alone validate safe narration input, not that an event occurred; untrusted text is never accepted.
