import { NextResponse } from "next/server";
import { resolveAiConfig } from "../../../../src/server/ai";

export const dynamic = "force-dynamic";

export function GET() {
  const cfg = resolveAiConfig();
  return NextResponse.json(
    {
      ready: cfg.ready,
      provider: cfg.provider,
      model: cfg.model,
      available: cfg.available,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
