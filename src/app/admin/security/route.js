import { NextResponse } from 'next/server';
export const dynamic='force-dynamic';
export async function GET(request) { const response=NextResponse.redirect(new URL('/admin?tab=security',request.url)); response.headers.set('Cache-Control','no-store'); return response; }
