import {NextResponse} from 'next/server';
export async function POST(){ return NextResponse.json({error:'Reset/seed disabled in live integration build to preserve data'},{status:403}); }
