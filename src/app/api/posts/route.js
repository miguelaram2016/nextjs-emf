import { NextResponse } from 'next/server';
import { allPosts } from '../../../lib/blogStore';
export const dynamic='force-dynamic';
export async function GET() {
  const posts=(await allPosts({fallback:true})).filter(p=>p.status==='published').map(({slug,title,excerpt,category,date,content})=>({slug,title,excerpt,category,date,content}));
  return NextResponse.json(posts,{headers:{'Cache-Control':'no-store'}});
}
