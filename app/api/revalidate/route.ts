import { revalidatePath } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

// Called by Vercel Cron (free tier) or any external scheduler at midnight UTC.
// Endpoint: GET /api/revalidate?secret=<REVALIDATE_SECRET>
export async function GET(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get("secret");
  if (secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  revalidatePath("/");
  return NextResponse.json({ revalidated: true, timestamp: new Date().toISOString() });
}
