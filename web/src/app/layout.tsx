import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Serif, Inter } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import TopBar from "@/components/TopBar";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

// Headlines: condensed editorial serif. Body: grotesque sans. Labels: monospace.
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-serif" });
const sans = Inter({ subsets: ["latin"], variable: "--font-sans" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-mono" });

export const metadata: Metadata = {
  title: "FitCheck — an atlas of 910 careers",
  description:
    "Upload your CV to see where you stand among 910 careers, rank live job posts by fit, and find the skills that would move you closer.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body>
        <StoreProvider>
          {/* the bar reads the URL, so it renders after prerendering; the fallback is the plain bar */}
          <Suspense fallback={<header className="topbar"><div className="wrap"><Link href="/" className="wordmark">FitCheck</Link></div></header>}>
            <TopBar />
          </Suspense>
          <main>{children}</main>
        </StoreProvider>
      </body>
    </html>
  );
}
