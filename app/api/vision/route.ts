/**
 * Starlight public vision is intentionally paused until authenticated,
 * per-user quotas and a global provider budget are implemented and verified.
 * Keep this handler fail-closed: no request body, credentials or provider calls.
 * An environment variable alone must never re-enable the previous open endpoint.
 */
export async function POST(_request: Request) {
  return Response.json(
    { error: 'Vision temporarily unavailable', code: 'VISION_PAUSED' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } }
  )
}
