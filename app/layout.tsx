import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "MedAgent",
  description: "Find out why your prescription costs more than your copay — and where it's cheaper.",
  appleWebApp: { capable: true, title: "MedAgent", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#1D9E75", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
