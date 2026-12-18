import { NextResponse } from 'next/server';
import { authenticated,noStore } from '../../../../lib/adminAuth';
import { redisConfigured,recentContactEvents } from '../../../../lib/contactSecurityStore';
export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(request) {
  const json=(body,status=200)=>NextResponse.json(body,{status,headers:noStore});
  if (!authenticated(request)) return json({error:'Unauthorized'},401);
  try {
    if (!(await redisConfigured())) return json({error:'Persistent security storage has not been connected.'},503);
    const inbox = new URL(request.url).searchParams.get('view') === 'inbox';
    return json({events:await recentContactEvents(inbox)});
  } catch { return json({error:'Security storage unavailable.'},503); }
}
