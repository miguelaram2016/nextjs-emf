import { NextResponse } from 'next/server';
export const dynamic='force-dynamic';
export async function DELETE(){return NextResponse.json({error:'Use the authenticated admin console to archive posts.'},{status:405,headers:{'Cache-Control':'no-store'}});}
