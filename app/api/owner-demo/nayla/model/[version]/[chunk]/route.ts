import { ownerDemoHandlers } from '@/lib/owner-demo/handlers'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export async function GET(request: Request, {params}: {params:Promise<{version:string;chunk:string}>}) {
  const {version,chunk}=await params
  return ownerDemoHandlers.modelChunk(request,version,chunk)
}
