import { NextResponse } from 'next/server';
import { authenticated, checkLogin, configured, newSession, COOKIE, cookieOptions, noStore, sameOrigin } from '../../../../lib/adminAuth';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const json=(body,status=200)=>NextResponse.json(body,{status,headers:noStore});
export async function GET(request) { return json({authenticated:authenticated(request),configured:configured()}); }
export async function POST(request) {
  if (!sameOrigin(request)) return json({error:'Forbidden'},403);
  if (!configured()) return json({error:'Admin password is not configured or is shorter than 12 characters.'},503);
  try {
    if (!request.headers.get('content-type')?.startsWith('application/json')) return json({error:'Invalid request'},415);
    const raw=await request.text();
    if(raw.length>4096) return json({error:'Invalid request'},400);
    const body=JSON.parse(raw);
    if (!checkLogin(body?.username,body?.password)) return json({error:'Invalid username or password'},401);
    const result=json({authenticated:true});
    result.cookies.set(COOKIE,newSession(),cookieOptions);
    return result;
  } catch { return json({error:'Invalid request'},400); }
}
export async function DELETE(request) {
  if (!sameOrigin(request)) return json({error:'Forbidden'},403);
  const result=json({authenticated:false});
  result.cookies.set(COOKIE,'',{...cookieOptions,maxAge:0});
  return result;
}
