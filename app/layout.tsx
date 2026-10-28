import type { Metadata, Viewport } from "next";
import { Libre_Franklin, Source_Serif_4 } from "next/font/google";
import { cookies } from "next/headers";
import SiteFooter from "@/components/legal/SiteFooter";
import Navbar from "@/components/nav/Navbar";
import { getSessionEmail } from "@/lib/supabase/server";
import "./globals.css";

// Type (2026-10-27, taste-skill direction "One motif"): an American gothic for the interface and headings, a sober
// transitional serif for reading (home page prose, legal pages). Self-hosted by next/font — no request to Google.
const franklin = Libre_Franklin({ variable: "--font-franklin", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });
const serif = Source_Serif_4({ variable: "--font-serif", subsets: ["latin"], weight: ["400", "600"], style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: "MedAgent",
  description: "Find out why your prescription costs more than your copay — and where it's cheaper.",
  appleWebApp: { capable: true, title: "MedAgent", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070D12" },
    { media: "(prefers-color-scheme: light)", color: "#F4F5F8" },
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
