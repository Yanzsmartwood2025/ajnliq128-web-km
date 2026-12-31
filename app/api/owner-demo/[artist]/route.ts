import { ownerDemoHandlers } from '@/lib/owner-demo/handlers'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET(request: Request, {params}: {params:Promise<{artist:string}>}) {
  return ownerDemoHandlers.artifact(request,(await params).artist)
}
