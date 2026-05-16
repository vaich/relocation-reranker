import { NextResponse } from "next/server";
import { fetchLiveData } from "@/lib/worldbank";
import { UNIQUE_ISO2 } from "@/lib/cities";

export const revalidate = 86400; // 24 hours

export async function GET() {
  try {
    const data = await fetchLiveData(UNIQUE_ISO2);
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=3600",
      },
    });
  } catch (err) {
    console.error("Live data fetch error:", err);
    return NextResponse.json({}, { status: 500 });
  }
}
