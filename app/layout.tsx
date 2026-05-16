import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Global Relocation Index — Where Should You Move?",
  description:
    "Interactive tool ranking 50 global cities across 10 dimensions — safety, STEM, quality of life, economy, and more. Customize weights to match your priorities. Powered by live World Bank data.",
  openGraph: {
    title: "Global Relocation Index",
    description: "Find your ideal city to relocate to. 50 cities × 10 dimensions × adjustable weights.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
