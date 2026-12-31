import { NextRequest, NextResponse } from 'next/server';
import { publicDomainDestination } from './lib/public-domain';
export function proxy(request:NextRequest){
  const target=publicDomainDestination(new URL(request.url),request.method,request.headers);
  return target?NextResponse.redirect(target,307):NextResponse.next();
}
export const config={matcher:['/aria','/joziel','/nayla','/musica']};
