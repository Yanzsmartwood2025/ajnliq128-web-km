import sharp from 'sharp'

export const VISION_BODY_BYTES = 2 * 1024 * 1024
const MAX_PIXELS = 2400 * 2400
const pngData = /^data:image\/png;base64,(iVBORw0KGgo[A-Za-z0-9+/]*={0,2})$/

export async function readVisionBody(req) {
  if (Number(req.headers.get('content-length')) > VISION_BODY_BYTES) return null
  const reader = req.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let body = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return body + decoder.decode()
      size += value.byteLength
      if (size > VISION_BODY_BYTES) {
        await reader.cancel()
        return null
      }
      body += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

export async function canonicalVisionPng(value) {
  if (typeof value !== 'string' || value.length > VISION_BODY_BYTES) return null
  const encoded = pngData.exec(value)?.[1]
  if (!encoded || encoded.length % 4 !== 0) return null
  try {
    const input = Buffer.from(encoded, 'base64')
    if (input.toString('base64') !== encoded) return null
    const image = sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'warning' })
    const meta = await image.metadata()
    if (meta.format !== 'png' || !meta.width || !meta.height || meta.width * meta.height > MAX_PIXELS || (meta.pages ?? 1) > 1) return null
    // Forward only a fresh image made from pixels; do not retain input metadata.
    const output = await image.resize({ width: 1400, height: 1400, fit: 'inside', withoutEnlargement: true }).png().toBuffer()
    const normalized = output.toString('base64')
    return normalized.length <= VISION_BODY_BYTES ? normalized : null
  } catch {
    return null
  }
}
