import { NextResponse } from "next/server";
export async function GET() { return NextResponse.json({ error: "Dispatch destinations are unavailable." }, { status: 410 }); }
export async function POST() { return NextResponse.json({ error: "Dispatch destinations are unavailable." }, { status: 410 }); }
