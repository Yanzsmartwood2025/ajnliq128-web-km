import { randomInt } from 'crypto';
import { NextResponse } from 'next/server';
import { adminAuth } from '@/lib/firebase-admin';
import { supabaseAdminRest } from '@/lib/supabase-admin';

const LUMENFALL_ORIGIN = (
  process.env.NEXT_PUBLIC_LUMENFALL_URL || 'https://lumen-fall-official.vercel.app/'
).replace(/\/$/, '');
const PREVIEW_ORIGIN = 'https://lumenfall-puerta-i-pruebas.pages.dev';
const ALLOWED_ORIGINS = new Set([new URL(LUMENFALL_ORIGIN).origin, PREVIEW_ORIGIN]);

function corsHeaders(request: Request) {
  const origin = request.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.has(origin) ? origin : new URL(LUMENFALL_ORIGIN).origin;
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'POST, PATCH, OPTIONS',
    Vary: 'Origin',
  };
}

function json(request: Request, body: unknown, status = 200) {
  return NextResponse.json(body, {
    status, headers: { ...corsHeaders(request), 'Cache-Control': 'no-store' },
  });
}

function isLiveSession(request: Request) {
  return new URL(request.url).searchParams.get('mode') === 'live';
}

async function authenticate(request: Request) {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) throw new Error('UNAUTHORIZED');
  const token = authHeader.slice('Bearer '.length);
  try {
    return await adminAuth.verifyIdToken(token, isLiveSession(request));
  } catch {
    throw new Error('UNAUTHORIZED');
  }
}

function enc(value: string) {
  return encodeURIComponent(value);
}

async function getProfile(uid: string) {
  const rows = await supabaseAdminRest<any[]>(
    `lumenfall_perfiles?select=*&user_id=eq.${enc(uid)}&limit=1`,
  );
  return rows[0] || null;
}

async function generateGameCode() {
  for (let i = 0; i < 20; i++) {
    const code = String(randomInt(100000, 1000000));
    const rows = await supabaseAdminRest<any[]>(
      `lumenfall_perfiles?select=user_id&game_code=eq.${code}&limit=1`,
    );
    if (rows.length === 0) return code;
  }
  throw new Error('No se pudo generar un código de juego único.');
}

export async function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(request) });
}

export async function POST(request: Request) {
  try {
    const decoded = await authenticate(request);
    const uid = decoded.uid;
    const allowedEmail = process.env.LUMENFALL_LIVE_EMAIL?.trim().toLowerCase();
    // The verified operator gets the in-game name, without changing the Firebase profile.
    const isOperator = Boolean(allowedEmail) && decoded.email_verified === true
      && decoded.email?.trim().toLowerCase() === allowedEmail;
    if (isLiveSession(request)) {
      if (!isOperator) {
        return json(request, { error: 'Live access denied' }, 403);
      }

      return json(request, {
        ok: true,
        mode: 'live',
        user: { uid, displayName: 'Joziel', photoURL: null },
        profile: { gameCode: null, progress: {}, settings: {} },
        storage: null,
      });
    }

    let profile = await getProfile(uid);

    const now = new Date().toISOString();
    const displayName =
      typeof decoded.name === 'string' && decoded.name
        ? decoded.name
        : typeof decoded.email === 'string'
          ? decoded.email.split('@')[0]
          : `Operador-${uid.slice(0, 6)}`;

    if (!profile) {
      const rows = await supabaseAdminRest<any[]>('lumenfall_perfiles?select=*', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify([{
          user_id: uid,
          email: typeof decoded.email === 'string' ? decoded.email : null,
          display_name: displayName,
          photo_url: typeof decoded.picture === 'string' ? decoded.picture : null,
          game_code: await generateGameCode(),
          last_login: now,
          updated_at: now,
        }]),
      });
      profile = rows[0] || null;
    } else {
      const rows = await supabaseAdminRest<any[]>(
        `lumenfall_perfiles?user_id=eq.${enc(uid)}&select=*`,
        {
          method: 'PATCH',
          headers: { Prefer: 'return=representation' },
          body: JSON.stringify({
            email: typeof decoded.email === 'string' ? decoded.email : profile.email,
            display_name: displayName,
            photo_url: typeof decoded.picture === 'string' ? decoded.picture : profile.photo_url,
            last_login: now,
            updated_at: now,
          }),
        },
      );
      profile = rows[0] || profile;
    }

    return json(request, {
      ok: true,
      user: {
        uid,
        email: typeof decoded.email === 'string' ? decoded.email : null,
        displayName: isOperator ? 'Joziel' : displayName,
        photoURL: !isOperator && typeof decoded.picture === 'string' ? decoded.picture : null,
      },
      profile: {
        gameCode: profile?.game_code || null,
        progress: profile?.progress || {},
        settings: profile?.settings || {},
      },
      storage: {
        provider: 'cloudflare-r2',
        baseUrl: process.env.NEXT_PUBLIC_R2_BASE_URL || null,
        namespace: `joziel/lumenfall/users/${uid}`,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message === 'UNAUTHORIZED') return json(request, { error: 'Unauthorized' }, 401);
    console.error('[AJN Lumenfall session]', error);
    return json(request, { error: 'Lumenfall central session failed' }, 500);
  }
}

export async function PATCH(request: Request) {
  if (isLiveSession(request)) return json(request, { error: 'Live progress writes disabled' }, 403);
  if (request.headers.get('origin') === PREVIEW_ORIGIN) return json(request, { error: 'Preview: progress writes disabled' }, 403);
  try {
    const decoded = await authenticate(request);
    const uid = decoded.uid;
    const body = await request.json();
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };

    if (body?.progress && typeof body.progress === 'object') patch.progress = body.progress;
    if (body?.settings && typeof body.settings === 'object') patch.settings = body.settings;

    const rows = await supabaseAdminRest<any[]>(
      `lumenfall_perfiles?user_id=eq.${enc(uid)}&select=*`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(patch),
      },
    );

    return json(request, { ok: true, profile: rows[0] || null });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    if (message === 'UNAUTHORIZED') return json(request, { error: 'Unauthorized' }, 401);
    console.error('[AJN Lumenfall progress]', error);
    return json(request, { error: 'Lumenfall progress save failed' }, 500);
  }
}
