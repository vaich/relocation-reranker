"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import type { City, Weights, ScoredCity, LiveCityData } from "@/lib/types";
import { REGIONS } from "@/lib/cities";
import { MONTHLY_COST_USD, MEDIAN_COST } from "@/lib/costData";

// ─── DIMENSIONS ───────────────────────────────────────────────────────────────
const DIMS = [
  { key: "safety",       icon: "🛡️",  short: "Safety & Guns",        label: "Physical Safety & Gun Culture",           src: "Global Peace Index 2025" },
  { key: "political",    icon: "🏛️",  short: "Political Stability",  label: "Political & Institutional Stability",     src: "EIU Democracy Index 2025" },
  { key: "geopolitical", icon: "🌍",  short: "Geopolitical Safety",  label: "Geopolitical Safety & Neutrality",        src: "GPI 2025 + IEP conflict data" },
  { key: "stem",         icon: "🔬",  short: "STEM & Makers",        label: "STEM Culture & Maker Centers",            src: "QS World Rankings 2025 + Nature Index" },
  { key: "qol",          icon: "🏥",  short: "QoL & Healthcare",     label: "Quality of Life & Healthcare",            src: "EIU Liveability 2025 + Numbeo 2026" },
  { key: "diversity",    icon: "🤝",  short: "Immigrant Acceptance", label: "Immigrant Acceptance & Integration",      src: "MIPEX 2024 + Expat Insider 2025" },
  { key: "english",      icon: "🗣️",  short: "English Usability",    label: "English as Daily/Business Language",      src: "EF English Proficiency Index 2025" },
  { key: "economy",      icon: "💼",  short: "Economy & Career",     label: "Economic Vitality & Career Opportunity",  src: "World Bank GDP + Numbeo cost-adj. wages" },
  { key: "children",     icon: "🎓",  short: "Children's Future",    label: "Children's Future & Global Optionality",  src: "PISA 2022 + Henley Passport Index 2025" },
  { key: "weather",      icon: "🌤️",  short: "Liveability",          label: "Weather, Liveability & Urban Quality",    src: "Köppen climate + Numbeo pollution index" },
] as const;

type DimKey = (typeof DIMS)[number]["key"];

// ─── PRESET PROFILES ─────────────────────────────────────────────────────────
const PROFILES = [
  { id: "balanced", label: "⚖️ Balanced",      weights: { safety:1, political:1, geopolitical:1, stem:1, qol:1, diversity:1, english:1, economy:1, children:1, weather:1 } },
  { id: "family",   label: "👨‍👩‍👧 Young Family",  weights: { safety:3, political:2, geopolitical:2, stem:2, qol:2, diversity:2, english:2, economy:1, children:3, weather:1 } },
  { id: "career",   label: "💼 Career-Focused", weights: { safety:1, political:1, geopolitical:1, stem:3, qol:1, diversity:2, english:3, economy:3, children:1, weather:1 } },
  { id: "nomad",    label: "🌏 Digital Nomad",  weights: { safety:1, political:1, geopolitical:1, stem:2, qol:2, diversity:2, english:3, economy:2, children:1, weather:3 } },
  { id: "safety",   label: "🛡️ Safety-First",   weights: { safety:3, political:3, geopolitical:3, stem:1, qol:1, diversity:1, english:1, economy:1, children:1, weather:1 } },
  { id: "student",  label: "🎓 Student",         weights: { safety:2, political:2, geopolitical:1, stem:3, qol:2, diversity:2, english:3, economy:1, children:2, weather:1 } },
  { id: "retiree",  label: "🌱 Retiree",         weights: { safety:2, political:2, geopolitical:2, stem:0, qol:3, diversity:2, english:2, economy:0, children:0, weather:3 } },
];

// ─── COMPARE COLORS ───────────────────────────────────────────────────────────
const COMPARE_COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444"];

// ─── COLOR HELPERS ────────────────────────────────────────────────────────────
const scoreColor = (s: number) =>
  s >= 8.5 ? "#10b981" : s >= 7 ? "#6366f1" : s >= 5.5 ? "#f59e0b" : s >= 4 ? "#f97316" : "#ef4444";
const dimColor = (v: number) =>
  v >= 9 ? "#10b981" : v >= 7 ? "#6366f1" : v >= 5 ? "#f59e0b" : v >= 3 ? "#f97316" : "#ef4444";

// ─── VALUE SCORE (cost-adjusted) ─────────────────────────────────────────────
const calcValueScore = (baseScore: number, cityId: string): number => {
  const cost = MONTHLY_COST_USD[cityId] ?? MEDIAN_COST;
  return Math.min(10, parseFloat((baseScore * Math.sqrt(MEDIAN_COST / cost)).toFixed(2)));
};

const fmtCost = (cityId: string): string => {
  const c = MONTHLY_COST_USD[cityId];
  if (!c) return "";
  return c >= 1000 ? `$${(c / 1000).toFixed(1)}k/mo` : `$${c}/mo`;
};

// ─── URL HASH UTILITIES ───────────────────────────────────────────────────────
const DEFAULT_WEIGHTS: Weights = {
  safety:1, political:1, geopolitical:1, stem:1, qol:1,
  diversity:1, english:1, economy:1, children:1, weather:1,
};

const encodeWeights = (w: Weights) =>
  DIMS.map(d => Math.round(w[d.key as DimKey] * 2)).join(",");

const decodeWeights = (s: string): Weights | null => {
  const parts = s.split(",").map(Number);
  if (parts.length !== DIMS.length || parts.some(isNaN)) return null;
  const result: Partial<Weights> = {};
  DIMS.forEach((d, i) => { result[d.key as DimKey] = Math.min(3, Math.max(0, parts[i] / 2)); });
  return result as Weights;
};

// ─── RADAR CHART ─────────────────────────────────────────────────────────────
function RadarChart({
  cities,
  colors,
  size = 180,
}: {
  cities: ScoredCity[];
  colors: string[];
  size?: number;
}) {
  const cx = size / 2, cy = size / 2, r = size * 0.38;
  const n = DIMS.length;
  const angle = (i: number) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pt = (i: number, val: number) => {
    const a = angle(i);
    const d = (val / 10) * r;
    return { x: cx + d * Math.cos(a), y: cy + d * Math.sin(a) };
  };

  return (
    <svg width={size} height={size} style={{ display: "block", margin: "0 auto" }}>
      {[2,4,6,8,10].map(v => (
        <polygon key={v}
          points={DIMS.map((_, i) => pt(i, v)).map(p => `${p.x},${p.y}`).join(" ")}
          fill="none" stroke="#1e1e40" strokeWidth={1}
        />
      ))}
      {DIMS.map((_, i) => {
        const a = angle(i);
        return <line key={i} x1={cx} y1={cy} x2={cx + r * Math.cos(a)} y2={cy + r * Math.sin(a)} stroke="#1e1e40" strokeWidth={1} />;
      })}
      {DIMS.map((d, i) => {
        const a = angle(i);
        return (
          <text key={d.key} x={cx + (r + size * 0.09) * Math.cos(a)} y={cy + (r + size * 0.09) * Math.sin(a)}
            textAnchor="middle" dominantBaseline="middle" fontSize={size < 160 ? 8 : 10}>
            {d.icon}
          </text>
        );
      })}
      {cities.map((city, ci) => (
        <polygon key={city.id}
          points={DIMS.map((d, i) => pt(i, city.scores[d.key as DimKey])).map(p => `${p.x},${p.y}`).join(" ")}
          fill={`${colors[ci]}33`} stroke={colors[ci]} strokeWidth={2}
        />
      ))}
    </svg>
  );
}

// ─── COMPARE PANEL ────────────────────────────────────────────────────────────
function ComparePanel({
  cities,
  onRemove,
  onClear,
}: {
  cities: ScoredCity[];
  onRemove: (id: string) => void;
  onClear: () => void;
}) {
  const colors = COMPARE_COLORS.slice(0, cities.length);
  return (
    <div style={{ background: "#0c0c1e", border: "1px solid #6366f155", borderRadius: 14, padding: "14px 16px", marginBottom: 12 }}>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <span style={{ fontWeight: 700, color: "#a78bfa", fontSize: 13 }}>
          ⚡ Comparing {cities.length} {cities.length === 1 ? "city" : "cities"}
          <span style={{ color: "#475569", fontWeight: 400, fontSize: 11 }}> · select up to 4 with ⊕</span>
        </span>
        <button onClick={onClear} style={{ fontSize: 11, color: "#64748b", background: "none", border: "1px solid #1e1e40", borderRadius: 6, padding: "3px 10px" }}>
          Clear all ×
        </button>
      </div>

      {/* City chips */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: cities.length >= 2 ? 14 : 0 }}>
        {cities.map((c, i) => (
          <div key={c.id} style={{ background: `${colors[i]}18`, border: `1px solid ${colors[i]}55`, borderRadius: 20, padding: "4px 12px", display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 16 }}>{c.flag}</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: colors[i] }}>{c.city}</span>
            <span style={{ fontSize: 12, fontWeight: 800, color: colors[i] }}>{c.score.toFixed(1)}</span>
            <button onClick={() => onRemove(c.id)} style={{ background: "none", border: "none", color: `${colors[i]}99`, padding: "0 0 0 2px", fontSize: 16, lineHeight: 1, cursor: "pointer" }}>×</button>
          </div>
        ))}
        {cities.length < 4 && (
          <span style={{ fontSize: 11, color: "#334155", alignSelf: "center" }}>
            Click ⊕ on any row to add
          </span>
        )}
      </div>

      {/* Radar + comparison table */}
      {cities.length >= 2 && (
        <div style={{ display: "grid", gridTemplateColumns: "210px 1fr", gap: 14, alignItems: "start" }}>
          {/* Radar with legend */}
          <div>
            <RadarChart cities={cities} colors={colors} size={210} />
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", marginTop: 8 }}>
              {cities.map((c, i) => (
                <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  <div style={{ width: 10, height: 10, borderRadius: 2, background: colors[i] }} />
                  <span style={{ fontSize: 10, color: colors[i], fontWeight: 600 }}>{c.city.split("/")[0].trim()}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Comparison table */}
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
              <thead>
                <tr>
                  <th style={{ color: "#475569", textAlign: "left", padding: "4px 8px", fontWeight: 500 }}>Dimension</th>
                  {cities.map((c, i) => (
                    <th key={c.id} style={{ color: colors[i], padding: "4px 8px", fontWeight: 700, textAlign: "center", minWidth: 52 }}>
                      {c.flag} {c.city.split(" ")[0].split("/")[0]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DIMS.map(d => {
                  const vals = cities.map(c => c.scores[d.key as DimKey]);
                  const maxVal = Math.max(...vals);
                  return (
                    <tr key={d.key} style={{ borderTop: "1px solid #0e0e22" }}>
                      <td style={{ color: "#64748b", padding: "3px 8px", whiteSpace: "nowrap" }}>{d.icon} {d.short}</td>
                      {cities.map((c, i) => {
                        const v = c.scores[d.key as DimKey];
                        const col = dimColor(v);
                        const isMax = v === maxVal && vals.filter(x => x === maxVal).length < vals.length;
                        return (
                          <td key={c.id} style={{ textAlign: "center", padding: "3px 6px" }}>
                            <span style={{
                              fontSize: 12, fontWeight: isMax ? 800 : 400,
                              color: isMax ? col : "#475569",
                              background: isMax ? `${col}22` : "transparent",
                              padding: "1px 6px", borderRadius: 4, display: "inline-block",
                            }}>{v}</span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
                <tr style={{ borderTop: "1px solid #1e1e40" }}>
                  <td style={{ color: "#94a3b8", padding: "5px 8px", fontWeight: 700 }}>⭐ Weighted</td>
                  {cities.map((c, i) => (
                    <td key={c.id} style={{ textAlign: "center", padding: "5px 6px" }}>
                      <span style={{ fontSize: 15, fontWeight: 800, color: colors[i] }}>{c.score.toFixed(1)}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td style={{ color: "#475569", padding: "3px 8px" }}>💰 Budget/mo</td>
                  {cities.map(c => (
                    <td key={c.id} style={{ textAlign: "center", padding: "3px 6px", fontSize: 11, color: "#64748b" }}>
                      {fmtCost(c.id)}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── EXPANDED CITY PANEL ──────────────────────────────────────────────────────
function CityExpanded({
  city,
  weights,
  liveData,
  costMode,
}: {
  city: ScoredCity;
  weights: Weights;
  liveData: Record<string, LiveCityData>;
  costMode: boolean;
}) {
  const live = liveData[city.iso2.toUpperCase()];
  const strengths = DIMS.filter(d => city.scores[d.key as DimKey] >= 8);
  const concerns  = DIMS.filter(d => city.scores[d.key as DimKey] <= 5);
  const monthlyCost = MONTHLY_COST_USD[city.id];

  return (
    <div style={{ background: "#08081a", borderTop: "1px solid #1e1e40", padding: "16px 14px" }}>
      {/* Score grid */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 8, marginBottom: 14 }}>
        {DIMS.map(d => {
          const v = city.scores[d.key as DimKey];
          const col = dimColor(v);
          const isWeighted = weights[d.key as DimKey] >= 2;
          return (
            <div key={d.key} style={{ background: "#0e0e22", borderRadius: 8, padding: "10px 10px", border: `1px solid ${isWeighted ? col + "66" : "#1a1a30"}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: 11, color: "#64748b" }}>{d.icon} {d.short}</span>
                <span style={{ fontSize: 16, fontWeight: 800, color: col }}>{v}</span>
              </div>
              <div style={{ background: "#1a1a30", borderRadius: 3, height: 4 }}>
                <div style={{ width: `${v * 10}%`, background: col, height: "100%", borderRadius: 3 }} />
              </div>
              {isWeighted && <div style={{ fontSize: 9, color: col, marginTop: 4, fontWeight: 700, letterSpacing: 1 }}>HIGH PRIORITY</div>}
            </div>
          );
        })}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 200px", gap: 10, marginBottom: 12 }}>
        {/* Strengths */}
        <div style={{ background: "#0d1f0d", border: "1px solid #10b98133", borderRadius: 8, padding: "10px 12px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#34d399", marginBottom: 8 }}>✅ Strengths (8+)</div>
          {strengths.length === 0
            ? <div style={{ fontSize: 11, color: "#374151" }}>None above 8</div>
            : strengths.map(d => (
              <div key={d.key} style={{ fontSize: 11, color: "#6ee7b7", marginBottom: 4 }}>
                {d.icon} {d.short}: <strong>{city.scores[d.key as DimKey]}/10</strong>
              </div>
            ))}
        </div>

        {/* Concerns */}
        <div style={{ background: "#1f0d0d", border: "1px solid #ef444433", borderRadius: 8, padding: "10px 12px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#f87171", marginBottom: 8 }}>⚠️ Concerns (≤5)</div>
          {concerns.length === 0
            ? <div style={{ fontSize: 11, color: "#374151" }}>No major concerns</div>
            : concerns.map(d => (
              <div key={d.key} style={{ fontSize: 11, color: "#fca5a5", marginBottom: 4 }}>
                {d.icon} {d.short}: <strong>{city.scores[d.key as DimKey]}/10</strong>
              </div>
            ))}
        </div>

        {/* Radar */}
        <div style={{ background: "#0e0e22", border: "1px solid #1e1e40", borderRadius: 8, padding: "10px 8px" }}>
          <RadarChart cities={[city]} colors={[scoreColor(city.score)]} />
        </div>
      </div>

      {/* Highlights + budget */}
      <div style={{ background: "#0c0c1e", border: "1px solid #6366f122", borderRadius: 8, padding: "10px 12px", marginBottom: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: "#a78bfa", marginBottom: 6 }}>✨ Why this city stands out</div>
        {city.highlights.map((h, i) => (
          <div key={i} style={{ fontSize: 11, color: "#94a3b8", marginBottom: 3 }}>• {h}</div>
        ))}
        <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", fontSize: 11 }}>
          <span><span style={{ color: "#64748b", fontWeight: 600 }}>🪪 Visa: </span><span style={{ color: "#94a3b8" }}>{city.visa}</span></span>
          <span style={{ background: "#1e1e40", padding: "1px 8px", borderRadius: 10, fontSize: 10, color: "#64748b" }}>{city.costLevel} Cost</span>
          {monthlyCost && (
            <span style={{ background: costMode ? "#10b98122" : "#1e1e40", border: costMode ? "1px solid #10b98144" : "1px solid transparent", padding: "1px 8px", borderRadius: 10, fontSize: 10, color: costMode ? "#34d399" : "#64748b" }}>
              💰 ~{fmtCost(city.id)} budget
            </span>
          )}
          {costMode && monthlyCost && (
            <span style={{ fontSize: 10, color: "#10b981" }}>
              Value score: <strong>{calcValueScore(city.score, city.id).toFixed(1)}</strong> (vs raw {city.score.toFixed(1)})
            </span>
          )}
        </div>
      </div>

      {/* Live World Bank data */}
      {live && (
        <div style={{ background: "#080f1a", border: "1px solid #0ea5e933", borderRadius: 8, padding: "10px 12px" }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#38bdf8", marginBottom: 8 }}>
            📡 Live World Bank Data <span style={{ fontWeight: 400, color: "#334155", fontSize: 10 }}>(cached daily · auto-refreshes midnight UTC)</span>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {[live.gdpPerCapita, live.lifeExpectancy, live.healthSpend, live.educationSpend, live.internetUsers]
              .filter(Boolean)
              .map((ind, i) => (
                <div key={i} style={{ background: "#0c1628", border: "1px solid #0ea5e922", borderRadius: 6, padding: "6px 10px", minWidth: 100 }}>
                  <div style={{ fontSize: 10, color: "#475569", marginBottom: 2 }}>{ind!.label}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: "#7dd3fc" }}>{ind!.value}</div>
                  <div style={{ fontSize: 9, color: "#334155" }}>{ind!.year} · {ind!.source}</div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── CITY ROW ─────────────────────────────────────────────────────────────────
function CityRow({
  city, weights, liveData, expanded, onToggle, inCompare, onToggleCompare, costMode,
}: {
  city: ScoredCity;
  weights: Weights;
  liveData: Record<string, LiveCityData>;
  expanded: boolean;
  onToggle: () => void;
  inCompare: boolean;
  onToggleCompare: () => void;
  costMode: boolean;
}) {
  const col = scoreColor(city.score);
  const medals = ["🥇", "🥈", "🥉"];

  return (
    <div style={{ marginBottom: 2 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "36px 1fr 56px repeat(10,24px) 30px",
          gap: "0 3px",
          padding: "9px 10px",
          background: expanded ? "#0e0e22" : "transparent",
          borderRadius: expanded ? "10px 10px 0 0" : 10,
          border: `1px solid ${expanded ? col + "55" : "transparent"}`,
          cursor: "pointer",
          transition: "background 0.15s",
          alignItems: "center",
        }}
        className="city-row"
        onClick={onToggle}
      >
        {/* Rank */}
        <div style={{
          width: 28, height: 28, borderRadius: 7,
          background: city.rank === 1 ? "linear-gradient(135deg,#f59e0b,#ef4444)" : city.rank <= 3 ? "linear-gradient(135deg,#6366f1,#8b5cf6)" : city.rank <= 10 ? "#1e1e40" : "transparent",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: city.rank <= 3 ? 14 : 11, fontWeight: 700, color: city.rank <= 3 ? "#fff" : "#475569",
        }}>
          {city.rank <= 3 ? medals[city.rank - 1] : city.rank}
        </div>

        {/* Name */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: 20, flexShrink: 0 }}>{city.flag}</span>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0", lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{city.city}</div>
            <div style={{ fontSize: 10, color: "#334155" }}>
              {city.country} · {city.region}{costMode ? ` · ${fmtCost(city.id)}` : ""}
            </div>
          </div>
        </div>

        {/* Score */}
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: col, lineHeight: 1 }}>{city.score.toFixed(1)}</div>
          {costMode && <div style={{ fontSize: 8, color: "#475569", marginTop: 1 }}>value</div>}
        </div>

        {/* Per-dim cells */}
        {DIMS.map(d => {
          const v = city.scores[d.key as DimKey];
          const c = dimColor(v);
          return (
            <div key={d.key} title={`${d.label}: ${v}/10`} style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
              <div style={{ width: 20, height: 20, borderRadius: 5, background: `${c}22`, border: `1px solid ${c}44`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 700, color: c }}>
                {v}
              </div>
            </div>
          );
        })}

        {/* Compare button */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <button
            onClick={e => { e.stopPropagation(); onToggleCompare(); }}
            title={inCompare ? "Remove from compare" : "Add to compare"}
            style={{
              width: 22, height: 22, borderRadius: 5, border: `1px solid ${inCompare ? COMPARE_COLORS[0] + "88" : "#1e1e40"}`,
              background: inCompare ? COMPARE_COLORS[0] + "22" : "transparent",
              color: inCompare ? COMPARE_COLORS[0] : "#334155",
              fontSize: 13, lineHeight: 1, display: "flex", alignItems: "center", justifyContent: "center",
              cursor: "pointer", padding: 0,
            }}
          >
            {inCompare ? "✓" : "⊕"}
          </button>
        </div>
      </div>

      {expanded && (
        <div style={{ border: `1px solid ${col + "33"}`, borderTop: "none", borderRadius: "0 0 10px 10px", overflow: "hidden" }}>
          <CityExpanded city={city} weights={weights} liveData={liveData} costMode={costMode} />
        </div>
      )}
    </div>
  );
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
const PER_PAGE = 20;

export default function CityRanker({
  cities,
  initialLiveData,
}: {
  cities: City[];
  initialLiveData: Record<string, LiveCityData>;
}) {
  const [weights,       setWeights]       = useState<Weights>(DEFAULT_WEIGHTS);
  const [region,        setRegion]        = useState("All");
  const [search,        setSearch]        = useState("");
  const [expanded,      setExpanded]      = useState<string | null>(null);
  const [page,          setPage]          = useState(1);
  const [liveData,      setLiveData]      = useState(initialLiveData);
  const [refreshing,    setRefreshing]    = useState(false);
  const [activeProfile, setActiveProfile] = useState("balanced");
  const [compare,       setCompare]       = useState<string[]>([]);
  const [costMode,      setCostMode]      = useState(false);
  const [copied,        setCopied]        = useState(false);

  // ── URL hash: read on mount ──────────────────────────────────────────────────
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const params = new URLSearchParams(hash);
    const w = params.get("w");
    if (w) {
      const decoded = decodeWeights(w);
      if (decoded) { setWeights(decoded); setActiveProfile(""); }
    }
    const r = params.get("r");
    if (r && (REGIONS as string[]).includes(r)) setRegion(r);
    const q = params.get("q");
    if (q) setSearch(q);
    if (params.get("cost") === "1") setCostMode(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── URL hash: write when state changes ──────────────────────────────────────
  useEffect(() => {
    const params = new URLSearchParams();
    params.set("w", encodeWeights(weights));
    if (region !== "All") params.set("r", region);
    if (search) params.set("q", search);
    if (costMode) params.set("cost", "1");
    window.history.replaceState(null, "", "#" + params.toString());
  }, [weights, region, search, costMode]);

  const applyProfile = useCallback((profileId: string) => {
    const p = PROFILES.find(p => p.id === profileId);
    if (p) { setWeights(p.weights as Weights); setActiveProfile(profileId); setPage(1); }
  }, []);

  const toggleCompare = useCallback((id: string) => {
    setCompare(prev => prev.includes(id) ? prev.filter(x => x !== id) : prev.length >= 4 ? prev : [...prev, id]);
  }, []);

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const computeScore = useCallback((city: City, tw: number) => {
    const base = parseFloat(
      (DIMS.reduce((s, d) => s + city.scores[d.key as DimKey] * weights[d.key as DimKey], 0) / tw).toFixed(2)
    );
    return costMode ? calcValueScore(base, city.id) : base;
  }, [weights, costMode]);

  // Cities shown in list
  const scored: ScoredCity[] = useMemo(() => {
    const tw = DIMS.reduce((s, d) => s + weights[d.key as DimKey], 0) || 1;
    return cities
      .filter(c => region === "All" || c.region === region)
      .filter(c => c.city.toLowerCase().includes(search.toLowerCase()) || c.country.toLowerCase().includes(search.toLowerCase()))
      .map(c => ({ ...c, score: computeScore(c, tw), rank: 0 }))
      .sort((a, b) => b.score - a.score)
      .map((c, i) => ({ ...c, rank: i + 1 }));
  }, [cities, weights, region, search, computeScore]);

  // Cities shown in compare panel (ignores filters so you can always compare)
  const comparedCities: ScoredCity[] = useMemo(() => {
    const tw = DIMS.reduce((s, d) => s + weights[d.key as DimKey], 0) || 1;
    return compare.map(id => {
      const city = cities.find(c => c.id === id)!;
      return { ...city, score: computeScore(city, tw), rank: 0 };
    });
  }, [compare, cities, computeScore]);

  const pages    = Math.ceil(scored.length / PER_PAGE);
  const safePage = Math.min(page, pages || 1);
  const slice    = scored.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);

  const pageNums = Array.from({ length: pages }, (_, i) => i + 1)
    .filter(p => p === 1 || p === pages || Math.abs(p - safePage) <= 1)
    .reduce<(number | "…")[]>((acc, p, i, arr) => {
      if (i > 0 && (arr[i - 1] as number) !== p - 1) acc.push("…");
      acc.push(p);
      return acc;
    }, []);

  const refreshLive = async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/live-data");
      if (res.ok) setLiveData(await res.json());
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div style={{ background: "#060610", minHeight: "100vh", color: "#e2e8f0", fontFamily: "'DM Sans', system-ui, sans-serif", padding: "16px 12px 48px" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap');
        *{box-sizing:border-box}
        input[type=range]{-webkit-appearance:none;width:100%;height:3px;border-radius:2px;background:#1e1e40;outline:none;cursor:pointer}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:13px;height:13px;border-radius:50%;background:#6366f1;cursor:pointer;box-shadow:0 0 6px #6366f188}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-track{background:#060610}::-webkit-scrollbar-thumb{background:#1e1e40;border-radius:2px}
        input[type=text]{background:#0e0e22;border:1px solid #1e1e40;color:#e2e8f0;border-radius:8px;padding:8px 12px;font-size:13px;outline:none;width:100%}
        input[type=text]:focus{border-color:#6366f1}
        .city-row:hover{background:#0c0c1e !important}
        button{cursor:pointer;transition:all 0.15s;font-family:inherit}
      `}</style>

      <div style={{ maxWidth: 1020, margin: "0 auto" }}>

        {/* ── HEADER ── */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <div style={{ fontSize: 10, letterSpacing: 5, color: "#6366f1", textTransform: "uppercase", marginBottom: 8 }}>Global Relocation Intelligence · 2025–26</div>
          <h1 style={{ fontFamily: "'Space Grotesk'", fontSize: 28, fontWeight: 700, margin: "0 0 8px", background: "linear-gradient(135deg,#e2e8f0 0%,#a78bfa 50%,#34d399 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
            Where Should You Relocate?
          </h1>
          <p style={{ fontSize: 13, color: "#475569", margin: 0 }}>
            50 cities · 10 dimensions · customizable weights · <span style={{ color: "#38bdf8" }}>live World Bank data</span>
          </p>
        </div>

        {/* ── COMPARE PANEL ── */}
        {compare.length > 0 && (
          <ComparePanel
            cities={comparedCities}
            onRemove={id => setCompare(prev => prev.filter(x => x !== id))}
            onClear={() => setCompare([])}
          />
        )}

        {/* ── PROFILES ── */}
        <div style={{ background: "#0c0c1e", border: "1px solid #1e1e40", borderRadius: 12, padding: "12px 14px", marginBottom: 12 }}>
          <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, fontWeight: 600 }}>Quick profiles — click to apply weights instantly</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {PROFILES.map(p => (
              <button key={p.id} onClick={() => applyProfile(p.id)} style={{ padding: "6px 12px", borderRadius: 20, border: `1px solid ${activeProfile === p.id ? "#6366f1" : "#1e1e40"}`, background: activeProfile === p.id ? "#6366f122" : "transparent", color: activeProfile === p.id ? "#a78bfa" : "#64748b", fontSize: 12, fontWeight: activeProfile === p.id ? 700 : 400 }}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* ── WEIGHT PANEL ── */}
        <div style={{ background: "#0c0c1e", border: "1px solid #1e1e40", borderRadius: 12, padding: "14px 16px", marginBottom: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <span style={{ fontFamily: "'Space Grotesk'", fontSize: 13, fontWeight: 600, color: "#a78bfa" }}>⚖️ Adjust weights — drag to prioritize what matters to you</span>
            <button onClick={() => { setWeights(DEFAULT_WEIGHTS); setActiveProfile("balanced"); setPage(1); }} style={{ fontSize: 11, color: "#64748b", background: "none", border: "1px solid #1e1e40", borderRadius: 6, padding: "3px 10px" }}>Reset</button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 24px" }}>
            {DIMS.map(d => (
              <div key={d.key}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontSize: 11, color: "#94a3b8" }}>{d.icon} {d.short}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: weights[d.key as DimKey] >= 2.5 ? "#34d399" : weights[d.key as DimKey] >= 1.5 ? "#a78bfa" : "#475569" }}>
                    {weights[d.key as DimKey].toFixed(1)}×
                  </span>
                </div>
                <input type="range" min={0} max={3} step={0.5} value={weights[d.key as DimKey]}
                  onChange={e => { setWeights(w => ({ ...w, [d.key]: parseFloat(e.target.value) })); setActiveProfile(""); setPage(1); }} />
              </div>
            ))}
          </div>
        </div>

        {/* ── FILTERS ── */}
        <div style={{ display: "flex", gap: 8, marginBottom: 12, flexWrap: "wrap", alignItems: "center" }}>
          <input type="text" placeholder="🔍 Search city or country..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} style={{ flex: "1 1 180px", maxWidth: 220 }} />

          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {REGIONS.map(r => (
              <button key={r} onClick={() => { setRegion(r); setPage(1); }} style={{ padding: "5px 10px", borderRadius: 16, border: `1px solid ${region === r ? "#6366f1" : "#1e1e40"}`, background: region === r ? "#6366f122" : "transparent", color: region === r ? "#a78bfa" : "#475569", fontSize: 11, fontWeight: region === r ? 600 : 400 }}>{r}</button>
            ))}
          </div>

          {/* Cost mode toggle */}
          <button onClick={() => { setCostMode(m => !m); setPage(1); }} style={{ padding: "5px 12px", borderRadius: 16, border: `1px solid ${costMode ? "#10b98188" : "#1e1e40"}`, background: costMode ? "#10b98118" : "transparent", color: costMode ? "#34d399" : "#475569", fontSize: 11, fontWeight: costMode ? 700 : 400 }}>
            💰 Value mode{costMode ? " ON" : ""}
          </button>

          <span style={{ fontSize: 11, color: "#334155" }}>{scored.length} cities</span>

          <button onClick={refreshLive} disabled={refreshing} style={{ padding: "5px 12px", borderRadius: 8, border: "1px solid #0ea5e944", background: "#080f1a", color: refreshing ? "#334155" : "#38bdf8", fontSize: 11 }}>
            {refreshing ? "⟳ Refreshing..." : "📡 Refresh live data"}
          </button>

          {/* Copy link */}
          <button onClick={copyLink} style={{ padding: "5px 12px", borderRadius: 8, border: `1px solid ${copied ? "#10b98144" : "#1e1e40"}`, background: copied ? "#10b98111" : "transparent", color: copied ? "#34d399" : "#64748b", fontSize: 11 }}>
            {copied ? "✓ Link copied!" : "🔗 Share link"}
          </button>
        </div>

        {costMode && (
          <div style={{ background: "#0a1a0a", border: "1px solid #10b98133", borderRadius: 8, padding: "8px 14px", marginBottom: 10, fontSize: 11, color: "#6ee7b7" }}>
            💰 <strong>Value mode on</strong> — scores adjusted by monthly budget (score × √(ref/$3,500/mo)). Affordable cities like Tbilisi, Warsaw, Medellín rise; expensive ones like Zurich, London drop. Great for remote workers.
          </div>
        )}

        {/* ── COLUMN HEADER ── */}
        <div style={{ display: "grid", gridTemplateColumns: "36px 1fr 56px repeat(10,24px) 30px", gap: "0 3px", padding: "4px 10px", marginBottom: 4 }}>
          <span style={{ fontSize: 10, color: "#334155" }}>#</span>
          <span style={{ fontSize: 10, color: "#334155" }}>City{costMode ? " (value)" : ""}</span>
          <span style={{ fontSize: 10, color: "#334155", textAlign: "center" }}>Score</span>
          {DIMS.map(d => <span key={d.key} title={d.label} style={{ fontSize: 12, textAlign: "center" }}>{d.icon}</span>)}
          <span style={{ fontSize: 10, color: "#334155", textAlign: "center" }}>⊕</span>
        </div>

        {/* ── CITY ROWS ── */}
        {slice.map(city => (
          <CityRow
            key={city.id}
            city={city}
            weights={weights}
            liveData={liveData}
            expanded={expanded === city.id}
            onToggle={() => setExpanded(expanded === city.id ? null : city.id)}
            inCompare={compare.includes(city.id)}
            onToggleCompare={() => toggleCompare(city.id)}
            costMode={costMode}
          />
        ))}

        {/* ── PAGINATION ── */}
        {pages > 1 && (
          <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 16, flexWrap: "wrap" }}>
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={safePage === 1} style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #1e1e40", background: "transparent", color: safePage === 1 ? "#1e1e40" : "#94a3b8", fontSize: 12 }}>← Prev</button>
            {pageNums.map((p, i) =>
              typeof p === "number"
                ? <button key={i} onClick={() => setPage(p)} style={{ padding: "6px 12px", borderRadius: 8, border: `1px solid ${safePage === p ? "#6366f1" : "#1e1e40"}`, background: safePage === p ? "#6366f122" : "transparent", color: safePage === p ? "#a78bfa" : "#64748b", fontSize: 12, fontWeight: safePage === p ? 700 : 400 }}>{p}</button>
                : <span key={i} style={{ color: "#334155", fontSize: 12, padding: "0 4px" }}>…</span>
            )}
            <button onClick={() => setPage(p => Math.min(pages, p + 1))} disabled={safePage === pages} style={{ padding: "6px 14px", borderRadius: 8, border: "1px solid #1e1e40", background: "transparent", color: safePage === pages ? "#1e1e40" : "#94a3b8", fontSize: 12 }}>Next →</button>
          </div>
        )}

        {/* ── DATA SOURCES ── */}
        <div style={{ background: "#0c0c1e", border: "1px solid #1e1e40", borderRadius: 12, padding: "14px 16px", marginTop: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#6366f1", marginBottom: 10 }}>📚 Data Sources & Methodology</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {DIMS.map(d => (
              <div key={d.key} style={{ fontSize: 11, color: "#475569" }}>
                <span style={{ color: "#94a3b8" }}>{d.icon} {d.short}:</span> {d.src}
              </div>
            ))}
          </div>
          <p style={{ fontSize: 11, color: "#334155", marginTop: 10, marginBottom: 0, lineHeight: 1.7 }}>
            Scores calibrated 1–10 for relocating professionals and families. <span style={{ color: "#38bdf8" }}>Live World Bank indicators</span> (GDP, life expectancy, health/education spend) refresh once daily at midnight UTC via Vercel ISR — pages are served from CDN cache and load instantly. Monthly cost data from Numbeo 2026 &amp; Expatistan 2025. 💰 Value mode adjusts scores by cost of living using a square-root scale relative to $3,500/mo.
          </p>
        </div>

        <div style={{ textAlign: "center", marginTop: 16, fontSize: 11, color: "#1e1e40" }}>
          Global Relocation Index · Next.js · World Bank Open Data · {new Date().getFullYear()}
        </div>
      </div>
    </div>
  );
}
