import type { Metadata, Viewport } from "next";
import { Libre_Franklin, Source_Serif_4 } from "next/font/google";
import { cookies } from "next/headers";
import SiteFooter from "@/components/legal/SiteFooter";
import Navbar from "@/components/nav/Navbar";
import { getSessionEmail } from "@/lib/supabase/server";
import "./globals.css";

// Type (Hallmark redesign, 2026-11-11): Libre Franklin for headings and the interface (400 / 600 / 800), Source
// Serif 4 for reading prose only (one role). Self-hosted by next/font — no request to Google.
// Loaded as the variable font (Turbopack failed to build the static 400/600/800 set); the page uses three weights.
const franklin = Libre_Franklin({ variable: "--font-franklin", subsets: ["latin"] });
const serif = Source_Serif_4({ variable: "--font-serif-face", subsets: ["latin"], weight: ["400"] });

export const metadata: Metadata = {
  title: "MedAgent",
  description: "Find out why your prescription costs more than your copay — and where it's cheaper.",
  appleWebApp: { capable: true, title: "MedAgent", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0A1018" },
    { media: "(prefers-color-scheme: light)", color: "#F8F6F2" },
  ],
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Light/dark chosen with the navbar toggle; no cookie = follow the OS.
  const [theme, email] = [(await cookies()).get("theme")?.value, await getSessionEmail()];
  return (
    <html lang="en" data-theme={theme === "light" || theme === "dark" ? theme : undefined} className={`${franklin.variable} ${serif.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        {/* In the layout so it stays on screen between tabs (pages swap below it; app/loading.tsx shows meanwhile). */}
        <Navbar email={email} />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
