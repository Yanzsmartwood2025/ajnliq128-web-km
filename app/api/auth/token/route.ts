import { NextResponse } from 'next/server';
import { adminAuth } from '@/lib/firebase-admin';
import { createEditorBridgePayload } from '@/lib/editorBridgeToken.mjs';

const noStore = { 'Cache-Control': 'no-store' };
const unauthorized = () => NextResponse.json({ error: 'Unauthorized' }, { status: 401, headers: noStore });

export async function POST(request: Request) {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return unauthorized();

  let uid: string;
  try {
    uid = (await adminAuth.verifyIdToken(authHeader.slice('Bearer '.length))).uid;
  } catch {
    return unauthorized();
  }

  try {
    // Supabase Third-Party Auth expects Firebase JWTs to carry role=authenticated.
    // Persist it on the real Firebase user so a forced token refresh receives it.
    const userRecord = await adminAuth.getUser(uid);
    const currentClaims = userRecord.customClaims || {};

    if (currentClaims.role !== 'authenticated') {
      await adminAuth.setCustomUserClaims(uid, {
        ...currentClaims,
        role: 'authenticated',
      });
    }

    // The editor bridge consumes this custom token from the #authToken fragment.
    return NextResponse.json(await createEditorBridgePayload(adminAuth, uid), { headers: noStore });
  } catch (error: unknown) {
    console.error('Error preparing Firebase/Supabase session:', error);
    return NextResponse.json(
      { error: 'Internal Server Error' },
      { status: 500, headers: noStore }
    );
  }
}
