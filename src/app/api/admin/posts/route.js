import { NextResponse } from 'next/server';
import { authenticated,noStore,sameOrigin } from '../../../../lib/adminAuth';
import { allPosts,savePost } from '../../../../lib/blogStore';
export const dynamic='force-dynamic';
export const runtime='nodejs';
const json=(body,status=200)=>NextResponse.json(body,{status,headers:noStore});
export async function GET(request) {
  if(!authenticated(request))return json({error:'Unauthorized'},401);
  try{return json({posts:await allPosts()});}catch{return json({error:'Blog storage is not connected or unavailable.'},503);}
}
export async function POST(request) {
  if(!authenticated(request))return json({error:'Unauthorized'},401);
  if(!sameOrigin(request))return json({error:'Forbidden'},403);
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Invalid content type'},415);
  try{
    const raw=await request.text();
    if(raw.length>100000)return json({error:'Post is too large'},413);
    const {post,editing}=JSON.parse(raw);
    return json({post:await savePost(post,editing===true)},editing===true?200:201);
  }catch(error){
    const allowed=['Post not found','Slug already exists','Post limit reached','Invalid post','Invalid post fields','Published posts require an excerpt and content'];
    const message=error?.message||'';
    if(allowed.includes(message)||/^Invalid (slug|title|excerpt|content|category|date|status)$/.test(message))return json({error:message},400);
    return json({error:'Could not save to durable storage. No local-only save was performed.'},503);
  }
}
