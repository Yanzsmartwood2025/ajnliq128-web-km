// Server-side smoke check. This submits only a fixed phrase and never returns
// credentials, generated text, headers, or a provider error body.
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent'
const RESPONSE_LIMIT = 16_384

async function readSmallJson(body) {
  if (!body) return null
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let text = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) return JSON.parse(text + decoder.decode())
      size += value.byteLength
      if (size > RESPONSE_LIMIT) {
        void reader.cancel().catch(() => {})
        return null
      }
      text += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

/**
 * @param {string | undefined | null} key
 * @param {typeof fetch} [fetchFn]
 * @returns {Promise<{state:'ok'|'missing'|'rejected'|'unavailable',http?:number}>}
 */
export async function checkGeminiSignal(key, fetchFn = fetch) {
  const credential = typeof key === 'string' ? key.trim() : ''
  if (!credential) return { state: 'missing' }
  let http
  try {
    const response = await fetchFn(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': credential },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Responde solo con las palabras: señal recibida' }] }],
        generationConfig: { maxOutputTokens: 64 },
      }),
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    http = response.status
    if (!response.ok) {
      void response.body?.cancel().catch(() => {})
      return { state: http >= 400 && http < 500 ? 'rejected' : 'unavailable', http }
    }
    const result = await readSmallJson(response.body)
    const hasVisibleText = Array.isArray(result?.candidates) && result.candidates.some(candidate => {
      const parts = candidate?.content?.parts
      return Array.isArray(parts) && parts.some(part =>
        part?.thought !== true && typeof part?.text === 'string' && part.text.trim().length > 0)
    })
    return { state: hasVisibleText ? 'ok' : 'unavailable', http }
  } catch {
    return http === undefined ? { state: 'unavailable' } : { state: 'unavailable', http }
  }
}
