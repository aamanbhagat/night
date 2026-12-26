import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({ ready: Boolean(process.env.XAI_API_KEY) });
}
