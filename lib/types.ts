export interface DimScores {
  safety: number;
  political: number;
  geopolitical: number;
  stem: number;
  qol: number;
  diversity: number;
  english: number;
  economy: number;
  children: number;
  weather: number;
}

export interface City {
  id: string;
  city: string;
  country: string;
  flag: string;
  region: string;
  iso2: string;
  scores: DimScores;
  visa: string;
  costLevel: string;
  highlights: string[];
}

export interface LiveIndicator {
  label: string;
  value: string;
  year: string;
  source: string;
}

export interface LiveCityData {
  iso2: string;
  gdpPerCapita?: LiveIndicator;
  lifeExpectancy?: LiveIndicator;
  healthSpend?: LiveIndicator;
  educationSpend?: LiveIndicator;
  internetUsers?: LiveIndicator;
}

export type Weights = Record<keyof DimScores, number>;

export interface ScoredCity extends City {
  score: number;
  rank: number;
}
