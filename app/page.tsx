import { CITIES, UNIQUE_ISO2 } from "@/lib/cities";
import { fetchLiveData } from "@/lib/worldbank";
import CityRanker from "@/components/CityRanker";

// Cache served from CDN indefinitely; midnight-UTC cron hits /api/revalidate to purge it.
// Fallback: if cron is missed, page auto-rebuilds after 25 hours.
export const revalidate = 90000;

export default async function Home() {
  let liveData: Record<string, import("@/lib/types").LiveCityData> = {};
  try {
    liveData = await fetchLiveData(UNIQUE_ISO2);
  } catch {
    // graceful degradation — app works fine without live data
  }

  return <CityRanker cities={CITIES} initialLiveData={liveData} />;
}
