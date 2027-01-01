// Exact V29 fullscreen-only capability. V27 rollback and unpublished V28 audio remain disabled.
import {enabledNaylaV29} from "./game-save-spec.mjs"
export const NAYLA_FULLSCREEN_HEADER='X-AJN-Nayla-Fullscreen'
export const NAYLA_FULLSCREEN_ID='v1'
export const NAYLA_FULLSCREEN_BASE=Object.freeze({version:'V27',bytes:3940172,sha256:'5b1731fb07c549e9ef6e0a37743a6512f72b8a0309db5a3d6392a238d535334c'})
export const NAYLA_FULLSCREEN_CANDIDATE=Object.freeze({bytes:3941623,sha256:'63e7f4c0925fbb1b82e615bf4336485b2d5f5c6bb9e83fa54c91f67ae7530c8a'})
export const NAYLA_FULLSCREEN_NONCE_META='ajn-nayla-fullscreen-nonce'
export const NAYLA_FULLSCREEN_READY='AJN_NAYLA_FULLSCREEN_READY_V1'
export const NAYLA_FULLSCREEN_TOGGLE='AJN_NAYLA_FULLSCREEN_TOGGLE_V1'
export const NAYLA_FULLSCREEN_STATE='AJN_NAYLA_FULLSCREEN_STATE_V1'
export const NAYLA_FULLSCREEN_ORIGIN='https://ajnliq128.com'
export const validNaylaFullscreenNonce=nonce=>typeof nonce==='string'&&/^[a-f0-9]{48}$/.test(nonce)
export const enabledNaylaFullscreen=entry=>enabledNaylaV29(entry)
