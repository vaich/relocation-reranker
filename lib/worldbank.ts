import type { LiveCityData, LiveIndicator } from "./types";

const WB_BASE = "https://api.worldbank.org/v2";

interface WBResponse {
  indicator: { id: string; value: string };
  country: { id: string; value: string };
  date: string;
  value: number | null;
}

const INDICATORS = {
  gdpPerCapita:   "NY.GDP.PCAP.PP.CD",
  lifeExpectancy: "SP.DYN.LE00.IN",
  healthSpend:    "SH.XPD.CHEX.GD.ZS",
  educationSpend: "SE.XPD.TOTL.GD.ZS",
  internetUsers:  "IT.NET.USER.ZS",
} as const;

async function fetchIndicator(
  countryCodes: string[],
  indicatorId: string
): Promise<Record<string, WBResponse>> {
  const codes = countryCodes.join(";");
  const url = `${WB_BASE}/country/${codes}/indicator/${indicatorId}?format=json&mrv=3&per_page=200`;
  try {
    const res = await fetch(url, {
      next: { revalidate: 86400 }, // 24-hour cache
    });
    if (!res.ok) return {};
    const json = await res.json();
    const rows: WBResponse[] = json[1] ?? [];
    const map: Record<string, WBResponse> = {};
    for (const row of rows) {
      if (row.value !== null && !map[row.country.id]) {
        map[row.country.id] = row;
      }
    }
    return map;
  } catch {
    return {};
  }
}

function fmt(value: number | null | undefined, indicator: string): string {
  if (value == null) return "N/A";
  if (indicator === INDICATORS.gdpPerCapita)
    return `$${Math.round(value).toLocaleString()}`;
  if (indicator === INDICATORS.lifeExpectancy)
    return `${value.toFixed(1)} yrs`;
  if (indicator === INDICATORS.healthSpend || indicator === INDICATORS.educationSpend)
    return `${value.toFixed(1)}% of GDP`;
  if (indicator === INDICATORS.internetUsers)
    return `${value.toFixed(0)}%`;
  return value.toFixed(1);
}

export async function fetchLiveData(
  iso2Codes: string[]
): Promise<Record<string, LiveCityData>> {
  const upper = iso2Codes.map(c => c.toUpperCase());

  const [gdp, life, health, edu, internet] = await Promise.all([
    fetchIndicator(upper, INDICATORS.gdpPerCapita),
    fetchIndicator(upper, INDICATORS.lifeExpectancy),
    fetchIndicator(upper, INDICATORS.healthSpend),
    fetchIndicator(upper, INDICATORS.educationSpend),
    fetchIndicator(upper, INDICATORS.internetUsers),
  ]);

  const result: Record<string, LiveCityData> = {};
  for (const iso2 of upper) {
    const makeIndicator = (
      map: Record<string, WBResponse>,
      label: string,
      indicatorId: string
    ): LiveIndicator | undefined => {
      const row = map[iso2];
      if (!row) return undefined;
      return {
        label,
        value: fmt(row.value, indicatorId),
        year: row.date,
        source: "World Bank Open Data",
      };
    };

    result[iso2] = {
      iso2,
      gdpPerCapita:   makeIndicator(gdp,      "GDP per capita (PPP)", INDICATORS.gdpPerCapita),
      lifeExpectancy: makeIndicator(life,     "Life expectancy",       INDICATORS.lifeExpectancy),
      healthSpend:    makeIndicator(health,   "Health spend",          INDICATORS.healthSpend),
      educationSpend: makeIndicator(edu,      "Education spend",       INDICATORS.educationSpend),
      internetUsers:  makeIndicator(internet, "Internet users",        INDICATORS.internetUsers),
    };
  }
  return result;
}
