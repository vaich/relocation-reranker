// Monthly estimated budget in USD for a professional/couple (incl. rent for decent 1–2BR apt).
// Sources: Numbeo 2026, Expatistan 2025, local expat community reports.
export const MONTHLY_COST_USD: Record<string, number> = {
  // Europe
  "amsterdam":    4800,
  "copenhagen":   5200,
  "stockholm":    4800,
  "helsinki":     4200,
  "zurich":       7000,
  "vienna":       4000,
  "munich":       4500,
  "berlin":       3500,
  "oslo":         5800,
  "dublin":       5200,
  "lisbon":       2800,
  "barcelona":    3000,
  "paris":        4800,
  "london":       5800,
  "brussels":     4200,
  "prague":       2400,
  "tallinn":      2800,
  "reykjavik":    5200,
  "warsaw":       2200,
  "ljubljana":    2500,
  // Asia-Pacific
  "singapore":    5800,
  "tokyo":        4200,
  "seoul":        3800,
  "melbourne":    4800,
  "sydney":       5200,
  "auckland":     4500,
  "taipei":       2800,
  "osaka":        3200,
  "perth":        4200,
  "wellington":   4500,
  "kuala-lumpur": 1800,
  // North America
  "toronto":      4800,
  "vancouver":    5000,
  "montreal":     3800,
  "calgary":      4000,
  "boston":       5800,
  "seattle":      5200,
  // Middle East
  "dubai":        4800,
  "abu-dhabi":    4500,
  "doha":         4200,
  // Latin America
  "santiago":     2400,
  "montevideo":   2600,
  "medellin":     1500,
  "panama-city":  2400,
  "buenos-aires": 1200,
  // Africa / Indian Ocean
  "mauritius":    2000,
  "cape-town":    1800,
  // Rest of Asia
  "bangkok":      1500,
  "tbilisi":      1500,
};

// Reference midpoint: value score = 1.0 at this monthly cost
export const MEDIAN_COST = 3500;
